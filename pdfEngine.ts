import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';
import JSZip from 'jszip';
import {
  ensureFontsLoaded,
  getFontCssFamily,
  getStandardFallback,
  isStandardPdfFont,
} from './fontCatalog';
import type {
  CropRect,
  EditorOverlayObject,
  PageState,
  TextEditOverride,
  TextItemBox,
  VerticalGapBand,
  WorkflowStep,
  WorkflowStepLog,
} from './types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

export type LoadedPdfDoc = pdfjsLib.PDFDocumentProxy;

function cloneBytes(bytes: Uint8Array): Uint8Array {
  return bytes.slice();
}

export function hexToRgbColor(hex: string) {
  const clean = (hex || '#0f172a').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  return rgb(
    Number.isFinite(r) ? r : 0,
    Number.isFinite(g) ? g : 0,
    Number.isFinite(b) ? b : 0
  );
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadBytes(bytes: Uint8Array, filename: string, mime = 'application/pdf'): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  downloadBlob(new Blob([copy], { type: mime }), filename);
}

export async function loadPdfDocument(bytes: Uint8Array): Promise<LoadedPdfDoc> {
  const loadingTask = pdfjsLib.getDocument({ data: cloneBytes(bytes) });
  return loadingTask.promise;
}

export async function destroyPdfDocument(doc: LoadedPdfDoc | null | undefined): Promise<void> {
  if (!doc) return;
  const candidate = doc as unknown as { destroy?: () => Promise<void> | void; cleanup?: () => Promise<void> | void };
  try {
    if (typeof candidate.destroy === 'function') await candidate.destroy();
    else if (typeof candidate.cleanup === 'function') await candidate.cleanup();
  } catch {
    // ignore cleanup errors on already-destroyed proxy
  }
}

export async function renderPageToCanvas(
  doc: LoadedPdfDoc,
  pageIndex: number,
  scale = 1.5,
  extraRotation = 0
): Promise<{ canvas: HTMLCanvasElement; width: number; height: number; widthPt: number; heightPt: number }> {
  const page = await doc.getPage(pageIndex + 1);
  const baseVp = page.getViewport({ scale: 1, rotation: (page.rotate + extraRotation) % 360 });
  const viewport = page.getViewport({ scale, rotation: (page.rotate + extraRotation) % 360 });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  return {
    canvas,
    width: canvas.width,
    height: canvas.height,
    widthPt: baseVp.width,
    heightPt: baseVp.height,
  };
}

function classifyFont(fontName: string): {
  family: 'helvetica' | 'times' | 'courier';
  bold: boolean;
  italic: boolean;
} {
  const lower = (fontName || '').toLowerCase();
  const bold = lower.includes('bold') || lower.includes('black') || lower.includes('heavy') || lower.includes('semibold');
  const italic = lower.includes('italic') || lower.includes('oblique');
  if (lower.includes('courier') || lower.includes('mono') || lower.includes('consolas')) {
    return { family: 'courier', bold, italic };
  }
  if (lower.includes('times') || lower.includes('serif') || lower.includes('garamond') || lower.includes('georgia') || lower.includes('cambria')) {
    return { family: 'times', bold, italic };
  }
  return { family: 'helvetica', bold, italic };
}

/**
 * Extracts real editable text spans from a PDF page, merging contiguous same-line fragments
 * so clicking any heading, line, or cell lets users edit the natural phrase cleanly.
 */
export async function extractPageTextItems(
  doc: LoadedPdfDoc,
  pageIndex: number,
  extraRotation = 0
): Promise<TextItemBox[]> {
  const page = await doc.getPage(pageIndex + 1);
  const vp = page.getViewport({ scale: 1, rotation: (page.rotate + extraRotation) % 360 });
  const content = await page.getTextContent();

  interface RawRun {
    text: string;
    x: number;
    y: number;
    w: number;
    h: number;
    fontSize: number;
    fontName: string;
  }

  const runs: RawRun[] = [];
  for (const item of content.items) {
    if (!('str' in item) || !item.str || !item.str.trim()) continue;
    const tx = pdfjsLib.Util.transform(vp.transform, item.transform);
    const fontSize = Math.max(6, Math.hypot(tx[0], tx[1]));
    const w = Math.max(4, item.width || item.str.length * fontSize * 0.5);
    const h = Math.max(fontSize * 1.15, item.height || fontSize * 1.15);
    const x = tx[4];
    const baselineY = tx[5];
    const topY = baselineY - fontSize * 0.92;
    runs.push({
      text: item.str,
      x,
      y: topY,
      w,
      h,
      fontSize,
      fontName: item.fontName || '',
    });
  }

  // Group into logical lines/phrases
  runs.sort((a, b) => (Math.abs(a.y - b.y) > 4 ? a.y - b.y : a.x - b.x));

  const merged: RawRun[] = [];
  for (const run of runs) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      Math.abs(prev.y - run.y) < Math.min(prev.fontSize, run.fontSize) * 0.55 &&
      Math.abs(prev.fontSize - run.fontSize) < 2.2 &&
      run.x >= prev.x &&
      run.x - (prev.x + prev.w) < prev.fontSize * 1.4
    ) {
      const gap = run.x - (prev.x + prev.w);
      const separator = gap > prev.fontSize * 0.22 && !prev.text.endsWith(' ') && !run.text.startsWith(' ') ? ' ' : '';
      prev.text = prev.text + separator + run.text;
      prev.w = Math.max(prev.w, run.x + run.w - prev.x);
      prev.h = Math.max(prev.h, run.h);
    } else {
      merged.push({ ...run });
    }
  }

  return merged.map((m, idx) => {
    const style = classifyFont(m.fontName);
    const padX = Math.max(1.5, m.fontSize * 0.1);
    const padY = Math.max(1.5, m.fontSize * 0.12);
    const x = Math.max(0, m.x - padX);
    const y = Math.max(0, m.y - padY);
    const w = Math.min(vp.width - x, m.w + padX * 2);
    const h = Math.min(vp.height - y, m.h + padY * 2);
    return {
      id: `txt-${pageIndex}-${idx}`,
      pageIndex,
      text: m.text,
      xNorm: x / vp.width,
      yNorm: y / vp.height,
      wNorm: w / vp.width,
      hNorm: h / vp.height,
      fontSizePt: Math.round(m.fontSize * 10) / 10,
      fontFamily: style.family,
      bold: style.bold,
      italic: style.italic,
      baselineOffsetNorm: 0.78,
    };
  });
}

/**
 * Samples surrounding perimeter pixels of a text box to match non-white paper backgrounds seamlessly.
 */
export function sampleBackgroundColor(
  canvas: HTMLCanvasElement,
  rect: { xNorm: number; yNorm: number; wNorm: number; hNorm: number }
): string {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '#ffffff';
  const sx = Math.max(0, Math.floor(rect.xNorm * canvas.width) - 3);
  const sy = Math.max(0, Math.floor(rect.yNorm * canvas.height) - 3);
  const ex = Math.min(canvas.width - 1, Math.ceil((rect.xNorm + rect.wNorm) * canvas.width) + 3);
  const ey = Math.min(canvas.height - 1, Math.ceil((rect.yNorm + rect.hNorm) * canvas.height) + 3);

  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];
  const sample = (px: number, py: number) => {
    const d = ctx.getImageData(px, py, 1, 1).data;
    rs.push(d[0]);
    gs.push(d[1]);
    bs.push(d[2]);
  };

  for (let x = sx; x <= ex; x += Math.max(1, Math.floor((ex - sx) / 8) || 1)) {
    sample(x, sy);
    sample(x, ey);
  }
  for (let y = sy; y <= ey; y += Math.max(1, Math.floor((ey - sy) / 4) || 1)) {
    sample(sx, y);
    sample(ex, y);
  }
  if (!rs.length) return '#ffffff';
  const median = (arr: number[]) => {
    const s = [...arr].sort((a, b) => a - b);
    return s[Math.floor(s.length / 2)];
  };
  const toHex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
  return `#${toHex(median(rs))}${toHex(median(gs))}${toHex(median(bs))}`;
}

export function detectContentBounds(canvas: HTMLCanvasElement, sensitivity = 245): CropRect {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { x: 0, y: 0, w: 1, h: 1 };
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;

  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  let found = false;

  const step = Math.max(1, Math.floor(Math.min(width, height) / 420));
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const idx = (y * width + x) * 4;
      const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      if (lum < sensitivity) {
        found = true;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (!found) return { x: 0, y: 0, w: 1, h: 1 };
  return {
    x: Math.max(0, minX / width),
    y: Math.max(0, minY / height),
    w: Math.min(1, (maxX - minX + step) / width),
    h: Math.min(1, (maxY - minY + step) / height),
  };
}

export function detectVerticalGaps(
  canvas: HTMLCanvasElement,
  pageIndex: number,
  heightPt: number,
  sensitivity = 246,
  minGapPx = 38
): VerticalGapBand[] {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;

  // Determine which rows have content
  const isRowBlank = new Uint8Array(height);
  let firstContentRow = -1;
  let lastContentRow = -1;
  for (let y = 0; y < height; y++) {
    let blank = true;
    for (let x = 0; x < width; x += 2) {
      const idx = (y * width + x) * 4;
      const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      if (lum < sensitivity) {
        blank = false;
        break;
      }
    }
    if (blank) {
      isRowBlank[y] = 1;
    } else {
      if (firstContentRow === -1) firstContentRow = y;
      lastContentRow = y;
    }
  }

  if (firstContentRow === -1 || lastContentRow === -1) return [];

  const scaledMin = Math.max(12, Math.round((minGapPx / 792) * height));
  const bands: VerticalGapBand[] = [];
  let inGap = false;
  let gapStart = 0;

  // Detect internal empty bands between content blocks
  for (let y = firstContentRow; y <= lastContentRow; y++) {
    if (isRowBlank[y] && !inGap) {
      inGap = true;
      gapStart = y;
    } else if (!isRowBlank[y] && inGap) {
      const runLen = y - gapStart;
      if (runLen >= scaledMin) {
        const yStartNorm = gapStart / height;
        const yEndNorm = y / height;
        const heightNorm = yEndNorm - yStartNorm;
        bands.push({
          id: `gap-${pageIndex}-${bands.length}`,
          pageIndex,
          yStartNorm,
          yEndNorm,
          heightNorm,
          heightPt: Math.round(heightNorm * heightPt),
          enabled: true,
        });
      }
      inGap = false;
    }
  }

  return bands;
}

export async function detectBlankPages(
  bytes: Uint8Array,
  threshold = 0.992
): Promise<Array<{ pageIndex: number; whiteRatio: number; charCount: number; isBlank: boolean }>> {
  const doc = await loadPdfDocument(bytes);
  const results: Array<{ pageIndex: number; whiteRatio: number; charCount: number; isBlank: boolean }> = [];
  for (let i = 0; i < doc.numPages; i++) {
    const page = await doc.getPage(i + 1);
    const tc = await page.getTextContent();
    const charCount = tc.items.reduce((acc, it) => acc + ('str' in it ? it.str.trim().length : 0), 0);
    const { canvas } = await renderPageToCanvas(doc, i, 0.35);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) continue;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let white = 0;
    const total = canvas.width * canvas.height;
    for (let p = 0; p < data.length; p += 4) {
      const lum = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
      if (lum > 246) white++;
    }
    const whiteRatio = white / Math.max(1, total);
    results.push({
      pageIndex: i,
      whiteRatio,
      charCount,
      isBlank: whiteRatio >= threshold && charCount < 8,
    });
  }
  await destroyPdfDocument(doc);
  return results;
}

/**
 * Generates a realistic 3-page sample PDF designed to demonstrate every Paperline feature:
 * - Page 1: Studio proposal/invoice with generous vertical blank space + editable "DRAFT" & "2025" text
 * - Page 2: Intentionally blank page for Delete Blank Pages
 * - Page 3: Terms & Schedule page with wide margins for Auto-Trim Margins
 */
export async function buildSamplePdf(): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle('Paperline Works — About & Features Guide');
  pdf.setAuthor('Paperline');
  pdf.setSubject('About Paperline, Core Features & Free Local PDF Tools');

  const helv = await pdf.embedFont(StandardFonts.Helvetica);
  const helvBold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const mono = await pdf.embedFont(StandardFonts.Courier);

  // Page 1 — Paperline Works overview with intentional vertical gaps so Remove Empty Space shines!
  const p1 = pdf.addPage([612, 792]);
  p1.drawText('PAPERLINE WORKS  ·  FREE BROWSER PDF WORKSPACE', { x: 56, y: 732, size: 9.5, font: mono, color: hexToRgbColor('#4f46e5') });
  p1.drawText('Paperline Works — About & Features', { x: 56, y: 696, size: 22, font: helvBold, color: hexToRgbColor('#0f172a') });
  p1.drawText('Version 2025 DRAFT  |  Zero Signup  |  100% Free  |  Local-First Privacy', { x: 56, y: 672, size: 10.2, font: helv, color: hexToRgbColor('#64748B') });
  p1.drawLine({ start: { x: 56, y: 656 }, end: { x: 556, y: 656 }, thickness: 1, color: hexToRgbColor('#DCE1F0') });

  // Intentional vertical gap (~95pt) for Remove Empty Space demo
  p1.drawText('01. About Paperline', { x: 56, y: 552, size: 13.5, font: helvBold, color: hexToRgbColor('#0f172a') });
  p1.drawText('Paperline is a fast, modern PDF editor, 35-tool file hub, and AI workflow studio built directly', { x: 56, y: 528, size: 10.5, font: helv, color: hexToRgbColor('#334155') });
  p1.drawText('for the browser. Core PDF tasks process inside your device memory with zero signup, zero', { x: 56, y: 511, size: 10.5, font: helv, color: hexToRgbColor('#334155') });
  p1.drawText('watermarks, and zero daily limits. Click any line above in Edit Text mode to edit it live.', { x: 56, y: 494, size: 10.5, font: helv, color: hexToRgbColor('#334155') });

  // Intentional vertical gap (~95pt) for Remove Empty Space demo
  p1.drawText('02. Core Platform Features', { x: 56, y: 386, size: 13.5, font: helvBold, color: hexToRgbColor('#0f172a') });
  p1.drawRectangle({ x: 56, y: 350, width: 500, height: 24, color: hexToRgbColor('#EEF2FF') });
  p1.drawText('Capability', { x: 66, y: 358, size: 9.5, font: helvBold, color: hexToRgbColor('#1e1b4b') });
  p1.drawText('Mode', { x: 350, y: 358, size: 9.5, font: helvBold, color: hexToRgbColor('#1e1b4b') });
  p1.drawText('Benefit', { x: 446, y: 358, size: 9.5, font: helvBold, color: hexToRgbColor('#1e1b4b') });

  const rows = [
    ['In-Place Edit PDF + 65+ Fonts', 'WYSIWYG', 'Exact download match'],
    ['PDF / Image to Text (Layout OCR)', 'Exact Gaps', 'Preserves font sizes'],
    ['Remove Empty Space & Blank Pages', 'Auto-Scan', 'Tight print-ready PDF'],
    ['Smart Privacy Suggestions & Undo', 'One-Click', 'Hide phones & emails'],
    ['AI Multi-Step Workflow Builder', 'Automated', '16 chained PDF steps'],
  ];
  rows.forEach((row, i) => {
    const ry = 324 - i * 26;
    p1.drawText(row[0], { x: 66, y: ry, size: 9.8, font: helv, color: hexToRgbColor('#0f172a') });
    p1.drawText(row[1], { x: 350, y: ry, size: 9.3, font: mono, color: hexToRgbColor('#4f46e5') });
    p1.drawText(row[2], { x: 446, y: ry, size: 9.3, font: helv, color: hexToRgbColor('#475569') });
    p1.drawLine({ start: { x: 56, y: ry - 8 }, end: { x: 556, y: ry - 8 }, thickness: 0.5, color: hexToRgbColor('#E2E8F0') });
  });

  p1.drawText('Tip: Try replacing DRAFT with FINAL, changing 2025 to 2026, or clicking Remove Space above.', {
    x: 56,
    y: 120,
    size: 9.2,
    font: helv,
    color: hexToRgbColor('#64748B'),
  });
  p1.drawText('Paperline Works  |  https://paperline.app  |  Free forever, zero watermarks', {
    x: 56,
    y: 68,
    size: 8.5,
    font: mono,
    color: hexToRgbColor('#94A3B8'),
  });

  // Page 2 — Intentionally blank sheet to demonstrate Delete Blank Pages
  pdf.addPage([612, 792]);

  // Page 3 — Full Tool Suites & Local Privacy (wider margins for Trim Margins demo)
  const p3 = pdf.addPage([612, 792]);
  p3.drawText('PAPERLINE WORKS  ·  35 TOOLS', { x: 96, y: 678, size: 9, font: mono, color: hexToRgbColor('#4f46e5') });
  p3.drawText('03. Five Connected Tool Suites', { x: 96, y: 648, size: 16, font: helvBold, color: hexToRgbColor('#0f172a') });

  const suites = [
    ['Organize & Clean:', 'Merge, Split, Remove Pages, Extract, Reorder & Rotate, Compress, Delete Blank Pages, Trim Space.'],
    ['Edit, Markup & Sign:', 'In-place Text Editor, 65+ Fonts, Draw, Highlight, Stamps, Watermark, Page Numbers, Headers & Redact.'],
    ['Convert to PDF:', 'Images to PDF, Markdown / Text to PDF, CSV / JSON Table to PDF, Invoice Generator with custom fonts.'],
    ['Convert from PDF:', 'PDF to Images (ZIP), PDF to Text / Markdown, Exact Layout OCR (PDF & Image), PDF to HTML, Contact Sheet.'],
    ['File Power Utilities:', 'Batch Renamer, Image Optimizer, QR Code Studio, ZIP Archive Studio, Duplicate Inspector & AI Assistant.'],
  ];
  suites.forEach(([head, body], idx) => {
    const sy = 608 - idx * 42;
    p3.drawText(head, { x: 96, y: sy, size: 10.5, font: helvBold, color: hexToRgbColor('#0f172a') });
    p3.drawText(body, { x: 96, y: sy - 15, size: 9.2, font: helv, color: hexToRgbColor('#475569'), maxWidth: 420 });
  });

  p3.drawLine({ start: { x: 96, y: 378 }, end: { x: 516, y: 378 }, thickness: 0.75, color: hexToRgbColor('#CBD5E1') });
  p3.drawText('04. Privacy & True WYSIWYG Promise', { x: 96, y: 350, size: 13, font: helvBold, color: hexToRgbColor('#0f172a') });
  p3.drawText('All standard edits, redactions, merges, splits, and conversions happen locally inside browser memory.', { x: 96, y: 326, size: 9.8, font: helv, color: hexToRgbColor('#334155'), maxWidth: 420 });
  p3.drawText('Every edit you preview — rotated pages, custom fonts, arrows, watermarks, crops, and collapsed gaps —', { x: 96, y: 309, size: 9.8, font: helv, color: hexToRgbColor('#334155'), maxWidth: 420 });
  p3.drawText('downloads identically in the final PDF file.', { x: 96, y: 292, size: 9.8, font: helv, color: hexToRgbColor('#334155') });

  p3.drawText('Support Email: hello@paperline.local   |   Status: DRAFT', { x: 96, y: 242, size: 9.5, font: mono, color: hexToRgbColor('#4f46e5') });
  p3.drawLine({ start: { x: 96, y: 178 }, end: { x: 320, y: 178 }, thickness: 0.75, color: hexToRgbColor('#94A3B8') });
  p3.drawText('Paperline Works Official Sample Guide', { x: 96, y: 162, size: 9, font: helv, color: hexToRgbColor('#64748B') });
  p3.drawText('Generated 100% locally in your browser by Paperline', { x: 96, y: 118, size: 8.5, font: mono, color: hexToRgbColor('#94A3B8') });

  return pdf.save();
}

function getStandardFontEnum(family: string, bold: boolean, italic: boolean): StandardFonts {
  const base = getStandardFallback(family);
  if (base === 'times') {
    if (bold && italic) return StandardFonts.TimesRomanBoldItalic;
    if (bold) return StandardFonts.TimesRomanBold;
    if (italic) return StandardFonts.TimesRomanItalic;
    return StandardFonts.TimesRoman;
  }
  if (base === 'courier') {
    if (bold && italic) return StandardFonts.CourierBoldOblique;
    if (bold) return StandardFonts.CourierBold;
    if (italic) return StandardFonts.CourierOblique;
    return StandardFonts.Courier;
  }
  if (bold && italic) return StandardFonts.HelveticaBoldOblique;
  if (bold) return StandardFonts.HelveticaBold;
  if (italic) return StandardFonts.HelveticaOblique;
  return StandardFonts.Helvetica;
}

function sanitizePdfText(text: string): string {
  // Standard PDF WinAnsi fonts reject unsupported unicode glyphs safely
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '*')
    .replace(/[^\x09\x0A\x0D\x20-\xFF]/g, '');
}

function sanitizeWinAnsiText(text: string): string {
  return sanitizePdfText(text);
}

export { sanitizeWinAnsiText };

async function loadImageFromDataUrl(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = dataUrl;
  });
}

async function dataUrlToBytes(dataUrl: string): Promise<{ bytes: Uint8Array; isPng: boolean }> {
  const mimeMatch = dataUrl.match(/^data:([^;,]+)[;,]/i);
  const mime = (mimeMatch?.[1] || '').toLowerCase();

  // Convert WebP or any non-PNG/JPEG format cleanly to PNG via offscreen canvas
  if (mime !== 'image/png' && mime !== 'image/jpeg' && mime !== 'image/jpg') {
    try {
      const img = await loadImageFromDataUrl(dataUrl);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, img.naturalWidth || img.width || 1);
      canvas.height = Math.max(1, img.naturalHeight || img.height || 1);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const pngUrl = canvas.toDataURL('image/png');
        const pngRes = await fetch(pngUrl);
        return { bytes: new Uint8Array(await pngRes.arrayBuffer()), isPng: true };
      }
    } catch {
      // fall through to raw bytes
    }
  }

  const res = await fetch(dataUrl);
  const arr = new Uint8Array(await res.arrayBuffer());
  const isPng = mime === 'image/png';
  return { bytes: arr, isPng };
}

interface GapKeepSegment {
  sy: number;
  sh: number;
  dy: number;
}

function computeGapKeepSegments(
  heightPx: number,
  gaps: VerticalGapBand[],
  keepPaddingPt = 12,
  pageHeightPt = 792
): GapKeepSegment[] {
  const activeGaps = gaps
    .filter((g) => g.enabled)
    .sort((a, b) => a.yStartNorm - b.yStartNorm);
  if (!activeGaps.length) return [{ sy: 0, sh: heightPx, dy: 0 }];

  const keepPx = Math.round((keepPaddingPt / pageHeightPt) * heightPx);
  const rawSegments: Array<{ sy: number; sh: number }> = [];
  let cursor = 0;

  for (const g of activeGaps) {
    const startPx = Math.round(g.yStartNorm * heightPx);
    const endPx = Math.round(g.yEndNorm * heightPx);
    const trimStart = startPx + Math.floor(keepPx / 2);
    const trimEnd = endPx - Math.floor(keepPx / 2);
    if (trimEnd <= trimStart) continue;
    if (trimStart > cursor) {
      rawSegments.push({ sy: cursor, sh: trimStart - cursor });
    }
    cursor = Math.max(cursor, trimEnd);
  }
  if (cursor < heightPx) {
    rawSegments.push({ sy: cursor, sh: heightPx - cursor });
  }
  if (!rawSegments.length) return [{ sy: 0, sh: heightPx, dy: 0 }];

  let dy = 0;
  return rawSegments.map((seg) => {
    const out = { sy: seg.sy, sh: seg.sh, dy };
    dy += seg.sh;
    return out;
  });
}

function remapYNormThroughSegments(
  yNorm: number,
  origHeightPx: number,
  segments: GapKeepSegment[],
  newHeightPx: number
): number {
  if (segments.length === 1 && segments[0].sy === 0 && segments[0].sh === origHeightPx) return yNorm;
  const py = yNorm * origHeightPx;
  for (const seg of segments) {
    if (py >= seg.sy && py <= seg.sy + seg.sh) {
      return (seg.dy + (py - seg.sy)) / Math.max(1, newHeightPx);
    }
    if (py < seg.sy) {
      return seg.dy / Math.max(1, newHeightPx);
    }
  }
  return 1;
}

/**
 * Slices a rendered canvas vertically to remove specified blank horizontal bands,
 * returning a crisp new compact canvas with only kept strips stitched together.
 */
function stitchCanvasWithoutGaps(
  sourceCanvas: HTMLCanvasElement,
  gaps: VerticalGapBand[],
  keepPaddingPt = 12,
  pageHeightPt = 792
): { canvas: HTMLCanvasElement; segments: GapKeepSegment[] } {
  const h = sourceCanvas.height;
  const w = sourceCanvas.width;
  const segments = computeGapKeepSegments(h, gaps, keepPaddingPt, pageHeightPt);
  if (segments.length === 1 && segments[0].sy === 0 && segments[0].sh === h) {
    return { canvas: sourceCanvas, segments };
  }

  const totalHeight = Math.max(24, segments.reduce((s, seg) => s + seg.sh, 0));
  const out = document.createElement('canvas');
  out.width = w;
  out.height = totalHeight;
  const ctx = out.getContext('2d');
  if (!ctx) return { canvas: sourceCanvas, segments };
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, totalHeight);

  for (const seg of segments) {
    ctx.drawImage(sourceCanvas, 0, seg.sy, w, seg.sh, 0, seg.dy, w, seg.sh);
  }
  return { canvas: out, segments };
}

function cropCanvasByRect(
  sourceCanvas: HTMLCanvasElement,
  crop: { x: number; y: number; w: number; h: number },
  padPt: number,
  widthPt: number,
  heightPt: number
): { canvas: HTMLCanvasElement; newWidthPt: number; newHeightPt: number; cropNorm: { x: number; y: number; w: number; h: number } } {
  const cwPx = sourceCanvas.width;
  const chPx = sourceCanvas.height;
  const padXNorm = widthPt > 0 ? padPt / widthPt : 0;
  const padYNorm = heightPt > 0 ? padPt / heightPt : 0;

  const xNorm = Math.max(0, crop.x - padXNorm);
  const yNorm = Math.max(0, crop.y - padYNorm);
  const wNorm = Math.min(1 - xNorm, crop.w + padXNorm * 2);
  const hNorm = Math.min(1 - yNorm, crop.h + padYNorm * 2);

  const sx = Math.round(xNorm * cwPx);
  const sy = Math.round(yNorm * chPx);
  const sw = Math.max(24, Math.round(wNorm * cwPx));
  const sh = Math.max(24, Math.round(hNorm * chPx));

  const out = document.createElement('canvas');
  out.width = sw;
  out.height = sh;
  const ctx = out.getContext('2d');
  if (!ctx) {
    return { canvas: sourceCanvas, newWidthPt: widthPt, newHeightPt: heightPt, cropNorm: { x: 0, y: 0, w: 1, h: 1 } };
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, sw, sh);
  ctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

  return {
    canvas: out,
    newWidthPt: Math.max(36, (sw / cwPx) * widthPt),
    newHeightPt: Math.max(36, (sh / chPx) * heightPt),
    cropNorm: { x: sx / cwPx, y: sy / chPx, w: sw / cwPx, h: sh / chPx },
  };
}

function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = words[0] || '';
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

async function drawVisualOverlaysOnCanvas(
  ctx: CanvasRenderingContext2D,
  overlays: EditorOverlayObject[],
  canvasW: number,
  canvasH: number,
  heightPt: number
): Promise<void> {
  const pxScale = canvasH / Math.max(1, heightPt);
  for (const ov of overlays) {
    if (ov.kind === 'form-text' || ov.kind === 'form-check' || ov.kind === 'link') continue;
    const x = ov.xNorm * canvasW;
    const y = ov.yNorm * canvasH;
    const w = ov.wNorm * canvasW;
    const h = ov.hNorm * canvasH;

    ctx.save();
    ctx.globalAlpha = ov.opacity ?? 1;

    if (ov.kind === 'whiteout') {
      ctx.fillStyle = ov.fillColor || '#ffffff';
      ctx.fillRect(x, y, w, h);
    } else if (ov.kind === 'redact') {
      ctx.fillStyle = '#000000';
      ctx.fillRect(x, y, w, h);
    } else if (ov.kind === 'rect') {
      if (ov.fillColor && ov.fillColor !== 'transparent') {
        ctx.fillStyle = ov.fillColor;
        ctx.fillRect(x, y, w, h);
      }
      ctx.strokeStyle = ov.color || '#4f46e5';
      ctx.lineWidth = Math.max(1, (ov.strokeWidth ?? 1.5) * pxScale);
      ctx.strokeRect(x, y, w, h);
    } else if (ov.kind === 'ellipse') {
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h / 2, Math.max(2, w / 2), Math.max(2, h / 2), 0, 0, Math.PI * 2);
      if (ov.fillColor && ov.fillColor !== 'transparent') {
        ctx.fillStyle = ov.fillColor;
        ctx.fill();
      }
      ctx.strokeStyle = ov.color || '#4f46e5';
      ctx.lineWidth = Math.max(1, (ov.strokeWidth ?? 1.5) * pxScale);
      ctx.stroke();
    } else if ((ov.kind === 'line' || ov.kind === 'arrow') && ov.points && ov.points.length >= 2) {
      const s = ov.points[0];
      const e = ov.points[ov.points.length - 1];
      const sx = s.x * canvasW;
      const sy = s.y * canvasH;
      const ex = e.x * canvasW;
      const ey = e.y * canvasH;
      const lw = Math.max(1, (ov.strokeWidth ?? 2) * pxScale);
      ctx.strokeStyle = ov.color || '#4f46e5';
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      if (ov.kind === 'arrow') {
        const angle = Math.atan2(ey - sy, ex - sx);
        const headLen = 10 * pxScale;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - headLen * Math.cos(angle - 0.5), ey - headLen * Math.sin(angle - 0.5));
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - headLen * Math.cos(angle + 0.5), ey - headLen * Math.sin(angle + 0.5));
        ctx.stroke();
      }
    } else if ((ov.kind === 'path' || ov.kind === 'highlight') && ov.points && ov.points.length >= 2) {
      ctx.strokeStyle = ov.color || (ov.kind === 'highlight' ? '#FACC15' : '#0f172a');
      ctx.globalAlpha = ov.opacity ?? (ov.kind === 'highlight' ? 0.35 : 1);
      ctx.lineWidth = Math.max(1, (ov.strokeWidth ?? (ov.kind === 'highlight' ? 14 : 2)) * pxScale);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(ov.points[0].x * canvasW, ov.points[0].y * canvasH);
      for (let k = 1; k < ov.points.length; k++) {
        ctx.lineTo(ov.points[k].x * canvasW, ov.points[k].y * canvasH);
      }
      ctx.stroke();
    } else if (ov.kind === 'stamp') {
      const col = ov.color || '#4f46e5';
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1.5, 2 * pxScale);
      ctx.strokeRect(x, y, w, h);
      const sz = (ov.fontSizePt ?? 12) * pxScale;
      ctx.font = `700 ${sz}px ${getFontCssFamily(ov.fontFamily || 'helvetica')}`;
      ctx.fillStyle = col;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ov.text || 'APPROVED', x + w / 2, y + h / 2);
    } else if (ov.kind === 'note') {
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = Math.max(1, 0.75 * pxScale);
      ctx.strokeRect(x, y, w, h);
      const sz = 9 * pxScale;
      ctx.font = `400 ${sz}px ${getFontCssFamily(ov.fontFamily || 'helvetica')}`;
      ctx.fillStyle = '#451A03';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const lines = wrapCanvasText(ctx, ov.text || 'Note', Math.max(16, w - 12 * pxScale));
      lines.forEach((ln, i) => {
        ctx.fillText(ln, x + 6 * pxScale, y + 6 * pxScale + i * sz * 1.3);
      });
    } else if (ov.kind === 'text') {
      if (ov.fillColor && ov.fillColor !== 'transparent') {
        ctx.fillStyle = ov.fillColor;
        ctx.fillRect(x, y, w, h);
      }
      const sz = (ov.fontSizePt ?? 12) * pxScale;
      const fam = getFontCssFamily(ov.fontFamily || 'helvetica');
      ctx.font = `${ov.italic ? 'italic ' : ''}${ov.bold ? 'bold ' : ''}${sz}px ${fam}`;
      ctx.fillStyle = ov.color || '#0f172a';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const lines = wrapCanvasText(ctx, ov.text || '', Math.max(16, w - 4 * pxScale));
      lines.forEach((ln, i) => {
        ctx.fillText(ln, x + 2 * pxScale, y + 2 * pxScale + i * sz * 1.25);
      });
    } else if ((ov.kind === 'signature' || ov.kind === 'image') && ov.imageDataUrl) {
      try {
        const img = await loadImageFromDataUrl(ov.imageDataUrl);
        const natW = img.naturalWidth || img.width || 1;
        const natH = img.naturalHeight || img.height || 1;
        const scale = Math.min(w / natW, h / natH);
        const dw = natW * scale;
        const dh = natH * scale;
        ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
      } catch {
        // ignore broken image
      }
    }

    ctx.restore();
  }
}

export interface ExportEditorOptions {
  sourceBytes: Uint8Array;
  pages: PageState[];
  textEdits: TextEditOverride[];
  overlays: EditorOverlayObject[];
  gapBands: VerticalGapBand[];
  applyGapCollapse: boolean;
  gapKeepPaddingPt?: number;
  applyAutoTrim: boolean;
  autoTrimPaddingPt?: number;
  watermark?: {
    enabled: boolean;
    text: string;
    opacity: number;
    fontSize: number;
    angle: number;
    color: string;
    tiled: boolean;
    fontFamily?: string;
  };
  pageNumbers?: {
    enabled: boolean;
    position: 'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-right';
    format: string;
    startAt: number;
    fontSize: number;
    fontFamily?: string;
  };
  headerFooter?: {
    enabled: boolean;
    headerLeft: string;
    headerRight: string;
    footerLeft: string;
    footerRight: string;
    fontFamily?: string;
    fontSize?: number;
  };
  rasterizeSafeRedactions?: boolean;
}

/**
 * Full real PDF export engine supporting in-place text edits, 65+ real working fonts,
 * whitespace gap collapsing, auto-trim crop, manual crop, annotations, forms, links,
 * signatures, redactions, watermarks, page numbers, and headers/footers with true WYSIWYG parity.
 */
export async function exportEditedPdf(opts: ExportEditorOptions): Promise<Uint8Array> {
  // Preload all custom Google Fonts referenced anywhere in this export
  const usedFontIds: Array<string | undefined> = [
    opts.watermark?.enabled ? opts.watermark.fontFamily : undefined,
    opts.pageNumbers?.enabled ? opts.pageNumbers.fontFamily : undefined,
    opts.headerFooter?.enabled ? opts.headerFooter.fontFamily : undefined,
    ...opts.textEdits.map((e) => e.fontFamily),
    ...opts.overlays.map((o) => o.fontFamily),
  ];
  await ensureFontsLoaded(usedFontIds);

  const srcPdfDoc = await PDFDocument.load(cloneBytes(opts.sourceBytes), { ignoreEncryption: true });
  const jsDoc = await loadPdfDocument(opts.sourceBytes);
  const outPdf = await PDFDocument.create();
  const fontCache = new Map<StandardFonts, Awaited<ReturnType<PDFDocument['embedFont']>>>();

  const getFont = async (family: string, bold = false, italic = false) => {
    const key = getStandardFontEnum(family, bold, italic);
    let f = fontCache.get(key);
    if (!f) {
      f = await outPdf.embedFont(key);
      fontCache.set(key, f);
    }
    return f;
  };

  const activePages = opts.pages.filter((p) => !p.deleted);
  const form = outPdf.getForm();
  const customWmFont = Boolean(opts.watermark?.enabled && opts.watermark.text.trim() && opts.watermark.fontFamily && !isStandardPdfFont(opts.watermark.fontFamily));
  const customPnFont = Boolean(opts.pageNumbers?.enabled && opts.pageNumbers.fontFamily && !isStandardPdfFont(opts.pageNumbers.fontFamily));
  const customHfFont = Boolean(opts.headerFooter?.enabled && opts.headerFooter.fontFamily && !isStandardPdfFont(opts.headerFooter.fontFamily));

  for (let outIdx = 0; outIdx < activePages.length; outIdx++) {
    const ps = activePages[outIdx];
    const pageOverlays = opts.overlays.filter((o) =>
      o.pageId ? o.pageId === ps.id : o.pageIndex === outIdx
    );
    const pageEdits =
      ps.sourcePageIndex !== null
        ? opts.textEdits.filter((e) => e.pageIndex === ps.sourcePageIndex)
        : [];
    const pageGaps =
      ps.sourcePageIndex !== null
        ? opts.gapBands.filter((g) => g.pageIndex === ps.sourcePageIndex && g.enabled)
        : [];
    const hasRedactions = pageOverlays.some((o) => o.kind === 'redact');
    const activeCrop = ps.manualCrop || (opts.applyAutoTrim ? ps.autoTrimBounds : undefined);
    const intrinsicRotation =
      ps.sourcePageIndex !== null && ps.sourcePageIndex < srcPdfDoc.getPageCount()
        ? (srcPdfDoc.getPage(ps.sourcePageIndex).getRotation().angle % 360 + 360) % 360
        : 0;
    const isRotated = ((ps.rotation % 360) + 360) % 360 !== 0 || intrinsicRotation !== 0;
    const hasVisualDecorations =
      pageEdits.length > 0 ||
      pageOverlays.length > 0 ||
      Boolean(activeCrop) ||
      Boolean(opts.watermark?.enabled && opts.watermark.text.trim()) ||
      Boolean(opts.pageNumbers?.enabled) ||
      Boolean(opts.headerFooter?.enabled);
    const hasCustomFontOnPage =
      pageEdits.some((e) => !isStandardPdfFont(e.fontFamily)) ||
      pageOverlays.some((o) => (o.kind === 'text' || o.kind === 'stamp' || o.kind === 'note') && o.fontFamily && !isStandardPdfFont(o.fontFamily)) ||
      customWmFont ||
      customPnFont ||
      customHfFont;

    // Flatten onto high-res 2.0x canvas when gap collapse, safe redaction,
    // custom Google Fonts, or a rotated page with edits/overlays/crops needs 100% pixel-identical WYSIWYG parity.
    const shouldStitchCanvas =
      ps.sourcePageIndex !== null &&
      ((opts.applyGapCollapse && pageGaps.length > 0) ||
        (opts.rasterizeSafeRedactions && hasRedactions) ||
        hasCustomFontOnPage ||
        (isRotated && hasVisualDecorations) ||
        (Boolean(activeCrop) && (pageEdits.length > 0 || pageOverlays.length > 0)));

    let page;
    let interactiveOverlaysToDraw = pageOverlays;
    let usedCanvasBake = false;
    let bakedWm = false;
    let bakedHf = false;
    let bakedPn = false;

    if (shouldStitchCanvas && ps.sourcePageIndex !== null) {
      usedCanvasBake = true;
      const rendered = await renderPageToCanvas(jsDoc, ps.sourcePageIndex, 2.0, ps.rotation);
      const origCanvasH = rendered.canvas.height;
      const ctx = rendered.canvas.getContext('2d');
      if (ctx) {
        // 1) Bake text edits FIRST in original page coordinates
        for (const edit of pageEdits) {
          const rx = edit.xNorm * rendered.canvas.width;
          const ry = edit.yNorm * rendered.canvas.height;
          const rw = edit.wNorm * rendered.canvas.width;
          const rh = edit.hNorm * rendered.canvas.height;
          ctx.save();
          ctx.fillStyle = edit.bgColor || '#ffffff';
          ctx.fillRect(rx - 1, ry - 1, rw + 2, rh + 2);
          ctx.fillStyle = edit.color || '#0f172a';
          const pxSize = Math.max(8, (edit.fontSizePt / rendered.heightPt) * rendered.canvas.height);
          const fontFamilyCss = getFontCssFamily(edit.fontFamily);
          ctx.font = `${edit.italic ? 'italic ' : ''}${edit.bold ? 'bold ' : ''}${pxSize}px ${fontFamilyCss}`;
          ctx.textBaseline = 'middle';
          const tx =
            edit.align === 'center'
              ? rx + rw / 2
              : edit.align === 'right'
                ? rx + rw - 2
                : rx + 2;
          ctx.textAlign = edit.align;
          ctx.fillText(edit.newText, tx, ry + rh / 2);
          ctx.restore();
        }

        // 2) Bake ALL visual overlays (redact, whiteout, highlight, shapes, arrows, stamps, notes, text, signatures, images)
        await drawVisualOverlaysOnCanvas(
          ctx,
          pageOverlays,
          rendered.canvas.width,
          rendered.canvas.height,
          rendered.heightPt
        );
      }

      // 3) Collapse vertical empty gaps
      const stitched =
        opts.applyGapCollapse && pageGaps.length > 0
          ? stitchCanvasWithoutGaps(rendered.canvas, pageGaps, opts.gapKeepPaddingPt ?? 12, rendered.heightPt)
          : { canvas: rendered.canvas, segments: [{ sy: 0, sh: origCanvasH, dy: 0 }] };

      let finalCanvas = stitched.canvas;
      let finalWidthPt = rendered.widthPt;
      let finalHeightPt = (stitched.canvas.height / Math.max(1, stitched.canvas.width)) * rendered.widthPt;
      let cropNorm = { x: 0, y: 0, w: 1, h: 1 };

      // 4) Apply manual crop or auto-trim margins even after gap collapsing!
      if (activeCrop) {
        const pad = ps.manualCrop ? 0 : (opts.autoTrimPaddingPt ?? 18);
        let mappedCrop = activeCrop;
        if (opts.applyGapCollapse && pageGaps.length > 0) {
          const y1 = remapYNormThroughSegments(activeCrop.y, origCanvasH, stitched.segments, stitched.canvas.height);
          const y2 = remapYNormThroughSegments(activeCrop.y + activeCrop.h, origCanvasH, stitched.segments, stitched.canvas.height);
          mappedCrop = {
            x: activeCrop.x,
            y: Math.min(y1, y2),
            w: activeCrop.w,
            h: Math.max(0.08, Math.abs(y2 - y1)),
          };
        }
        const cropped = cropCanvasByRect(finalCanvas, mappedCrop, pad, finalWidthPt, finalHeightPt);
        finalCanvas = cropped.canvas;
        finalWidthPt = cropped.newWidthPt;
        finalHeightPt = cropped.newHeightPt;
        cropNorm = cropped.cropNorm;
      }

      // Remap interactive form fields & clickable links so they remain aligned after gap collapse + crop
      interactiveOverlaysToDraw = pageOverlays
        .filter((o) => o.kind === 'form-text' || o.kind === 'form-check' || o.kind === 'link')
        .map((ov) => {
          const y1 = remapYNormThroughSegments(ov.yNorm, origCanvasH, stitched.segments, stitched.canvas.height);
          const y2 = remapYNormThroughSegments(ov.yNorm + ov.hNorm, origCanvasH, stitched.segments, stitched.canvas.height);
          return {
            ...ov,
            xNorm: (ov.xNorm - cropNorm.x) / Math.max(0.01, cropNorm.w),
            yNorm: (y1 - cropNorm.y) / Math.max(0.01, cropNorm.h),
            wNorm: ov.wNorm / Math.max(0.01, cropNorm.w),
            hNorm: Math.max(0.01, (y2 - y1) / Math.max(0.01, cropNorm.h)),
          };
        });

      // 5) Bake custom-font Watermark, Header/Footer, and Page Numbers directly onto final canvas
      const fCtx = finalCanvas.getContext('2d');
      if (fCtx && finalHeightPt > 0) {
        const pxScale = finalCanvas.height / finalHeightPt;
        if (customWmFont && opts.watermark?.enabled && opts.watermark.text.trim()) {
          bakedWm = true;
          const wmCss = getFontCssFamily(opts.watermark.fontFamily);
          const rad = (opts.watermark.angle * Math.PI) / 180;
          fCtx.save();
          fCtx.fillStyle = opts.watermark.color || '#4f46e5';
          fCtx.globalAlpha = opts.watermark.opacity;
          fCtx.textAlign = 'center';
          fCtx.textBaseline = 'middle';
          if (opts.watermark.tiled) {
            const sz = opts.watermark.fontSize * 0.52 * pxScale;
            fCtx.font = `700 ${sz}px ${wmCss}`;
            for (let r = 0; r < 4; r++) {
              for (let c = 0; c < 3; c++) {
                const cx = ((c + 0.5) / 3) * finalCanvas.width;
                const cy = ((r + 0.5) / 4) * finalCanvas.height;
                fCtx.save();
                fCtx.translate(cx, cy);
                fCtx.rotate(rad);
                fCtx.fillText(opts.watermark.text, 0, 0);
                fCtx.restore();
              }
            }
          } else {
            const sz = opts.watermark.fontSize * pxScale;
            fCtx.font = `700 ${sz}px ${wmCss}`;
            fCtx.translate(finalCanvas.width / 2, finalCanvas.height / 2);
            fCtx.rotate(rad);
            fCtx.fillText(opts.watermark.text, 0, 0);
          }
          fCtx.restore();
        }
        if (customHfFont && opts.headerFooter?.enabled) {
          bakedHf = true;
          const hfCss = getFontCssFamily(opts.headerFooter.fontFamily);
          const sz = (opts.headerFooter.fontSize || 8.5) * pxScale;
          const repl = (s: string) =>
            s
              .replace(/\{page\}/g, String(outIdx + 1))
              .replace(/\{total\}/g, String(activePages.length))
              .replace(/\{date\}/g, new Date().toLocaleDateString());
          fCtx.save();
          fCtx.font = `400 ${sz}px ${hfCss}`;
          fCtx.fillStyle = '#64748B';
          fCtx.textBaseline = 'alphabetic';
          if (opts.headerFooter.headerLeft) {
            fCtx.textAlign = 'left';
            fCtx.fillText(repl(opts.headerFooter.headerLeft), 32 * pxScale, 22 * pxScale);
          }
          if (opts.headerFooter.headerRight) {
            fCtx.textAlign = 'right';
            fCtx.fillText(repl(opts.headerFooter.headerRight), finalCanvas.width - 32 * pxScale, 22 * pxScale);
          }
          if (opts.headerFooter.footerLeft) {
            fCtx.textAlign = 'left';
            fCtx.fillText(repl(opts.headerFooter.footerLeft), 32 * pxScale, finalCanvas.height - 16 * pxScale);
          }
          if (opts.headerFooter.footerRight) {
            fCtx.textAlign = 'right';
            fCtx.fillText(repl(opts.headerFooter.footerRight), finalCanvas.width - 32 * pxScale, finalCanvas.height - 16 * pxScale);
          }
          fCtx.restore();
        }
        if (customPnFont && opts.pageNumbers?.enabled) {
          bakedPn = true;
          const pnCss = getFontCssFamily(opts.pageNumbers.fontFamily);
          const num = (opts.pageNumbers.startAt ?? 1) + outIdx;
          const total = (opts.pageNumbers.startAt ?? 1) + activePages.length - 1;
          const label = (opts.pageNumbers.format || '{page} / {total}')
            .replace(/\{page\}/g, String(num))
            .replace(/\{total\}/g, String(total));
          const sz = (opts.pageNumbers.fontSize || 9) * pxScale;
          fCtx.save();
          fCtx.font = `400 ${sz}px ${pnCss}`;
          fCtx.fillStyle = '#64748B';
          fCtx.textBaseline = 'alphabetic';
          let px = finalCanvas.width / 2;
          let py = finalCanvas.height - 16 * pxScale;
          fCtx.textAlign = 'center';
          if (opts.pageNumbers.position === 'bottom-right') {
            px = finalCanvas.width - 32 * pxScale;
            fCtx.textAlign = 'right';
          } else if (opts.pageNumbers.position === 'bottom-left') {
            px = 32 * pxScale;
            fCtx.textAlign = 'left';
          } else if (opts.pageNumbers.position === 'top-right') {
            px = finalCanvas.width - 32 * pxScale;
            py = 24 * pxScale;
            fCtx.textAlign = 'right';
          }
          fCtx.fillText(label, px, py);
          fCtx.restore();
        }
      }

      const jpgDataUrl = finalCanvas.toDataURL('image/jpeg', 0.92);
      const jpgRes = await fetch(jpgDataUrl);
      const jpgBytes = new Uint8Array(await jpgRes.arrayBuffer());
      const embedded = await outPdf.embedJpg(jpgBytes);
      page = outPdf.addPage([finalWidthPt, finalHeightPt]);
      page.drawImage(embedded, { x: 0, y: 0, width: finalWidthPt, height: finalHeightPt });
    } else if (ps.sourcePageIndex !== null && ps.sourcePageIndex < srcPdfDoc.getPageCount()) {
      const [copied] = await outPdf.copyPages(srcPdfDoc, [ps.sourcePageIndex]);
      if (ps.rotation) {
        const curRot = copied.getRotation().angle;
        copied.setRotation(degrees((curRot + ps.rotation) % 360));
      }
      page = outPdf.addPage(copied);

      const { width, height } = page.getSize();

      // True In-Place Vector Text Edits
      for (const edit of pageEdits) {
        const x = edit.xNorm * width;
        const w = edit.wNorm * width;
        const h = edit.hNorm * height;
        const yBottom = height - (edit.yNorm + edit.hNorm) * height;
        page.drawRectangle({
          x: x - 1,
          y: yBottom - 1,
          width: w + 2,
          height: h + 2,
          color: hexToRgbColor(edit.bgColor || '#ffffff'),
        });
        const font = await getFont(edit.fontFamily, edit.bold, edit.italic);
        const safeText = sanitizePdfText(edit.newText);
        const textWidth = font.widthOfTextAtSize(safeText, edit.fontSizePt);
        let drawX = x + 1.5;
        if (edit.align === 'center') drawX = x + (w - textWidth) / 2;
        if (edit.align === 'right') drawX = x + w - textWidth - 1.5;
        // Center cap-height vertically inside box to match CSS flex items-center preview
        page.drawText(safeText, {
          x: drawX,
          y: yBottom + (h - edit.fontSizePt * 0.72) / 2,
          size: edit.fontSizePt,
          font,
          color: hexToRgbColor(edit.color || '#0f172a'),
        });
      }
    } else {
      page = outPdf.addPage([ps.widthPt || 612, ps.heightPt || 792]);
    }

    const { width, height } = page.getSize();

    // Draw vector overlays (or only remapped interactive fields/links when visual overlays were canvas-baked)
    for (const ov of interactiveOverlaysToDraw) {
      if (usedCanvasBake && ov.kind !== 'form-text' && ov.kind !== 'form-check' && ov.kind !== 'link') {
        continue;
      }
      const x = ov.xNorm * width;
      const w = ov.wNorm * width;
      const h = ov.hNorm * height;
      const yBottom = height - (ov.yNorm + ov.hNorm) * height;

      if (ov.kind === 'whiteout') {
        page.drawRectangle({
          x,
          y: yBottom,
          width: w,
          height: h,
          color: hexToRgbColor(ov.fillColor || '#ffffff'),
        });
      } else if (ov.kind === 'redact' && !opts.rasterizeSafeRedactions) {
        page.drawRectangle({
          x,
          y: yBottom,
          width: w,
          height: h,
          color: rgb(0, 0, 0),
        });
      } else if (ov.kind === 'rect') {
        page.drawRectangle({
          x,
          y: yBottom,
          width: w,
          height: h,
          borderColor: hexToRgbColor(ov.color || '#4f46e5'),
          borderWidth: ov.strokeWidth ?? 1.5,
          color: ov.fillColor && ov.fillColor !== 'transparent' ? hexToRgbColor(ov.fillColor) : undefined,
          opacity: ov.opacity ?? 1,
        });
      } else if (ov.kind === 'ellipse') {
        page.drawEllipse({
          x: x + w / 2,
          y: yBottom + h / 2,
          xScale: Math.max(2, w / 2),
          yScale: Math.max(2, h / 2),
          borderColor: hexToRgbColor(ov.color || '#4f46e5'),
          borderWidth: ov.strokeWidth ?? 1.5,
          color: ov.fillColor && ov.fillColor !== 'transparent' ? hexToRgbColor(ov.fillColor) : undefined,
          opacity: ov.opacity ?? 1,
        });
      } else if ((ov.kind === 'line' || ov.kind === 'arrow') && ov.points && ov.points.length >= 2) {
        const s = ov.points[0];
        const e = ov.points[ov.points.length - 1];
        const sx = s.x * width;
        const sy = height - s.y * height;
        const ex = e.x * width;
        const ey = height - e.y * height;
        page.drawLine({
          start: { x: sx, y: sy },
          end: { x: ex, y: ey },
          thickness: ov.strokeWidth ?? 2,
          color: hexToRgbColor(ov.color || '#4f46e5'),
        });
        if (ov.kind === 'arrow') {
          const angle = Math.atan2(ey - sy, ex - sx);
          const headLen = 10;
          page.drawLine({
            start: { x: ex, y: ey },
            end: { x: ex - headLen * Math.cos(angle - 0.5), y: ey - headLen * Math.sin(angle - 0.5) },
            thickness: ov.strokeWidth ?? 2,
            color: hexToRgbColor(ov.color || '#4f46e5'),
          });
          page.drawLine({
            start: { x: ex, y: ey },
            end: { x: ex - headLen * Math.cos(angle + 0.5), y: ey - headLen * Math.sin(angle + 0.5) },
            thickness: ov.strokeWidth ?? 2,
            color: hexToRgbColor(ov.color || '#4f46e5'),
          });
        }
      } else if ((ov.kind === 'path' || ov.kind === 'highlight') && ov.points && ov.points.length >= 2) {
        const col = hexToRgbColor(ov.color || (ov.kind === 'highlight' ? '#FACC15' : '#0f172a'));
        const op = ov.opacity ?? (ov.kind === 'highlight' ? 0.35 : 1);
        const thick = ov.strokeWidth ?? (ov.kind === 'highlight' ? 14 : 2);
        for (let k = 1; k < ov.points.length; k++) {
          page.drawLine({
            start: { x: ov.points[k - 1].x * width, y: height - ov.points[k - 1].y * height },
            end: { x: ov.points[k].x * width, y: height - ov.points[k].y * height },
            thickness: thick,
            color: col,
            opacity: op,
          });
        }
      } else if (ov.kind === 'text' || ov.kind === 'stamp' || ov.kind === 'note') {
        const font = await getFont(ov.fontFamily || 'helvetica', ov.bold || ov.kind === 'stamp', ov.italic);
        const size = ov.fontSizePt ?? (ov.kind === 'stamp' ? 12 : 12);
        if (ov.kind === 'stamp') {
          page.drawRectangle({
            x,
            y: yBottom,
            width: w,
            height: h,
            borderColor: hexToRgbColor(ov.color || '#4f46e5'),
            borderWidth: 2,
            opacity: ov.opacity ?? 0.9,
          });
          const label = sanitizePdfText(ov.text || 'APPROVED');
          const tw = font.widthOfTextAtSize(label, size);
          page.drawText(label, {
            x: x + Math.max(4, (w - tw) / 2),
            y: yBottom + Math.max(2, (h - size * 0.72) / 2),
            size,
            font,
            color: hexToRgbColor(ov.color || '#4f46e5'),
            opacity: ov.opacity ?? 0.9,
          });
        } else if (ov.kind === 'note') {
          page.drawRectangle({
            x,
            y: yBottom,
            width: w,
            height: h,
            color: hexToRgbColor('#FEF3C7'),
            borderColor: hexToRgbColor('#D97706'),
            borderWidth: 0.75,
          });
          page.drawText(sanitizePdfText(ov.text || 'Note'), {
            x: x + 6,
            y: yBottom + h - 14,
            size: 9,
            font,
            color: hexToRgbColor('#451A03'),
            maxWidth: Math.max(20, w - 12),
            lineHeight: 12,
          });
        } else {
          if (ov.fillColor && ov.fillColor !== 'transparent') {
            page.drawRectangle({ x, y: yBottom, width: w, height: h, color: hexToRgbColor(ov.fillColor) });
          }
          page.drawText(sanitizePdfText(ov.text || ''), {
            x: x + 2,
            y: yBottom + Math.max(2, h - size - 2),
            size,
            font,
            color: hexToRgbColor(ov.color || '#0f172a'),
            maxWidth: Math.max(20, w - 4),
            lineHeight: size * 1.25,
          });
        }
      } else if ((ov.kind === 'signature' || ov.kind === 'image') && ov.imageDataUrl) {
        try {
          const { bytes, isPng } = await dataUrlToBytes(ov.imageDataUrl);
          const img = isPng ? await outPdf.embedPng(bytes) : await outPdf.embedJpg(bytes);
          // Match object-contain aspect fit from live preview
          const scale = Math.min(w / Math.max(1, img.width), h / Math.max(1, img.height));
          const dw = img.width * scale;
          const dh = img.height * scale;
          page.drawImage(img, {
            x: x + (w - dw) / 2,
            y: yBottom + (h - dh) / 2,
            width: dw,
            height: dh,
            opacity: ov.opacity ?? 1,
          });
        } catch {
          // ignore malformed embedded image
        }
      } else if (ov.kind === 'form-text') {
        const tf = form.createTextField(ov.fieldName || `field_${outIdx}_${Math.random().toString(36).slice(2, 6)}`);
        tf.setText(ov.text || '');
        tf.addToPage(page, { x, y: yBottom, width: Math.max(40, w), height: Math.max(18, h) });
      } else if (ov.kind === 'form-check') {
        const cb = form.createCheckBox(ov.fieldName || `check_${outIdx}_${Math.random().toString(36).slice(2, 6)}`);
        if (ov.checked) cb.check();
        cb.addToPage(page, { x, y: yBottom, width: Math.max(14, w), height: Math.max(14, h) });
      } else if (ov.kind === 'link' && ov.url) {
        const linkAnnot = outPdf.context.register(
          outPdf.context.obj({
            Type: 'Annot',
            Subtype: 'Link',
            Rect: [x, yBottom, x + w, yBottom + h],
            Border: [0, 0, 0],
            A: {
              Type: 'Action',
              S: 'URI',
              URI: ov.url,
            },
          })
        );
        page.node.addAnnot(linkAnnot);
        page.drawRectangle({
          x,
          y: yBottom,
          width: w,
          height: h,
          borderColor: hexToRgbColor('#2563EB'),
          borderWidth: 0.75,
          opacity: 0.5,
        });
      }
    }

    // Watermark (exact rotated center math matching CSS transform: rotate())
    if (!bakedWm && opts.watermark?.enabled && opts.watermark.text.trim()) {
      const wmFont = await getFont(opts.watermark.fontFamily || 'helvetica', true, false);
      const wmText = sanitizePdfText(opts.watermark.text);
      const wmColor = hexToRgbColor(opts.watermark.color || '#4f46e5');
      // PDF rotate is counter-clockwise while CSS rotate() is clockwise
      const pdfAngleDeg = -opts.watermark.angle;
      const rad = (pdfAngleDeg * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      if (opts.watermark.tiled) {
        const sz = opts.watermark.fontSize * 0.52;
        const tw = wmFont.widthOfTextAtSize(wmText, sz);
        const capH = sz * 0.72;
        const cols = 3;
        const rows = 4;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const cx = ((c + 0.5) / cols) * width;
            const cy = ((r + 0.5) / rows) * height;
            page.drawText(wmText, {
              x: cx - (tw / 2) * cos + (capH / 2) * sin,
              y: cy - (tw / 2) * sin - (capH / 2) * cos,
              size: sz,
              font: wmFont,
              color: wmColor,
              opacity: opts.watermark.opacity,
              rotate: degrees(pdfAngleDeg),
            });
          }
        }
      } else {
        const sz = opts.watermark.fontSize;
        const tw = wmFont.widthOfTextAtSize(wmText, sz);
        const capH = sz * 0.72;
        page.drawText(wmText, {
          x: width / 2 - (tw / 2) * cos + (capH / 2) * sin,
          y: height / 2 - (tw / 2) * sin - (capH / 2) * cos,
          size: sz,
          font: wmFont,
          color: wmColor,
          opacity: opts.watermark.opacity,
          rotate: degrees(pdfAngleDeg),
        });
      }
    }

    // Header & Footer
    if (!bakedHf && opts.headerFooter?.enabled) {
      const hfFont = await getFont(opts.headerFooter.fontFamily || 'helvetica', false, false);
      const hfSize = opts.headerFooter.fontSize || 8.5;
      const replTokens = (s: string) =>
        sanitizePdfText(
          s
            .replace(/\{page\}/g, String(outIdx + 1))
            .replace(/\{total\}/g, String(activePages.length))
            .replace(/\{date\}/g, new Date().toLocaleDateString())
        );
      if (opts.headerFooter.headerLeft) {
        page.drawText(replTokens(opts.headerFooter.headerLeft), { x: 32, y: height - 22, size: hfSize, font: hfFont, color: hexToRgbColor('#64748B') });
      }
      if (opts.headerFooter.headerRight) {
        const txt = replTokens(opts.headerFooter.headerRight);
        const tw = hfFont.widthOfTextAtSize(txt, hfSize);
        page.drawText(txt, { x: width - 32 - tw, y: height - 22, size: hfSize, font: hfFont, color: hexToRgbColor('#64748B') });
      }
      if (opts.headerFooter.footerLeft) {
        page.drawText(replTokens(opts.headerFooter.footerLeft), { x: 32, y: 16, size: hfSize, font: hfFont, color: hexToRgbColor('#64748B') });
      }
      if (opts.headerFooter.footerRight) {
        const txt = replTokens(opts.headerFooter.footerRight);
        const tw = hfFont.widthOfTextAtSize(txt, hfSize);
        page.drawText(txt, { x: width - 32 - tw, y: 16, size: hfSize, font: hfFont, color: hexToRgbColor('#64748B') });
      }
    }

    // Page Numbers
    if (!bakedPn && opts.pageNumbers?.enabled) {
      const pnFont = await getFont(opts.pageNumbers.fontFamily || 'helvetica', false, false);
      const num = (opts.pageNumbers.startAt ?? 1) + outIdx;
      const total = (opts.pageNumbers.startAt ?? 1) + activePages.length - 1;
      const label = sanitizePdfText(
        (opts.pageNumbers.format || '{page} / {total}')
          .replace(/\{page\}/g, String(num))
          .replace(/\{total\}/g, String(total))
      );
      const sz = opts.pageNumbers.fontSize || 9;
      const tw = pnFont.widthOfTextAtSize(label, sz);
      let px = (width - tw) / 2;
      let py = 16;
      if (opts.pageNumbers.position === 'bottom-right') px = width - 32 - tw;
      if (opts.pageNumbers.position === 'bottom-left') px = 32;
      if (opts.pageNumbers.position === 'top-right') {
        px = width - 32 - tw;
        py = height - 24;
      }
      page.drawText(label, { x: px, y: py, size: sz, font: pnFont, color: hexToRgbColor('#64748B') });
    }

    // Auto-Trim Margins / Manual Crop when NOT already cropped on canvas
    if (!usedCanvasBake && activeCrop) {
      const pad = ps.manualCrop ? 0 : (opts.autoTrimPaddingPt ?? 18);
      const cx = Math.max(0, activeCrop.x * width - pad);
      const cyTop = Math.max(0, activeCrop.y * height - pad);
      const cw = Math.min(width - cx, activeCrop.w * width + pad * 2);
      const ch = Math.min(height - cyTop, activeCrop.h * height + pad * 2);
      const cyBottom = Math.max(0, height - (cyTop + ch));
      if (cw > 60 && ch > 60) {
        page.setCropBox(cx, cyBottom, cw, ch);
        page.setMediaBox(cx, cyBottom, cw, ch);
      }
    }
  }

  await destroyPdfDocument(jsDoc);
  return outPdf.save();
}

// =========================================================================
// STANDALONE TOOL OPERATIONS (All 100% Real Client-Side PDF / ZIP Engines)
// =========================================================================

export async function mergePdfFiles(files: Array<{ bytes: Uint8Array; isImage?: boolean; mime?: string }>): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  for (const f of files) {
    if (f.isImage) {
      let img;
      const mime = (f.mime || '').toLowerCase();
      if (mime.includes('png')) {
        img = await out.embedPng(f.bytes);
      } else if (mime.includes('jpeg') || mime.includes('jpg')) {
        img = await out.embedJpg(f.bytes);
      } else {
        const blob = new Blob([new Uint8Array(f.bytes)], { type: mime || 'image/webp' });
        const url = URL.createObjectURL(blob);
        try {
          const loaded = await loadImageFromDataUrl(url);
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, loaded.naturalWidth || loaded.width || 1);
          canvas.height = Math.max(1, loaded.naturalHeight || loaded.height || 1);
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(loaded, 0, 0);
            const pngBytes = new Uint8Array(await (await fetch(canvas.toDataURL('image/png'))).arrayBuffer());
            img = await out.embedPng(pngBytes);
          } else {
            img = await out.embedJpg(f.bytes);
          }
        } finally {
          URL.revokeObjectURL(url);
        }
      }
      const scale = Math.min(595 / img.width, 842 / img.height, 1);
      const page = out.addPage([img.width * scale + 32, img.height * scale + 32]);
      page.drawImage(img, { x: 16, y: 16, width: img.width * scale, height: img.height * scale });
    } else {
      const doc = await PDFDocument.load(cloneBytes(f.bytes), { ignoreEncryption: true });
      const copied = await out.copyPages(doc, doc.getPageIndices());
      copied.forEach((p) => out.addPage(p));
    }
  }
  return out.save();
}

export function parsePageRange(rangeStr: string, maxPages: number): number[] {
  const set = new Set<number>();
  const parts = rangeStr.split(',').map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    if (part.includes('-')) {
      const [aStr, bStr] = part.split('-').map((s) => s.trim());
      const a = Math.max(1, parseInt(aStr, 10) || 1);
      const b = Math.min(maxPages, parseInt(bStr, 10) || maxPages);
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) {
        set.add(i - 1);
      }
    } else {
      const n = parseInt(part, 10);
      if (Number.isFinite(n) && n >= 1 && n <= maxPages) {
        set.add(n - 1);
      }
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

export async function extractPagesBytes(bytes: Uint8Array, pageIndices: number[]): Promise<Uint8Array> {
  const src = await PDFDocument.load(cloneBytes(bytes), { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const valid = pageIndices.filter((i) => i >= 0 && i < src.getPageCount());
  const copied = await out.copyPages(src, valid);
  copied.forEach((p) => out.addPage(p));
  return out.save();
}

export async function burstPdfToZip(bytes: Uint8Array, baseName = 'page'): Promise<Blob> {
  const src = await PDFDocument.load(cloneBytes(bytes), { ignoreEncryption: true });
  const zip = new JSZip();
  for (let i = 0; i < src.getPageCount(); i++) {
    const single = await PDFDocument.create();
    const [copied] = await single.copyPages(src, [i]);
    single.addPage(copied);
    const saved = await single.save();
    zip.file(`${baseName}_${String(i + 1).padStart(3, '0')}.pdf`, saved);
  }
  return zip.generateAsync({ type: 'blob' });
}

export async function compressPdfBytes(
  bytes: Uint8Array,
  quality = 0.72,
  scale = 1.35,
  grayscale = false
): Promise<Uint8Array> {
  const jsDoc = await loadPdfDocument(bytes);
  const out = await PDFDocument.create();
  for (let i = 0; i < jsDoc.numPages; i++) {
    const rendered = await renderPageToCanvas(jsDoc, i, scale);
    if (grayscale) {
      const ctx = rendered.canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        const imgData = ctx.getImageData(0, 0, rendered.width, rendered.height);
        const d = imgData.data;
        for (let p = 0; p < d.length; p += 4) {
          const lum = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
          d[p] = d[p + 1] = d[p + 2] = Math.min(255, Math.max(0, (lum - 128) * 1.08 + 128));
        }
        ctx.putImageData(imgData, 0, 0);
      }
    }
    const url = rendered.canvas.toDataURL('image/jpeg', quality);
    const jpgBytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
    const img = await out.embedJpg(jpgBytes);
    const page = out.addPage([rendered.widthPt, rendered.heightPt]);
    page.drawImage(img, { x: 0, y: 0, width: rendered.widthPt, height: rendered.heightPt });
  }
  await destroyPdfDocument(jsDoc);
  return out.save();
}

export async function extractAllTextFromPdf(bytes: Uint8Array): Promise<Array<{ page: number; text: string }>> {
  const doc = await loadPdfDocument(bytes);
  const pages: Array<{ page: number; text: string }> = [];
  for (let i = 0; i < doc.numPages; i++) {
    const items = await extractPageTextItems(doc, i);
    const lines = items.map((it) => it.text).join('\n');
    pages.push({ page: i + 1, text: lines });
  }
  await destroyPdfDocument(doc);
  return pages;
}

export interface LayoutTextBlock {
  text: string;
  xPct: number;
  yPct: number;
  wPct: number;
  fontSizeRatio: number; // relative to page height * 100 (approximate CSS %/pt ratio)
  bold: boolean;
  italic: boolean;
  align: 'left' | 'center' | 'right';
  fontFamily: 'sans' | 'serif' | 'mono';
  color?: string;
}

export interface ExtractedLayoutPage {
  page: number;
  aspectRatio: number; // width / height
  blocks: LayoutTextBlock[];
  exactPlainText: string;
  markdown: string;
  previewImageDataUrl?: string;
}

/**
 * Local zero-upload PDF layout extractor that preserves exact x/y positioning,
 * font size hierarchy, bold/italic styles, horizontal spacing gaps, and vertical gaps.
 */
export async function extractPdfLayoutPages(
  bytes: Uint8Array,
  includePreview = true
): Promise<ExtractedLayoutPage[]> {
  const doc = await loadPdfDocument(bytes);
  const results: ExtractedLayoutPage[] = [];

  for (let pIdx = 0; pIdx < doc.numPages; pIdx++) {
    const page = await doc.getPage(pIdx + 1);
    const vp = page.getViewport({ scale: 1 });
    const items = await extractPageTextItems(doc, pIdx);
    const blocks: LayoutTextBlock[] = items.map((it) => ({
      text: it.text,
      xPct: Math.max(0, Math.min(98, it.xNorm * 100)),
      yPct: Math.max(0, Math.min(98, it.yNorm * 100)),
      wPct: Math.max(5, Math.min(100 - it.xNorm * 100, it.wNorm * 100)),
      fontSizeRatio: Math.max(0.9, Math.min(9, (it.fontSizePt / Math.max(1, vp.height)) * 100)),
      bold: it.bold,
      italic: it.italic,
      align: 'left',
      fontFamily: it.fontFamily === 'times' ? 'serif' : it.fontFamily === 'courier' ? 'mono' : 'sans',
      color: '#0f172a',
    }));

    // Build exact space- and blank-line-preserving plain text grid
    const sorted = [...items].sort((a, b) => a.yNorm - b.yNorm || a.xNorm - b.xNorm);
    const cols = 110;
    const rows: Array<{ yNorm: number; hNorm: number; line: string[] }> = [];
    for (const it of sorted) {
      let row = rows.find((r) => Math.abs(r.yNorm - it.yNorm) < Math.max(0.009, it.hNorm * 0.45));
      if (!row) {
        row = { yNorm: it.yNorm, hNorm: it.hNorm, line: new Array(cols).fill(' ') };
        rows.push(row);
      }
      const startCol = Math.max(0, Math.min(cols - 1, Math.round(it.xNorm * cols)));
      for (let k = 0; k < it.text.length && startCol + k < cols; k++) {
        row.line[startCol + k] = it.text[k];
      }
    }
    rows.sort((a, b) => a.yNorm - b.yNorm);

    const outLines: string[] = [];
    for (let i = 0; i < rows.length; i++) {
      if (i > 0) {
        const dy = rows[i].yNorm - (rows[i - 1].yNorm + rows[i - 1].hNorm);
        const blankCount = Math.max(0, Math.min(8, Math.floor(dy / 0.022)));
        for (let b = 0; b < blankCount; b++) outLines.push('');
      }
      outLines.push(rows[i].line.join('').replace(/\s+$/, ''));
    }

    const mdLines: string[] = [];
    for (const b of blocks) {
      if (b.fontSizeRatio >= 2.4) mdLines.push(`# ${b.text}`);
      else if (b.fontSizeRatio >= 1.75) mdLines.push(`## ${b.text}`);
      else if (b.bold) mdLines.push(`**${b.text}**`);
      else mdLines.push(b.text);
    }

    let previewImageDataUrl: string | undefined;
    if (includePreview) {
      const rendered = await renderPageToCanvas(doc, pIdx, 1.3);
      previewImageDataUrl = rendered.canvas.toDataURL('image/jpeg', 0.86);
    }

    results.push({
      page: pIdx + 1,
      aspectRatio: vp.width / Math.max(1, vp.height),
      blocks,
      exactPlainText: outLines.join('\n'),
      markdown: mdLines.join('\n\n'),
      previewImageDataUrl,
    });
  }

  await destroyPdfDocument(doc);
  return results;
}

export async function pdfToImagesZip(
  bytes: Uint8Array,
  format: 'png' | 'jpeg' | 'webp' = 'png',
  scale = 2,
  baseName = 'page'
): Promise<Blob> {
  const doc = await loadPdfDocument(bytes);
  const zip = new JSZip();
  const mime = format === 'jpeg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
  const ext = format === 'jpeg' ? 'jpg' : format;
  for (let i = 0; i < doc.numPages; i++) {
    const { canvas } = await renderPageToCanvas(doc, i, scale);
    const url = canvas.toDataURL(mime, 0.92);
    const arr = new Uint8Array(await (await fetch(url)).arrayBuffer());
    zip.file(`${baseName}_${String(i + 1).padStart(3, '0')}.${ext}`, arr);
  }
  await destroyPdfDocument(doc);
  return zip.generateAsync({ type: 'blob' });
}

export async function imagesToPdfBytes(
  files: File[],
  pageSize: 'fit' | 'a4' | 'letter' = 'a4',
  marginPt = 20
): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  for (const file of files) {
    const arr = new Uint8Array(await file.arrayBuffer());
    let img;
    if (file.type === 'image/png') {
      img = await out.embedPng(arr);
    } else if (file.type === 'image/jpeg') {
      img = await out.embedJpg(arr);
    } else {
      // Convert WebP/other via canvas -> PNG
      const bmp = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = bmp.width;
      canvas.height = bmp.height;
      canvas.getContext('2d')?.drawImage(bmp, 0, 0);
      const pngUrl = canvas.toDataURL('image/png');
      const pngBytes = new Uint8Array(await (await fetch(pngUrl)).arrayBuffer());
      img = await out.embedPng(pngBytes);
    }

    if (pageSize === 'fit') {
      const p = out.addPage([img.width + marginPt * 2, img.height + marginPt * 2]);
      p.drawImage(img, { x: marginPt, y: marginPt, width: img.width, height: img.height });
    } else {
      const [pw, ph] = pageSize === 'letter' ? [612, 792] : [595.28, 841.89];
      const landscape = img.width > img.height * 1.2;
      const w = landscape ? ph : pw;
      const h = landscape ? pw : ph;
      const maxW = w - marginPt * 2;
      const maxH = h - marginPt * 2;
      const s = Math.min(maxW / img.width, maxH / img.height);
      const dw = img.width * s;
      const dh = img.height * s;
      const p = out.addPage([w, h]);
      p.drawImage(img, { x: (w - dw) / 2, y: (h - dh) / 2, width: dw, height: dh });
    }
  }
  return out.save();
}

export async function textToPdfBytes(text: string, title = 'Document', fontFamily = 'helvetica'): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  out.setTitle(title);
  const pw = 612;
  const ph = 792;
  const margin = 52;

  if (!isStandardPdfFont(fontFamily)) {
    await ensureFontsLoaded([fontFamily]);
    const cssFam = getFontCssFamily(fontFamily);
    const scale = 2;
    const cw = pw * scale;
    const ch = ph * scale;
    const m = margin * scale;
    let canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    let ctx = canvas.getContext('2d')!;
    const resetPage = () => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, cw, ch);
      ctx.fillStyle = '#0f172a';
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
    };
    resetPage();
    let y = m;
    const flushPage = async () => {
      const url = canvas.toDataURL('image/jpeg', 0.92);
      const imgBytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
      const img = await out.embedJpg(imgBytes);
      const p = out.addPage([pw, ph]);
      p.drawImage(img, { x: 0, y: 0, width: pw, height: ph });
    };
    for (const raw of text.split(/\r?\n/)) {
      const isH1 = raw.startsWith('# ');
      const isH2 = raw.startsWith('## ');
      const line = isH1 ? raw.slice(2) : isH2 ? raw.slice(3) : raw;
      const sz = (isH1 ? 22 : isH2 ? 15 : 11) * scale;
      const lh = sz * 1.45;
      ctx.font = `${isH1 || isH2 ? 700 : 400} ${sz}px ${cssFam}`;
      if (!line.trim()) {
        y += lh * 0.7;
        continue;
      }
      const wrapped = wrapCanvasText(ctx, line, cw - m * 2);
      for (const wl of wrapped) {
        if (y + lh > ch - m) {
          await flushPage();
          canvas = document.createElement('canvas');
          canvas.width = cw;
          canvas.height = ch;
          ctx = canvas.getContext('2d')!;
          resetPage();
          y = m;
        }
        ctx.font = `${isH1 || isH2 ? 700 : 400} ${sz}px ${cssFam}`;
        ctx.fillText(wl, m, y);
        y += lh;
      }
      if (isH1) y += lh * 0.25;
    }
    await flushPage();
    return out.save();
  }

  const helv = await out.embedFont(getStandardFontEnum(fontFamily, false, false));
  const helvBold = await out.embedFont(getStandardFontEnum(fontFamily, true, false));
  let page = out.addPage([pw, ph]);
  let y = ph - margin;

  const lines = sanitizePdfText(text).split(/\r?\n/);
  for (const raw of lines) {
    const isH1 = raw.startsWith('# ');
    const isH2 = raw.startsWith('## ');
    const line = isH1 ? raw.slice(2) : isH2 ? raw.slice(3) : raw;
    const font = isH1 || isH2 ? helvBold : helv;
    const size = isH1 ? 20 : isH2 ? 14 : 10.5;
    const lh = size * 1.45;
    const maxW = pw - margin * 2;

    if (!line.trim()) {
      y -= lh * 0.7;
      continue;
    }

    // Wrap text cleanly
    const words = line.split(' ');
    let cur = '';
    for (const word of words) {
      const candidate = cur ? `${cur} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) > maxW && cur) {
        if (y < margin + lh) {
          page = out.addPage([pw, ph]);
          y = ph - margin;
        }
        page.drawText(cur, { x: margin, y, size, font, color: hexToRgbColor('#0f172a') });
        y -= lh;
        cur = word;
      } else {
        cur = candidate;
      }
    }
    if (cur) {
      if (y < margin + lh) {
        page = out.addPage([pw, ph]);
        y = ph - margin;
      }
      page.drawText(cur, { x: margin, y, size, font, color: hexToRgbColor('#0f172a') });
      y -= isH1 ? lh * 1.25 : lh;
    }
  }
  return out.save();
}

export async function csvToPdfBytes(rows: string[][], title = 'Data Report', fontFamily = 'helvetica'): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  out.setTitle(title);
  const pw = 792;
  const ph = 612;
  const margin = 40;

  if (!isStandardPdfFont(fontFamily) && rows.length) {
    await ensureFontsLoaded([fontFamily]);
    const cssFam = getFontCssFamily(fontFamily);
    const scale = 2;
    const cw = pw * scale;
    const ch = ph * scale;
    const m = margin * scale;
    const cols = Math.max(1, rows[0].length);
    const colW = (cw - m * 2) / cols;
    let canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    let ctx = canvas.getContext('2d')!;
    const initPage = (first: boolean) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, cw, ch);
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      if (first) {
        ctx.fillStyle = '#0f172a';
        ctx.font = `700 ${16 * scale}px ${cssFam}`;
        ctx.fillText(title, m, m + 8 * scale);
        return m + 36 * scale;
      }
      return m;
    };
    const flushPage = async () => {
      const url = canvas.toDataURL('image/jpeg', 0.92);
      const img = await out.embedJpg(new Uint8Array(await (await fetch(url)).arrayBuffer()));
      out.addPage([pw, ph]).drawImage(img, { x: 0, y: 0, width: pw, height: ph });
    };
    let y = initPage(true);
    for (let rIdx = 0; rIdx < rows.length; rIdx++) {
      const rowH = (rIdx === 0 ? 24 : 21) * scale;
      if (y + rowH > ch - m) {
        await flushPage();
        canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        ctx = canvas.getContext('2d')!;
        y = initPage(false);
      }
      if (rIdx === 0) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(m, y, cw - m * 2, rowH);
      } else if (rIdx % 2 === 0) {
        ctx.fillStyle = '#F3F4F6';
        ctx.fillRect(m, y, cw - m * 2, rowH);
      }
      ctx.fillStyle = rIdx === 0 ? '#FFFFFF' : '#1E293B';
      ctx.font = `${rIdx === 0 ? 700 : 400} ${(rIdx === 0 ? 9 : 8.5) * scale}px ${cssFam}`;
      for (let c = 0; c < cols; c++) {
        const val = String(rows[rIdx][c] ?? '').slice(0, 32);
        ctx.fillText(val, m + c * colW + 6 * scale, y + rowH / 2);
      }
      y += rowH;
    }
    await flushPage();
    return out.save();
  }

  const helv = await out.embedFont(getStandardFontEnum(fontFamily, false, false));
  const helvBold = await out.embedFont(getStandardFontEnum(fontFamily, true, false));
  let page = out.addPage([pw, ph]);
  let y = ph - margin;

  page.drawText(sanitizePdfText(title), { x: margin, y, size: 16, font: helvBold, color: hexToRgbColor('#0f172a') });
  y -= 28;

  if (!rows.length) return out.save();
  const cols = Math.max(1, rows[0].length);
  const colW = (pw - margin * 2) / cols;

  rows.forEach((row, rIdx) => {
    if (y < margin + 22) {
      page = out.addPage([pw, ph]);
      y = ph - margin;
    }
    if (rIdx === 0) {
      page.drawRectangle({ x: margin, y: y - 5, width: pw - margin * 2, height: 22, color: hexToRgbColor('#0f172a') });
    } else if (rIdx % 2 === 0) {
      page.drawRectangle({ x: margin, y: y - 5, width: pw - margin * 2, height: 20, color: hexToRgbColor('#F3F3EE') });
    }
    for (let c = 0; c < cols; c++) {
      const val = sanitizePdfText(String(row[c] ?? '')).slice(0, 32);
      page.drawText(val, {
        x: margin + c * colW + 6,
        y,
        size: rIdx === 0 ? 9 : 8.5,
        font: rIdx === 0 ? helvBold : helv,
        color: rIdx === 0 ? rgb(1, 1, 1) : hexToRgbColor('#232320'),
        maxWidth: colW - 10,
      });
    }
    y -= rIdx === 0 ? 24 : 20;
  });
  return out.save();
}

export async function createContactSheetPdf(bytes: Uint8Array, grid: 2 | 3 = 2): Promise<Uint8Array> {
  const jsDoc = await loadPdfDocument(bytes);
  const out = await PDFDocument.create();
  const pw = 612;
  const ph = 792;
  const margin = 28;
  const gap = 14;
  const perPage = grid * grid;
  const cellW = (pw - margin * 2 - gap * (grid - 1)) / grid;
  const cellH = (ph - margin * 2 - gap * (grid - 1)) / grid;

  let page = out.addPage([pw, ph]);
  for (let i = 0; i < jsDoc.numPages; i++) {
    const slot = i % perPage;
    if (i > 0 && slot === 0) page = out.addPage([pw, ph]);
    const col = slot % grid;
    const row = Math.floor(slot / grid);
    const { canvas } = await renderPageToCanvas(jsDoc, i, 1.0);
    const jpg = new Uint8Array(await (await fetch(canvas.toDataURL('image/jpeg', 0.85))).arrayBuffer());
    const img = await out.embedJpg(jpg);
    const scale = Math.min(cellW / img.width, cellH / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    const x = margin + col * (cellW + gap) + (cellW - dw) / 2;
    const y = ph - margin - (row + 1) * cellH - row * gap + (cellH - dh) / 2;
    page.drawRectangle({ x, y, width: dw, height: dh, borderColor: hexToRgbColor('#D4D4CE'), borderWidth: 0.5 });
    page.drawImage(img, { x, y, width: dw, height: dh });
  }
  await destroyPdfDocument(jsDoc);
  return out.save();
}

export async function getPdfMetadata(bytes: Uint8Array) {
  const doc = await PDFDocument.load(cloneBytes(bytes), { ignoreEncryption: true });
  return {
    title: doc.getTitle() || '',
    author: doc.getAuthor() || '',
    subject: doc.getSubject() || '',
    keywords: doc.getKeywords() || '',
    creator: doc.getCreator() || '',
    producer: doc.getProducer() || '',
    pageCount: doc.getPageCount(),
  };
}

export async function updatePdfMetadata(
  bytes: Uint8Array,
  meta: { title: string; author: string; subject: string; keywords: string; creator?: string; producer?: string }
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(cloneBytes(bytes), { ignoreEncryption: true });
  doc.setTitle(meta.title);
  doc.setAuthor(meta.author);
  doc.setSubject(meta.subject);
  doc.setKeywords(meta.keywords ? meta.keywords.split(',').map((s) => s.trim()) : []);
  if (meta.creator !== undefined) doc.setCreator(meta.creator);
  if (meta.producer !== undefined) doc.setProducer(meta.producer);
  return doc.save();
}

export async function flattenPdfBytes(bytes: Uint8Array): Promise<Uint8Array> {
  const doc = await PDFDocument.load(cloneBytes(bytes), { ignoreEncryption: true });
  try {
    doc.getForm().flatten();
  } catch {
    // No form fields present
  }
  return doc.save();
}

export async function reversePdfBytes(bytes: Uint8Array): Promise<Uint8Array> {
  const src = await PDFDocument.load(cloneBytes(bytes), { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const rev = src.getPageIndices().reverse();
  const copied = await out.copyPages(src, rev);
  copied.forEach((p) => out.addPage(p));
  return out.save();
}

export async function applyFindReplaceToPdfBytes(
  bytes: Uint8Array,
  find: string,
  replace: string,
  caseSensitive = false
): Promise<{ bytes: Uint8Array; count: number }> {
  if (!find.trim()) return { bytes, count: 0 };
  const jsDoc = await loadPdfDocument(bytes);
  const srcDoc = await PDFDocument.load(cloneBytes(bytes), { ignoreEncryption: true });
  const edits: TextEditOverride[] = [];
  const regex = new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), caseSensitive ? 'g' : 'gi');
  let totalCount = 0;

  for (let i = 0; i < jsDoc.numPages; i++) {
    const items = await extractPageTextItems(jsDoc, i);
    const matching = items.filter((it) => regex.test(it.text));
    if (!matching.length) continue;
    const { canvas } = await renderPageToCanvas(jsDoc, i, 1.0);
    for (const it of matching) {
      regex.lastIndex = 0;
      const matches = it.text.match(regex);
      totalCount += matches ? matches.length : 1;
      const newText = it.text.replace(regex, replace);
      const bgColor = sampleBackgroundColor(canvas, it);
      edits.push({
        id: `fr-${i}-${it.id}`,
        pageIndex: i,
        originalText: it.text,
        newText,
        xNorm: it.xNorm,
        yNorm: it.yNorm,
        wNorm: it.wNorm,
        hNorm: it.hNorm,
        fontSizePt: it.fontSizePt,
        fontFamily: it.fontFamily,
        bold: it.bold,
        italic: it.italic,
        color: '#0f172a',
        bgColor,
        align: 'left',
      });
    }
  }
  await destroyPdfDocument(jsDoc);

  if (!edits.length) return { bytes, count: 0 };

  const pages: PageState[] = Array.from({ length: srcDoc.getPageCount() }, (_, i) => {
    const sz = srcDoc.getPage(i).getSize();
    return {
      id: `p-${i}`,
      sourcePageIndex: i,
      rotation: 0,
      widthPt: sz.width,
      heightPt: sz.height,
    };
  });

  const outBytes = await exportEditedPdf({
    sourceBytes: bytes,
    pages,
    textEdits: edits,
    overlays: [],
    gapBands: [],
    applyGapCollapse: false,
    applyAutoTrim: false,
  });
  return { bytes: outBytes, count: totalCount };
}

/**
 * Executes an entire multi-step AI-generated or custom PDF workflow pipeline locally in the browser!
 */
export async function executeWorkflowPipeline(
  inputFiles: Array<{ name: string; bytes: Uint8Array; isImage?: boolean; mime?: string }>,
  steps: WorkflowStep[],
  onProgress: (logs: WorkflowStepLog[]) => void
): Promise<{ outputBytes: Uint8Array; logs: WorkflowStepLog[] }> {
  const logs: WorkflowStepLog[] = steps.map((s) => ({
    stepId: s.id,
    label: s.label,
    status: s.enabled ? 'pending' : 'skipped',
    detail: s.enabled ? 'Waiting in queue' : 'Disabled by user',
  }));
  onProgress([...logs]);

  let currentBytes =
    inputFiles.length > 1 || inputFiles[0]?.isImage
      ? await mergePdfFiles(inputFiles)
      : cloneBytes(inputFiles[0].bytes);

  const countPages = async (b: Uint8Array) => {
    const d = await PDFDocument.load(cloneBytes(b), { ignoreEncryption: true });
    return d.getPageCount();
  };

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    if (!step.enabled) continue;

    const start = performance.now();
    const beforeBytes = currentBytes.byteLength;
    const beforePages = await countPages(currentBytes);
    logs[i] = { ...logs[i], status: 'running', detail: 'Processing…', beforeBytes, beforePages };
    onProgress([...logs]);

    try {
      let detail = 'Completed';

      if (step.type === 'merge') {
        detail = `Combined ${inputFiles.length} input file${inputFiles.length === 1 ? '' : 's'} into ${beforePages} page${beforePages === 1 ? '' : 's'}.`;
      } else if (step.type === 'remove_blank_pages') {
        const analysis = await detectBlankPages(currentBytes, step.config.threshold ?? 0.992);
        const keep = analysis.filter((a) => !a.isBlank).map((a) => a.pageIndex);
        const removed = analysis.length - keep.length;
        if (removed > 0 && keep.length > 0) {
          currentBytes = await extractPagesBytes(currentBytes, keep);
          detail = `Removed ${removed} blank page${removed === 1 ? '' : 's'}.`;
        } else {
          detail = 'No blank pages detected.';
        }
      } else if (step.type === 'trim_margins') {
        const jsDoc = await loadPdfDocument(currentBytes);
        const srcDoc = await PDFDocument.load(cloneBytes(currentBytes), { ignoreEncryption: true });
        const pages: PageState[] = [];
        for (let p = 0; p < jsDoc.numPages; p++) {
          const rendered = await renderPageToCanvas(jsDoc, p, 0.9);
          const bounds = detectContentBounds(rendered.canvas, step.config.sensitivity ?? 245);
          pages.push({
            id: `tm-${p}`,
            sourcePageIndex: p,
            rotation: 0,
            widthPt: rendered.widthPt,
            heightPt: rendered.heightPt,
            autoTrimBounds: bounds,
          });
        }
        await destroyPdfDocument(jsDoc);
        currentBytes = await exportEditedPdf({
          sourceBytes: currentBytes,
          pages,
          textEdits: [],
          overlays: [],
          gapBands: [],
          applyGapCollapse: false,
          applyAutoTrim: true,
          autoTrimPaddingPt: step.config.paddingPt ?? 18,
        });
        detail = `Auto-trimmed margins across ${srcDoc.getPageCount()} pages (${step.config.paddingPt ?? 18}pt pad).`;
      } else if (step.type === 'collapse_gaps') {
        const jsDoc = await loadPdfDocument(currentBytes);
        const allGaps: VerticalGapBand[] = [];
        const pages: PageState[] = [];
        for (let p = 0; p < jsDoc.numPages; p++) {
          const rendered = await renderPageToCanvas(jsDoc, p, 1.0);
          pages.push({
            id: `cg-${p}`,
            sourcePageIndex: p,
            rotation: 0,
            widthPt: rendered.widthPt,
            heightPt: rendered.heightPt,
          });
          const gaps = detectVerticalGaps(
            rendered.canvas,
            p,
            rendered.heightPt,
            step.config.sensitivity ?? 246,
            step.config.minGapPx ?? 38
          );
          allGaps.push(...gaps);
        }
        await destroyPdfDocument(jsDoc);
        if (allGaps.length > 0) {
          currentBytes = await exportEditedPdf({
            sourceBytes: currentBytes,
            pages,
            textEdits: [],
            overlays: [],
            gapBands: allGaps,
            applyGapCollapse: true,
            gapKeepPaddingPt: step.config.keepGapPx ?? 14,
            applyAutoTrim: false,
          });
          const removedPt = allGaps.reduce((acc, g) => acc + g.heightPt, 0);
          detail = `Collapsed ${allGaps.length} blank vertical band${allGaps.length === 1 ? '' : 's'} (~${removedPt}pt saved).`;
        } else {
          detail = 'No oversized vertical gaps found.';
        }
      } else if (step.type === 'rotate') {
        const doc = await PDFDocument.load(cloneBytes(currentBytes), { ignoreEncryption: true });
        const deg = step.config.degrees ?? 90;
        doc.getPages().forEach((pg) => pg.setRotation(degrees((pg.getRotation().angle + deg) % 360)));
        currentBytes = await doc.save();
        detail = `Rotated all pages by ${deg}°.`;
      } else if (step.type === 'grayscale') {
        currentBytes = await compressPdfBytes(currentBytes, 0.86, 1.5, true);
        detail = 'Converted document to crisp grayscale.';
      } else if (step.type === 'compress') {
        currentBytes = await compressPdfBytes(
          currentBytes,
          step.config.quality ?? 0.72,
          step.config.scale ?? 1.35,
          false
        );
        detail = `Optimized images & pages (${formatBytes(beforeBytes)} → ${formatBytes(currentBytes.byteLength)}).`;
      } else if (step.type === 'watermark') {
        const srcDoc = await PDFDocument.load(cloneBytes(currentBytes), { ignoreEncryption: true });
        const pages: PageState[] = srcDoc.getPages().map((pg, idx) => ({
          id: `wm-${idx}`,
          sourcePageIndex: idx,
          rotation: 0,
          widthPt: pg.getSize().width,
          heightPt: pg.getSize().height,
        }));
        currentBytes = await exportEditedPdf({
          sourceBytes: currentBytes,
          pages,
          textEdits: [],
          overlays: [],
          gapBands: [],
          applyGapCollapse: false,
          applyAutoTrim: false,
          watermark: {
            enabled: true,
            text: step.config.text || 'CONFIDENTIAL',
            opacity: step.config.opacity ?? 0.16,
            fontSize: step.config.fontSize ?? 52,
            angle: step.config.angle ?? -42,
            color: step.config.color || '#4f46e5',
            tiled: Boolean(step.config.tiled),
          },
        });
        detail = `Stamped "${step.config.text || 'CONFIDENTIAL'}" watermark.`;
      } else if (step.type === 'page_numbers') {
        const srcDoc = await PDFDocument.load(cloneBytes(currentBytes), { ignoreEncryption: true });
        const pages: PageState[] = srcDoc.getPages().map((pg, idx) => ({
          id: `pn-${idx}`,
          sourcePageIndex: idx,
          rotation: 0,
          widthPt: pg.getSize().width,
          heightPt: pg.getSize().height,
        }));
        currentBytes = await exportEditedPdf({
          sourceBytes: currentBytes,
          pages,
          textEdits: [],
          overlays: [],
          gapBands: [],
          applyGapCollapse: false,
          applyAutoTrim: false,
          pageNumbers: {
            enabled: true,
            position: step.config.position || 'bottom-right',
            format: step.config.format || '{page} / {total}',
            startAt: step.config.startAt ?? 1,
            fontSize: step.config.fontSize ?? 9,
          },
        });
        detail = `Added page numbering (${step.config.format || '{page} / {total}'}).`;
      } else if (step.type === 'header_footer') {
        const srcDoc = await PDFDocument.load(cloneBytes(currentBytes), { ignoreEncryption: true });
        const pages: PageState[] = srcDoc.getPages().map((pg, idx) => ({
          id: `hf-${idx}`,
          sourcePageIndex: idx,
          rotation: 0,
          widthPt: pg.getSize().width,
          heightPt: pg.getSize().height,
        }));
        currentBytes = await exportEditedPdf({
          sourceBytes: currentBytes,
          pages,
          textEdits: [],
          overlays: [],
          gapBands: [],
          applyGapCollapse: false,
          applyAutoTrim: false,
          headerFooter: {
            enabled: true,
            headerLeft: step.config.headerLeft || '',
            headerRight: step.config.headerRight || '',
            footerLeft: step.config.footerLeft || '',
            footerRight: step.config.footerRight || '',
          },
        });
        detail = 'Stamped running header and footer.';
      } else if (step.type === 'find_replace') {
        const res = await applyFindReplaceToPdfBytes(
          currentBytes,
          step.config.find || '',
          step.config.replace || '',
          Boolean(step.config.caseSensitive)
        );
        currentBytes = res.bytes;
        detail = `Replaced ${res.count} occurrence${res.count === 1 ? '' : 's'} of "${step.config.find || ''}".`;
      } else if (step.type === 'flatten') {
        currentBytes = await flattenPdfBytes(currentBytes);
        detail = 'Flattened interactive fields and annotations.';
      } else if (step.type === 'strip_metadata') {
        currentBytes = await updatePdfMetadata(currentBytes, {
          title: '',
          author: '',
          subject: '',
          keywords: '',
          creator: '',
          producer: '',
        });
        detail = 'Cleared all hidden metadata properties.';
      } else if (step.type === 'set_metadata') {
        currentBytes = await updatePdfMetadata(currentBytes, {
          title: step.config.title || '',
          author: step.config.author || '',
          subject: step.config.subject || '',
          keywords: step.config.keywords || '',
        });
        detail = `Updated PDF metadata fields.`;
      } else if (step.type === 'extract_range') {
        const indices = parsePageRange(step.config.range || '1', beforePages);
        if (indices.length > 0) {
          currentBytes = await extractPagesBytes(currentBytes, indices);
          detail = `Kept ${indices.length} page${indices.length === 1 ? '' : 's'} (${step.config.range}).`;
        } else {
          detail = 'Range matched no pages; kept original stack.';
        }
      } else if (step.type === 'reverse_pages') {
        currentBytes = await reversePdfBytes(currentBytes);
        detail = 'Reversed page stack order.';
      }

      const afterPages = await countPages(currentBytes);
      logs[i] = {
        ...logs[i],
        status: 'done',
        detail,
        beforeBytes,
        afterBytes: currentBytes.byteLength,
        beforePages,
        afterPages,
        durationMs: Math.round(performance.now() - start),
      };
      onProgress([...logs]);
    } catch (err) {
      logs[i] = {
        ...logs[i],
        status: 'error',
        detail: err instanceof Error ? err.message : 'Step execution failed.',
      };
      onProgress([...logs]);
      break;
    }
  }

  return { outputBytes: currentBytes, logs };
}
