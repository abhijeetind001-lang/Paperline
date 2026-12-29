import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  ChevronRight,
  Copy,
  Download,
  FilePlus2,
  Loader2,
  RotateCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { PDFDocument, StandardFonts, degrees } from 'pdf-lib';
import {
  buildSamplePdf,
  burstPdfToZip,
  compressPdfBytes,
  createContactSheetPdf,
  csvToPdfBytes,
  destroyPdfDocument,
  detectBlankPages,
  detectContentBounds,
  detectVerticalGaps,
  downloadBlob,
  downloadBytes,
  exportEditedPdf,
  extractAllTextFromPdf,
  extractPagesBytes,
  flattenPdfBytes,
  formatBytes,
  getPdfMetadata,
  hexToRgbColor,
  imagesToPdfBytes,
  loadPdfDocument,
  mergePdfFiles,
  parsePageRange,
  pdfToImagesZip,
  renderPageToCanvas,
  reversePdfBytes,
  sanitizeWinAnsiText,
  textToPdfBytes,
  updatePdfMetadata,
} from '../lib/pdfEngine';
import { TOOLS_CATALOG } from '../lib/toolsCatalog';
import { TOOL_SEO_CONTENT } from '../lib/toolSeoContent';
import { ensureFontsLoaded, getFontCssFamily, getStandardFallback, isStandardPdfFont } from '../lib/fontCatalog';
import type { PageState, ToolId, VerticalGapBand } from '../lib/types';
import { TidyUtilities } from './TidyUtilities';
import { PdfBytesPreview } from './PdfBytesPreview';
import { FontPicker } from './FontPicker';
import { ImageToTextStudio } from './ImageToTextStudio';

interface ToolRunnerProps {
  toolId: ToolId;
  onBack: () => void;
  onNavigate?: (path: string) => void;
  onOpenInEditor: (file: { name: string; bytes: Uint8Array }) => void;
}

export function ToolRunner({ toolId, onBack, onNavigate, onOpenInEditor }: ToolRunnerProps) {
  const tool = TOOLS_CATALOG.find((t) => t.id === toolId);
  const seoInfo = TOOL_SEO_CONTENT[toolId];
  const isTidyUtil = ['batch-renamer', 'image-optimizer', 'qr-generator', 'zip-studio', 'file-inspector', 'ai-assistant'].includes(toolId);

  const [files, setFiles] = useState<File[]>([]);
  const [sampleLoaded, setSampleLoaded] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [outputResult, setOutputResult] = useState<{ name: string; bytes: Uint8Array } | null>(null);

  // Common tool options
  const [rangeInput, setRangeInput] = useState('1-2');
  const [splitMode, setSplitMode] = useState<'range' | 'burst'>('range');
  const [compressPreset, setCompressPreset] = useState<'light' | 'balanced' | 'strong' | 'grayscale'>('balanced');
  const [imgPageSize, setImgPageSize] = useState<'a4' | 'letter' | 'fit'>('a4');
  const [imgExportFmt, setImgExportFmt] = useState<'png' | 'jpeg' | 'webp'>('png');
  const [imgScale, setImgScale] = useState(2);
  const [gridSize, setGridSize] = useState<2 | 3>(2);
  const [wmText, setWmText] = useState('CONFIDENTIAL');
  const [wmOpacity, setWmOpacity] = useState(0.18);
  const [wmAngle, setWmAngle] = useState(-42);
  const [wmColor, setWmColor] = useState('#4f46e5');
  const [wmTiled, setWmTiled] = useState(false);
  const [wmFontFamily, setWmFontFamily] = useState('helvetica');
  const [wmFontSize, setWmFontSize] = useState(52);
  const [pnPos, setPnPos] = useState<'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-right'>('bottom-right');
  const [pnFmt, setPnFmt] = useState('Page {page} of {total}');
  const [pnStart, setPnStart] = useState(1);
  const [pnFontFamily, setPnFontFamily] = useState('helvetica');
  const [pnFontSize, setPnFontSize] = useState(9);
  const [hfLeft, setHfLeft] = useState('Paperline Document');
  const [hfRight, setHfRight] = useState('{date}');
  const [hfFootLeft, setHfFootLeft] = useState('');
  const [hfFootRight, setHfFootRight] = useState('Page {page} of {total}');
  const [hfFontFamily, setHfFontFamily] = useState('helvetica');
  const [hfFontSize, setHfFontSize] = useState(8.5);
  const [textFontFamily, setTextFontFamily] = useState('helvetica');
  const [csvFontFamily, setCsvFontFamily] = useState('helvetica');
  const [invHeadingFont, setInvHeadingFont] = useState('helvetica');
  const [invBodyFont, setInvBodyFont] = useState('helvetica');

  // Visual pages picker / reorder
  const [pagePreviews, setPagePreviews] = useState<Array<{ id: string; origIdx: number; thumb: string; rot: number; selected: boolean }>>([]);
  const [blankStatus, setBlankStatus] = useState<Array<{ pageIndex: number; whiteRatio: number; isBlank: boolean }>>([]);

  // Text / CSV / Invoice inputs
  const [textInput, setTextInput] = useState('# Paperline Works\n\nWrite or paste your Markdown content here.\n\n## Next Steps\nEvery line wraps cleanly and exports with your chosen font.');
  const [csvInput, setCsvInput] = useState('Item,Category,Qty,Unit Price,Total\nBrand Identity,Design,1,$2400,$2400\nPDF Templates,Engineering,2,$700,$1400\nAutomation Setup,AI,1,$800,$800');
  const [extractedOutput, setExtractedOutput] = useState('');

  // Metadata
  const [meta, setMeta] = useState({ title: '', author: '', subject: '', keywords: '', creator: '', producer: '' });

  // Compare PDFs
  const [compareA, setCompareA] = useState('');
  const [compareB, setCompareB] = useState('');
  const [diffLines, setDiffLines] = useState<Array<{ kind: 'same' | 'added' | 'removed'; text: string }>>([]);

  // Invoice Generator
  const [inv, setInv] = useState({
    from: 'Paperline Studio\nhello@paperline.local',
    to: 'Acme Design Corp\naccounts@acme.example',
    number: 'INV-2026-009',
    date: new Date().toISOString().slice(0, 10),
    taxPct: 18,
    notes: 'Payment due within 14 days. Thank you for your business.',
  });
  const [invItems, setInvItems] = useState([
    { desc: 'Editorial Layout & Typography System', qty: 1, rate: 1800 },
    { desc: 'Automated PDF Pipeline Setup', qty: 1, rate: 950 },
  ]);

  const getPrimaryBytes = async (): Promise<{ name: string; bytes: Uint8Array }> => {
    if (files.length > 0) {
      return { name: files[0].name, bytes: new Uint8Array(await files[0].arrayBuffer()) };
    }
    if (sampleLoaded) return sampleLoaded;
    throw new Error('Please upload a PDF file first (or click Try Sample PDF).');
  };

  const loadPreviewsFromBytes = async (bytes: Uint8Array) => {
    const doc = await loadPdfDocument(bytes);
    const list: typeof pagePreviews = [];
    for (let i = 0; i < doc.numPages; i++) {
      const { canvas } = await renderPageToCanvas(doc, i, 0.35);
      list.push({
        id: `pv-${i}`,
        origIdx: i,
        thumb: canvas.toDataURL('image/jpeg', 0.78),
        rot: 0,
        selected: toolId === 'remove-pages' ? false : true,
      });
    }
    await destroyPdfDocument(doc);
    setPagePreviews(list);
  };

  const handleLoadSample = async () => {
    const bytes = await buildSamplePdf();
    setSampleLoaded({ name: 'paperline_works_guide.pdf', bytes });
    setFiles([]);
    setMessage('Loaded Paperline Works sample PDF (About & Features).');
    if (['remove-pages', 'extract-pages', 'reorder-rotate'].includes(toolId)) {
      await loadPreviewsFromBytes(bytes);
    }
    if (toolId === 'metadata-editor') {
      const m = await getPdfMetadata(bytes);
      setMeta({ title: m.title, author: m.author, subject: m.subject, keywords: m.keywords, creator: m.creator, producer: m.producer });
    }
  };

  const handleFileInput = async (fileList: FileList | null) => {
    if (!fileList?.length) return;
    const arr = Array.from(fileList);
    setFiles(toolId === 'merge-pdf' || toolId === 'images-to-pdf' ? (p) => [...p, ...arr] : arr);
    setSampleLoaded(null);
    setError(null);
    setMessage(null);

    if (arr[0].type === 'application/pdf') {
      const bytes = new Uint8Array(await arr[0].arrayBuffer());
      if (['remove-pages', 'extract-pages', 'reorder-rotate'].includes(toolId)) {
        await loadPreviewsFromBytes(bytes);
      }
      if (toolId === 'metadata-editor') {
        const m = await getPdfMetadata(bytes);
        setMeta({ title: m.title, author: m.author, subject: m.subject, keywords: m.keywords, creator: m.creator, producer: m.producer });
      }
    }
  };

  const executeTool = async () => {
    setBusy(true);
    setError(null);
    setMessage(null);
    setOutputResult(null);
    const saveAndPreview = (outBytes: Uint8Array, outName: string) => {
      setOutputResult({ name: outName, bytes: outBytes });
      downloadBytes(outBytes, outName);
    };
    try {
      if (toolId === 'merge-pdf') {
        if (files.length < 2) throw new Error('Select at least 2 PDF or image files to merge.');
        const inputs = await Promise.all(
          files.map(async (f) => ({
            bytes: new Uint8Array(await f.arrayBuffer()),
            isImage: f.type.startsWith('image/'),
            mime: f.type,
          }))
        );
        const out = await mergePdfFiles(inputs);
        saveAndPreview(out, 'merged_paperline.pdf');
        setMessage(`Merged ${files.length} files (${formatBytes(out.byteLength)}).`);
      } else if (toolId === 'split-pdf') {
        const { name, bytes } = await getPrimaryBytes();
        const base = name.replace(/\.pdf$/i, '');
        if (splitMode === 'burst') {
          const zip = await burstPdfToZip(bytes, base);
          downloadBlob(zip, `${base}_pages.zip`);
          setMessage('Split every page into a ZIP archive.');
        } else {
          const src = await PDFDocument.load(bytes.slice(), { ignoreEncryption: true });
          const idx = parsePageRange(rangeInput, src.getPageCount());
          if (!idx.length) throw new Error('Range did not match any pages.');
          const out = await extractPagesBytes(bytes, idx);
          saveAndPreview(out, `${base}_split.pdf`);
          setMessage(`Exported ${idx.length} selected pages (${formatBytes(out.byteLength)}).`);
        }
      } else if (toolId === 'remove-pages') {
        const { name, bytes } = await getPrimaryBytes();
        const keep = pagePreviews.filter((p) => !p.selected).map((p) => p.origIdx);
        if (!keep.length) throw new Error('Cannot remove every single page.');
        const out = await extractPagesBytes(bytes, keep);
        saveAndPreview(out, name.replace(/\.pdf$/i, '_trimmed.pdf'));
        setMessage(`Kept ${keep.length} pages after removal.`);
      } else if (toolId === 'extract-pages') {
        const { name, bytes } = await getPrimaryBytes();
        const keep = pagePreviews.filter((p) => p.selected).map((p) => p.origIdx);
        if (!keep.length) throw new Error('Select at least 1 page to extract.');
        const out = await extractPagesBytes(bytes, keep);
        saveAndPreview(out, name.replace(/\.pdf$/i, '_extracted.pdf'));
        setMessage(`Extracted ${keep.length} pages.`);
      } else if (toolId === 'reorder-rotate') {
        const { name, bytes } = await getPrimaryBytes();
        const src = await PDFDocument.load(bytes.slice(), { ignoreEncryption: true });
        const out = await PDFDocument.create();
        for (const p of pagePreviews) {
          const [cp] = await out.copyPages(src, [p.origIdx]);
          if (p.rot) cp.setRotation(degrees((cp.getRotation().angle + p.rot) % 360));
          out.addPage(cp);
        }
        const saved = await out.save();
        saveAndPreview(saved, name.replace(/\.pdf$/i, '_organized.pdf'));
        setMessage(`Saved organized PDF (${pagePreviews.length} pages).`);
      } else if (toolId === 'compress-pdf' || toolId === 'grayscale-pdf') {
        const { name, bytes } = await getPrimaryBytes();
        const presets = {
          light: { q: 0.85, s: 1.5, gs: false },
          balanced: { q: 0.72, s: 1.35, gs: false },
          strong: { q: 0.5, s: 1.1, gs: false },
          grayscale: { q: 0.76, s: 1.4, gs: true },
        };
        const cfg = toolId === 'grayscale-pdf' ? { q: 0.84, s: 1.5, gs: true } : presets[compressPreset];
        const out = await compressPdfBytes(bytes, cfg.q, cfg.s, cfg.gs);
        const pct = Math.round(((bytes.byteLength - out.byteLength) / Math.max(1, bytes.byteLength)) * 100);
        saveAndPreview(out, name.replace(/\.pdf$/i, toolId === 'grayscale-pdf' ? '_bw.pdf' : '_compressed.pdf'));
        setMessage(`${formatBytes(bytes.byteLength)} → ${formatBytes(out.byteLength)} (${pct > 0 ? `saved ${pct}%` : 'optimized'})`);
      } else if (toolId === 'remove-blank-pages') {
        const { name, bytes } = await getPrimaryBytes();
        const analysis = await detectBlankPages(bytes, 0.992);
        setBlankStatus(analysis);
        const keep = analysis.filter((a) => !a.isBlank).map((a) => a.pageIndex);
        const removed = analysis.length - keep.length;
        if (removed > 0 && keep.length > 0) {
          const out = await extractPagesBytes(bytes, keep);
          saveAndPreview(out, name.replace(/\.pdf$/i, '_no_blanks.pdf'));
          setMessage(`Removed ${removed} blank page${removed === 1 ? '' : 's'} and downloaded clean PDF.`);
        } else {
          setMessage('No blank pages detected in this document.');
        }
      } else if (toolId === 'crop-whitespace') {
        const { name, bytes } = await getPrimaryBytes();
        const jsDoc = await loadPdfDocument(bytes);
        const pages: PageState[] = [];
        const gaps: VerticalGapBand[] = [];
        for (let i = 0; i < jsDoc.numPages; i++) {
          const r = await renderPageToCanvas(jsDoc, i, 1.0);
          pages.push({
            id: `cw-${i}`,
            sourcePageIndex: i,
            rotation: 0,
            widthPt: r.widthPt,
            heightPt: r.heightPt,
            autoTrimBounds: detectContentBounds(r.canvas, 245),
          });
          gaps.push(...detectVerticalGaps(r.canvas, i, r.heightPt, 246, 36));
        }
        await destroyPdfDocument(jsDoc);
        const out = await exportEditedPdf({
          sourceBytes: bytes,
          pages,
          textEdits: [],
          overlays: [],
          gapBands: gaps,
          applyGapCollapse: gaps.length > 0,
          gapKeepPaddingPt: 14,
          applyAutoTrim: true,
          autoTrimPaddingPt: 18,
        });
        saveAndPreview(out, name.replace(/\.pdf$/i, '_tight.pdf'));
        setMessage(`Collapsed ${gaps.length} empty vertical bands and auto-trimmed outer margins.`);
      } else if (toolId === 'images-to-pdf') {
        if (!files.length) throw new Error('Select at least one image.');
        const out = await imagesToPdfBytes(files, imgPageSize, 20);
        saveAndPreview(out, 'images_bundle.pdf');
        setMessage(`Created PDF from ${files.length} image${files.length === 1 ? '' : 's'}.`);
      } else if (toolId === 'text-to-pdf') {
        const out = await textToPdfBytes(textInput, 'Markdown Export', textFontFamily);
        saveAndPreview(out, 'document_from_text.pdf');
        setMessage('Exported paginated PDF document.');
      } else if (toolId === 'csv-to-pdf') {
        let rows: string[][] = [];
        const trimmed = csvInput.trim();
        if (trimmed.startsWith('[')) {
          const arr = JSON.parse(trimmed) as Array<Record<string, unknown>>;
          const headers = Object.keys(arr[0] || {});
          rows = [headers, ...arr.map((o) => headers.map((h) => String(o[h] ?? '')))];
        } else {
          rows = trimmed.split(/\r?\n/).map((line) => line.split(',').map((c) => c.trim()));
        }
        const out = await csvToPdfBytes(rows, 'Data Table Report', csvFontFamily);
        saveAndPreview(out, 'data_report.pdf');
        setMessage(`Exported styled PDF table (${rows.length - 1} rows).`);
      } else if (toolId === 'invoice-generator') {
        const out = await buildInvoicePdf(inv, invItems, invHeadingFont, invBodyFont);
        saveAndPreview(out, `${inv.number.toLowerCase()}.pdf`);
        setMessage(`Generated invoice ${inv.number}.pdf.`);
      } else if (toolId === 'pdf-to-images') {
        const { name, bytes } = await getPrimaryBytes();
        const zip = await pdfToImagesZip(bytes, imgExportFmt, imgScale, name.replace(/\.pdf$/i, ''));
        downloadBlob(zip, `${name.replace(/\.pdf$/i, '')}_images.zip`);
        setMessage(`Exported pages as ${imgExportFmt.toUpperCase()} archive.`);
      } else if (toolId === 'pdf-to-text' || toolId === 'pdf-to-html') {
        const { bytes } = await getPrimaryBytes();
        const pages = await extractAllTextFromPdf(bytes);
        if (toolId === 'pdf-to-html') {
          const html = `<!doctype html><html><head><meta charset="utf-8"><title>Export</title></head><body>\n${pages
            .map((p) => `<section data-page="${p.page}">\n${p.text.split('\n').map((l) => `  <p>${l.replace(/</g, '&lt;')}</p>`).join('\n')}\n</section>`)
            .join('\n')}\n</body></html>`;
          setExtractedOutput(html);
        } else {
          setExtractedOutput(pages.map((p) => `--- Page ${p.page} ---\n${p.text}`).join('\n\n'));
        }
        setMessage(`Extracted text from ${pages.length} page${pages.length === 1 ? '' : 's'}.`);
      } else if (toolId === 'contact-sheet') {
        const { name, bytes } = await getPrimaryBytes();
        const out = await createContactSheetPdf(bytes, gridSize);
        saveAndPreview(out, name.replace(/\.pdf$/i, `_sheet_${gridSize}x${gridSize}.pdf`));
        setMessage(`Created ${gridSize}×${gridSize} printable contact sheet PDF.`);
      } else if (toolId === 'watermark-pdf' || toolId === 'page-numbers' || toolId === 'header-footer') {
        const { name, bytes } = await getPrimaryBytes();
        const src = await PDFDocument.load(bytes.slice(), { ignoreEncryption: true });
        const pages: PageState[] = src.getPages().map((pg, idx) => ({
          id: `mk-${idx}`,
          sourcePageIndex: idx,
          rotation: 0,
          widthPt: pg.getSize().width,
          heightPt: pg.getSize().height,
        }));
        const out = await exportEditedPdf({
          sourceBytes: bytes,
          pages,
          textEdits: [],
          overlays: [],
          gapBands: [],
          applyGapCollapse: false,
          applyAutoTrim: false,
          watermark:
            toolId === 'watermark-pdf'
              ? { enabled: true, text: wmText, opacity: wmOpacity, fontSize: wmFontSize, angle: wmAngle, color: wmColor, tiled: wmTiled, fontFamily: wmFontFamily }
              : undefined,
          pageNumbers:
            toolId === 'page-numbers'
              ? { enabled: true, position: pnPos, format: pnFmt, startAt: pnStart, fontSize: pnFontSize, fontFamily: pnFontFamily }
              : undefined,
          headerFooter:
            toolId === 'header-footer'
              ? { enabled: true, headerLeft: hfLeft, headerRight: hfRight, footerLeft: hfFootLeft, footerRight: hfFootRight, fontFamily: hfFontFamily, fontSize: hfFontSize }
              : undefined,
        });
        saveAndPreview(out, name.replace(/\.pdf$/i, `_${toolId.replace('-pdf', '')}.pdf`));
        setMessage('Exported updated PDF.');
      } else if (toolId === 'metadata-editor') {
        const { name, bytes } = await getPrimaryBytes();
        const out = await updatePdfMetadata(bytes, meta);
        saveAndPreview(out, name.replace(/\.pdf$/i, '_metadata.pdf'));
        setMessage('Updated PDF metadata tags.');
      } else if (toolId === 'flatten-pdf' || toolId === 'repair-pdf') {
        const { name, bytes } = await getPrimaryBytes();
        const out = await flattenPdfBytes(bytes);
        saveAndPreview(out, name.replace(/\.pdf$/i, toolId === 'repair-pdf' ? '_repaired.pdf' : '_flattened.pdf'));
        setMessage(toolId === 'repair-pdf' ? 'Rebuilt and normalized PDF structure.' : 'Flattened all form fields & annotations.');
      } else if (toolId === 'compare-pdfs') {
        const linesA = compareA.split(/\r?\n/);
        const linesB = compareB.split(/\r?\n/);
        const setA = new Set(linesA);
        const setB = new Set(linesB);
        const out: typeof diffLines = [];
        const max = Math.max(linesA.length, linesB.length);
        for (let i = 0; i < max; i++) {
          const a = linesA[i];
          const b = linesB[i];
          if (a === b && a !== undefined) out.push({ kind: 'same', text: a });
          else {
            if (a !== undefined && !setB.has(a)) out.push({ kind: 'removed', text: a });
            if (b !== undefined && !setA.has(b)) out.push({ kind: 'added', text: b });
          }
        }
        setDiffLines(out);
        setMessage('Compared document versions line by line.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRouteClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      if (onNavigate) onNavigate(path);
      else onBack();
    }
  };

  return (
    <div className="max-w-[1060px] mx-auto px-5 md:px-8 py-10 space-y-6">
      {/* Semantic Crawlable Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs font-medium text-[#566175] dark:text-[#94A3B8] flex-wrap">
        <a href="/" onClick={(e) => handleRouteClick(e, '/')} className="hover:text-[#4f46e5] dark:hover:text-[#a5b4fc] transition-colors">
          Home
        </a>
        <ChevronRight className="w-3 h-3 opacity-50" />
        <a href="/tools" onClick={(e) => handleRouteClick(e, '/tools')} className="inline-flex items-center gap-1 hover:text-[#4f46e5] dark:hover:text-[#a5b4fc] transition-colors">
          <ArrowLeft className="w-3 h-3" />
          All Tools
        </a>
        <ChevronRight className="w-3 h-3 opacity-50" />
        <span className="text-[#0f172a] dark:text-[#eef2ff] font-semibold" aria-current="page">
          {tool?.name || seoInfo?.headline || toolId}
        </span>
      </nav>

      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0f172a] dark:text-[#EEF2FF]">{tool?.name}</h1>
          <p className="text-sm sm:text-base text-[#566175] dark:text-[#94A3B8] mt-1">{tool?.shortDesc}</p>
          {seoInfo && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-[11px] font-semibold text-[#4f46e5] dark:text-[#a5b4fc]">
              {seoInfo.highlights.map((h) => (
                <span key={h} className="inline-flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#4f46e5] dark:bg-[#818cf8]" />
                  {h}
                </span>
              ))}
            </div>
          )}
        </div>
        {!isTidyUtil && !['text-to-pdf', 'csv-to-pdf', 'invoice-generator', 'images-to-pdf', 'compare-pdfs', 'image-to-text'].includes(toolId) && (
          <button
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold border border-[#cbd5e1] dark:border-indigo-400/30 bg-white dark:bg-[#171a42] hover:border-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#818cf8]/15 transition-all"
          >
            <FilePlus2 className="w-3.5 h-3.5 text-[#4f46e5] dark:text-[#818cf8]" />
            Try Sample PDF
          </button>
        )}
      </div>

      <div className="bg-white dark:bg-[#171a42] border border-[#e2e8f0] dark:border-indigo-400/20 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xs">
        {isTidyUtil ? (
          <TidyUtilities toolId={toolId} />
        ) : toolId === 'image-to-text' ? (
          <ImageToTextStudio />
        ) : (
          <>
            {/* File Dropzone for PDF / Image tools */}
            {!['text-to-pdf', 'csv-to-pdf', 'invoice-generator', 'compare-pdfs'].includes(toolId) && (
              <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-[#cbd5e1] dark:border-indigo-400/30 bg-[#f4f6fb]/70 dark:bg-[#101230]/50 p-10 text-center hover:border-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#818cf8]/10 transition-all">
                <div className="w-12 h-12 rounded-2xl bg-[#EEF2FF] dark:bg-indigo-500/20 text-[#4f46e5] dark:text-[#818cf8] flex items-center justify-center mx-auto mb-3">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="text-sm font-semibold text-[#0f172a] dark:text-[#EEF2FF]">
                  {sampleLoaded
                    ? `Loaded: ${sampleLoaded.name}`
                    : files.length
                      ? `${files.length} file${files.length === 1 ? '' : 's'} selected`
                      : toolId === 'images-to-pdf'
                        ? 'Select JPG, PNG, or WebP images'
                        : toolId === 'merge-pdf'
                          ? 'Add PDFs or images to merge'
                          : 'Choose a PDF file'}
                </div>
                <div className="text-xs text-[#566175] dark:text-[#94A3B8] mt-1">
                  Processed locally · Zero uploads · Free forever
                </div>
                <input
                  type="file"
                  multiple={toolId === 'merge-pdf' || toolId === 'images-to-pdf'}
                  accept={toolId === 'images-to-pdf' ? 'image/*' : toolId === 'merge-pdf' ? 'application/pdf,image/png,image/jpeg' : 'application/pdf'}
                  className="hidden"
                  onChange={(e) => handleFileInput(e.target.files)}
                />
              </label>
            )}

            {/* Reorderable Merge file list */}
            {(toolId === 'merge-pdf' || toolId === 'images-to-pdf') && files.length > 0 && (
              <div className="space-y-1.5">
                {files.map((f, i) => (
                  <div key={i} className="flex items-center justify-between px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/20 text-xs">
                    <span className="font-medium truncate">{i + 1}. {f.name}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-mono text-[#566175]">{formatBytes(f.size)}</span>
                      <button onClick={() => setFiles((p) => { const n = [...p]; if (i > 0) [n[i - 1], n[i]] = [n[i], n[i - 1]]; return n; })}><ArrowUp className="w-3.5 h-3.5" /></button>
                      <button onClick={() => setFiles((p) => { const n = [...p]; if (i < n.length - 1) [n[i + 1], n[i]] = [n[i], n[i + 1]]; return n; })}><ArrowDown className="w-3.5 h-3.5" /></button>
                      <button onClick={() => setFiles((p) => p.filter((_, idx) => idx !== i))}><Trash2 className="w-3.5 h-3.5 text-red-600" /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Split options */}
            {toolId === 'split-pdf' && (
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div className="flex items-center gap-1 p-1 bg-[#eef2ff] dark:bg-[#1d2152] rounded-lg">
                  <button onClick={() => setSplitMode('range')} className={`px-3 py-1.5 rounded-md font-medium ${splitMode === 'range' ? 'bg-white dark:bg-[#0f172a] shadow-sm' : ''}`}>Extract Range</button>
                  <button onClick={() => setSplitMode('burst')} className={`px-3 py-1.5 rounded-md font-medium ${splitMode === 'burst' ? 'bg-white dark:bg-[#0f172a] shadow-sm' : ''}`}>Burst Every Page (ZIP)</button>
                </div>
                {splitMode === 'range' && (
                  <input value={rangeInput} onChange={(e) => setRangeInput(e.target.value)} placeholder="e.g. 1-3, 5" className="px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent font-mono" />
                )}
              </div>
            )}

            {/* Visual Page Picker for Remove / Extract / Reorder */}
            {['remove-pages', 'extract-pages', 'reorder-rotate'].includes(toolId) && pagePreviews.length > 0 && (
              <div className="space-y-3">
                <div className="text-xs text-[#566175] dark:text-[#94A3B8]">
                  {toolId === 'remove-pages'
                    ? 'Click pages to mark them for removal:'
                    : toolId === 'extract-pages'
                      ? 'Click pages to include in the extracted PDF:'
                      : 'Reorder or rotate each page before exporting:'}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                  {pagePreviews.map((p, idx) => (
                    <div
                      key={p.id}
                      onClick={() => {
                        if (toolId !== 'reorder-rotate') {
                          setPagePreviews((prev) => prev.map((x) => (x.id === p.id ? { ...x, selected: !x.selected } : x)));
                        }
                      }}
                      className={`p-2 rounded-lg border cursor-pointer transition-colors ${
                        toolId === 'remove-pages' && p.selected
                          ? 'border-red-500 bg-red-50 dark:bg-red-950/30'
                          : toolId === 'extract-pages' && p.selected
                            ? 'border-[#4f46e5] bg-[#4f46e5]/5'
                            : 'border-[#e2e8f0] dark:border-indigo-400/20'
                      }`}
                    >
                      <div className="aspect-[3/4] bg-white rounded overflow-hidden flex items-center justify-center border border-black/5">
                        <img src={p.thumb} alt={`Page ${idx + 1}`} className="w-full h-full object-contain" style={{ transform: `rotate(${p.rot}deg)` }} />
                      </div>
                      <div className="flex items-center justify-between mt-1.5 text-[11px] font-mono">
                        <span>P{p.origIdx + 1}</span>
                        {toolId === 'reorder-rotate' ? (
                          <div className="flex items-center gap-1">
                            <button onClick={(e) => { e.stopPropagation(); setPagePreviews((prev) => { const n = [...prev]; if (idx > 0) [n[idx - 1], n[idx]] = [n[idx], n[idx - 1]]; return n; }); }}><ArrowUp className="w-3 h-3" /></button>
                            <button onClick={(e) => { e.stopPropagation(); setPagePreviews((prev) => prev.map((x) => (x.id === p.id ? { ...x, rot: (x.rot + 90) % 360 } : x))); }}><RotateCw className="w-3 h-3" /></button>
                          </div>
                        ) : (
                          <span>{p.selected ? (toolId === 'remove-pages' ? 'Remove' : 'Keep') : '—'}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Compress presets */}
            {toolId === 'compress-pdf' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {[
                  { id: 'light' as const, label: 'Light', desc: 'Sharpest visuals' },
                  { id: 'balanced' as const, label: 'Balanced', desc: 'Best size/quality' },
                  { id: 'strong' as const, label: 'Strong', desc: 'Smallest email size' },
                  { id: 'grayscale' as const, label: 'Grayscale', desc: 'Black & white saver' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setCompressPreset(opt.id)}
                    className={`p-3 rounded-lg border text-left ${compressPreset === opt.id ? 'border-[#4f46e5] bg-[#4f46e5]/5' : 'border-[#e2e8f0] dark:border-indigo-400/20'}`}
                  >
                    <div className="font-semibold">{opt.label}</div>
                    <div className="text-[11px] text-[#566175] dark:text-[#94A3B8]">{opt.desc}</div>
                  </button>
                ))}
              </div>
            )}

            {toolId === 'images-to-pdf' && (
              <div className="flex items-center gap-2 text-xs">
                <span>Page size:</span>
                {(['a4', 'letter', 'fit'] as const).map((sz) => (
                  <button key={sz} onClick={() => setImgPageSize(sz)} className={`px-3 py-1.5 rounded-lg border uppercase font-medium ${imgPageSize === sz ? 'border-[#4f46e5] bg-[#4f46e5] text-white' : 'border-[#e2e8f0] dark:border-indigo-400/20'}`}>{sz}</button>
                ))}
              </div>
            )}

            {toolId === 'pdf-to-text' && (
              <div className="p-3 rounded-xl bg-[#eef2ff] dark:bg-indigo-500/15 border border-[#c7d2fe] dark:border-indigo-400/25 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#1e1b4b] dark:text-[#e0e7ff]">
                  Need scanned images, giant fonts, columns, or exact blank gaps preserved?
                </span>
                <a
                  href="/tools/image-to-text"
                  onClick={(e) => handleRouteClick(e, '/tools/image-to-text')}
                  className="font-semibold text-[#4f46e5] dark:text-[#a5b4fc] hover:underline"
                >
                  Open PDF / Image Layout OCR →
                </a>
              </div>
            )}

            {toolId === 'pdf-to-images' && (
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <select value={imgExportFmt} onChange={(e) => setImgExportFmt(e.target.value as typeof imgExportFmt)} className="px-3 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-white dark:bg-[#171a42]">
                  <option value="png">PNG (Sharp)</option>
                  <option value="jpeg">JPEG (Compact)</option>
                  <option value="webp">WebP</option>
                </select>
                <select value={imgScale} onChange={(e) => setImgScale(Number(e.target.value))} className="px-3 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-white dark:bg-[#171a42]">
                  <option value={1}>1× Standard</option>
                  <option value={2}>2× High-Res</option>
                  <option value={3}>3× Print Quality</option>
                </select>
              </div>
            )}

            {toolId === 'contact-sheet' && (
              <div className="flex items-center gap-2 text-xs">
                <span>Layout:</span>
                <button onClick={() => setGridSize(2)} className={`px-3 py-1.5 rounded-lg border ${gridSize === 2 ? 'border-[#4f46e5] bg-[#4f46e5] text-white' : 'border-[#e2e8f0] dark:border-indigo-400/20'}`}>2×2 (4 per sheet)</button>
                <button onClick={() => setGridSize(3)} className={`px-3 py-1.5 rounded-lg border ${gridSize === 3 ? 'border-[#4f46e5] bg-[#4f46e5] text-white' : 'border-[#e2e8f0] dark:border-indigo-400/20'}`}>3×3 (9 per sheet)</button>
              </div>
            )}

            {toolId === 'text-to-pdf' && (
              <div className="space-y-3">
                <div className="max-w-xs">
                  <FontPicker
                    label="Document Font (65+ Real Fonts)"
                    value={textFontFamily}
                    onChange={setTextFontFamily}
                  />
                </div>
                <textarea
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  rows={10}
                  style={{ fontFamily: getFontCssFamily(textFontFamily) }}
                  className="w-full px-4 py-3 text-sm rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent focus:outline-none focus:border-[#4f46e5]"
                />
              </div>
            )}

            {toolId === 'csv-to-pdf' && (
              <div className="space-y-3">
                <div className="max-w-xs">
                  <FontPicker
                    label="Table Font (65+ Real Fonts)"
                    value={csvFontFamily}
                    onChange={setCsvFontFamily}
                  />
                </div>
                <textarea value={csvInput} onChange={(e) => setCsvInput(e.target.value)} rows={8} className="w-full px-4 py-3 text-xs font-mono rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent focus:outline-none focus:border-[#4f46e5]" />
              </div>
            )}

            {toolId === 'invoice-generator' && (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FontPicker
                    label="Invoice Heading Font"
                    value={invHeadingFont}
                    onChange={setInvHeadingFont}
                  />
                  <FontPicker
                    label="Invoice Body Font"
                    value={invBodyFont}
                    onChange={setInvBodyFont}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1"><span>From</span><textarea rows={2} value={inv.from} onChange={(e) => setInv((v) => ({ ...v, from: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent" /></label>
                  <label className="space-y-1"><span>Bill To</span><textarea rows={2} value={inv.to} onChange={(e) => setInv((v) => ({ ...v, to: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent" /></label>
                  <label className="space-y-1"><span>Invoice #</span><input value={inv.number} onChange={(e) => setInv((v) => ({ ...v, number: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent font-mono" /></label>
                  <label className="space-y-1"><span>Tax %</span><input type="number" value={inv.taxPct} onChange={(e) => setInv((v) => ({ ...v, taxPct: Number(e.target.value) }))} className="w-full px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent font-mono" /></label>
                </div>
                <div className="space-y-2">
                  {invItems.map((it, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2">
                      <input value={it.desc} onChange={(e) => setInvItems((p) => p.map((x, i) => (i === idx ? { ...x, desc: e.target.value } : x)))} className="col-span-6 px-2.5 py-1.5 rounded border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent" />
                      <input type="number" value={it.qty} onChange={(e) => setInvItems((p) => p.map((x, i) => (i === idx ? { ...x, qty: Number(e.target.value) } : x)))} className="col-span-2 px-2.5 py-1.5 rounded border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent font-mono" />
                      <input type="number" value={it.rate} onChange={(e) => setInvItems((p) => p.map((x, i) => (i === idx ? { ...x, rate: Number(e.target.value) } : x)))} className="col-span-3 px-2.5 py-1.5 rounded border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent font-mono" />
                      <button onClick={() => setInvItems((p) => p.filter((_, i) => i !== idx))} className="col-span-1 text-red-600"><Trash2 className="w-3.5 h-3.5 mx-auto" /></button>
                    </div>
                  ))}
                  <button onClick={() => setInvItems((p) => [...p, { desc: 'New Item', qty: 1, rate: 250 }])} className="text-[#4f46e5] dark:text-[#818cf8] font-semibold hover:underline">+ Add line item</button>
                </div>
              </div>
            )}

            {toolId === 'watermark-pdf' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs items-end">
                  <input value={wmText} onChange={(e) => setWmText(e.target.value)} placeholder="Watermark text" className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent" />
                  <div className="sm:col-span-2">
                    <FontPicker label="Watermark Font (65+ Fonts)" value={wmFontFamily} onChange={setWmFontFamily} />
                  </div>
                  <label className="space-y-1"><span>Size ({wmFontSize}pt)</span><input type="range" min={18} max={96} value={wmFontSize} onChange={(e) => setWmFontSize(Number(e.target.value))} className="w-full accent-[#4f46e5]" /></label>
                  <label className="space-y-1"><span>Opacity ({Math.round(wmOpacity * 100)}%)</span><input type="range" min={0.05} max={0.6} step={0.02} value={wmOpacity} onChange={(e) => setWmOpacity(Number(e.target.value))} className="w-full accent-[#4f46e5]" /></label>
                  <label className="space-y-1"><span>Angle ({wmAngle}°)</span><input type="range" min={-90} max={90} value={wmAngle} onChange={(e) => setWmAngle(Number(e.target.value))} className="w-full accent-[#4f46e5]" /></label>
                  <label className="flex items-center gap-2 pb-1"><input type="color" value={wmColor} onChange={(e) => setWmColor(e.target.value)} className="w-7 h-7" /><input type="checkbox" checked={wmTiled} onChange={(e) => setWmTiled(e.target.checked)} className="accent-[#4f46e5]" /> Tiled</label>
                </div>
                <div className="mx-auto w-full max-w-[260px] aspect-[3/4] rounded-xl border border-[#e2e8f0] dark:border-indigo-400/25 bg-white shadow-sm relative overflow-hidden p-5 flex flex-col gap-2">
                  <div className="h-2.5 w-2/3 rounded bg-slate-200" />
                  <div className="h-1.5 w-full rounded bg-slate-100" />
                  <div className="h-1.5 w-11/12 rounded bg-slate-100" />
                  <div className="h-1.5 w-4/5 rounded bg-slate-100 mb-2" />
                  <div className="h-1.5 w-full rounded bg-slate-100" />
                  <div className="h-1.5 w-5/6 rounded bg-slate-100" />
                  {wmText.trim() && (wmTiled ? (
                    <div className="absolute inset-0 grid grid-cols-3 grid-rows-4 pointer-events-none">
                      {Array.from({ length: 12 }).map((_, i) => (
                        <div key={i} className="flex items-center justify-center">
                          <span className="font-bold whitespace-nowrap" style={{ color: wmColor, opacity: wmOpacity, fontSize: `${Math.max(8, wmFontSize * 0.2)}px`, fontFamily: getFontCssFamily(wmFontFamily), transform: `rotate(${wmAngle}deg)` }}>{wmText}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <span className="font-bold whitespace-nowrap" style={{ color: wmColor, opacity: wmOpacity, fontSize: `${Math.max(12, wmFontSize * 0.38)}px`, fontFamily: getFontCssFamily(wmFontFamily), transform: `rotate(${wmAngle}deg)` }}>{wmText}</span>
                    </div>
                  ))}
                  <span className="absolute bottom-2 inset-x-0 text-center text-[9px] font-mono text-slate-400">Live watermark layout preview</span>
                </div>
              </div>
            )}

            {toolId === 'page-numbers' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs items-end">
                  <select value={pnPos} onChange={(e) => setPnPos(e.target.value as typeof pnPos)} className="px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-white dark:bg-[#171a42]">
                    <option value="bottom-right">Bottom Right</option>
                    <option value="bottom-center">Bottom Center</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="top-right">Top Right</option>
                  </select>
                  <input value={pnFmt} onChange={(e) => setPnFmt(e.target.value)} className="px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent font-mono" />
                  <input type="number" value={pnStart} onChange={(e) => setPnStart(Number(e.target.value))} className="px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent font-mono" />
                  <FontPicker label="Numbering Font" value={pnFontFamily} onChange={setPnFontFamily} />
                </div>
                <label className="block max-w-xs text-xs">
                  Size ({pnFontSize}pt)
                  <input type="range" min={7} max={20} value={pnFontSize} onChange={(e) => setPnFontSize(Number(e.target.value))} className="w-full accent-[#4f46e5]" />
                </label>
                <div className="mx-auto w-full max-w-[260px] h-28 rounded-xl border border-[#e2e8f0] dark:border-indigo-400/25 bg-white shadow-sm relative p-4 flex flex-col justify-center gap-1.5">
                  <div className="h-1.5 w-3/4 rounded bg-slate-100" />
                  <div className="h-1.5 w-full rounded bg-slate-100" />
                  <span
                    className={`absolute text-slate-600 ${
                      pnPos === 'bottom-center'
                        ? 'bottom-2 inset-x-0 text-center'
                        : pnPos === 'bottom-left'
                          ? 'bottom-2 left-3.5'
                          : pnPos === 'top-right'
                            ? 'top-2 right-3.5'
                            : 'bottom-2 right-3.5'
                    }`}
                    style={{ fontFamily: getFontCssFamily(pnFontFamily), fontSize: `${Math.max(8, pnFontSize)}px` }}
                  >
                    {pnFmt.replace(/\{page\}/g, String(pnStart)).replace(/\{total\}/g, String(pnStart + 2))}
                  </span>
                </div>
              </div>
            )}

            {toolId === 'header-footer' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <input value={hfLeft} onChange={(e) => setHfLeft(e.target.value)} placeholder="Header Left" className="px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent" />
                  <input value={hfRight} onChange={(e) => setHfRight(e.target.value)} placeholder="Header Right" className="px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent" />
                  <input value={hfFootLeft} onChange={(e) => setHfFootLeft(e.target.value)} placeholder="Footer Left" className="px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent" />
                  <input value={hfFootRight} onChange={(e) => setHfFootRight(e.target.value)} placeholder="Footer Right" className="px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent" />
                  <FontPicker label="Header & Footer Font" value={hfFontFamily} onChange={setHfFontFamily} />
                  <label className="space-y-1">
                    <span>Size ({hfFontSize}pt)</span>
                    <input type="range" min={7} max={18} step={0.5} value={hfFontSize} onChange={(e) => setHfFontSize(Number(e.target.value))} className="w-full accent-[#4f46e5]" />
                  </label>
                </div>
                <div
                  className="mx-auto w-full max-w-[300px] h-28 rounded-xl border border-[#e2e8f0] dark:border-indigo-400/25 bg-white shadow-sm relative p-4 flex flex-col justify-center gap-1.5 text-slate-500"
                  style={{ fontFamily: getFontCssFamily(hfFontFamily), fontSize: `${Math.max(8, hfFontSize)}px` }}
                >
                  <span className="absolute top-2 left-3.5">{hfLeft.replace(/\{page\}/g, '1').replace(/\{total\}/g, '3').replace(/\{date\}/g, new Date().toLocaleDateString())}</span>
                  <span className="absolute top-2 right-3.5">{hfRight.replace(/\{page\}/g, '1').replace(/\{total\}/g, '3').replace(/\{date\}/g, new Date().toLocaleDateString())}</span>
                  <div className="h-1.5 w-3/4 rounded bg-slate-100" />
                  <div className="h-1.5 w-full rounded bg-slate-100" />
                  <span className="absolute bottom-2 left-3.5">{hfFootLeft.replace(/\{page\}/g, '1').replace(/\{total\}/g, '3').replace(/\{date\}/g, new Date().toLocaleDateString())}</span>
                  <span className="absolute bottom-2 right-3.5">{hfFootRight.replace(/\{page\}/g, '1').replace(/\{total\}/g, '3').replace(/\{date\}/g, new Date().toLocaleDateString())}</span>
                </div>
              </div>
            )}

            {toolId === 'metadata-editor' && (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input value={meta.title} onChange={(e) => setMeta((m) => ({ ...m, title: e.target.value }))} placeholder="Title" className="px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent" />
                  <input value={meta.author} onChange={(e) => setMeta((m) => ({ ...m, author: e.target.value }))} placeholder="Author" className="px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent" />
                  <input value={meta.subject} onChange={(e) => setMeta((m) => ({ ...m, subject: e.target.value }))} placeholder="Subject" className="px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent" />
                  <input value={meta.keywords} onChange={(e) => setMeta((m) => ({ ...m, keywords: e.target.value }))} placeholder="Keywords (comma separated)" className="px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent" />
                </div>
                <button
                  onClick={() => setMeta({ title: '', author: '', subject: '', keywords: '', creator: '', producer: '' })}
                  className="text-xs font-semibold text-[#4f46e5] dark:text-[#818cf8] hover:underline"
                >
                  Clear all tags for privacy
                </button>
              </div>
            )}

            {toolId === 'compare-pdfs' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 rounded border border-[#e2e8f0] dark:border-indigo-400/25 font-medium">
                      <Upload className="w-3.5 h-3.5" />
                      Load Version A PDF
                      <input type="file" accept="application/pdf" className="hidden" onChange={async (e) => {
                        const f = e.target.files?.[0]; if (!f) return;
                        const p = await extractAllTextFromPdf(new Uint8Array(await f.arrayBuffer()));
                        setCompareA(p.map((x) => x.text).join('\n'));
                      }} />
                    </label>
                    <textarea value={compareA} onChange={(e) => setCompareA(e.target.value)} rows={7} placeholder="Original version text" className="w-full p-3 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent font-mono" />
                  </div>
                  <div className="space-y-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 rounded border border-[#e2e8f0] dark:border-indigo-400/25 font-medium">
                      <Upload className="w-3.5 h-3.5" />
                      Load Version B PDF
                      <input type="file" accept="application/pdf" className="hidden" onChange={async (e) => {
                        const f = e.target.files?.[0]; if (!f) return;
                        const p = await extractAllTextFromPdf(new Uint8Array(await f.arrayBuffer()));
                        setCompareB(p.map((x) => x.text).join('\n'));
                      }} />
                    </label>
                    <textarea value={compareB} onChange={(e) => setCompareB(e.target.value)} rows={7} placeholder="Updated version text" className="w-full p-3 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent font-mono" />
                  </div>
                </div>
                {diffLines.length > 0 && (
                  <div className="rounded-lg border border-[#e2e8f0] dark:border-indigo-400/20 overflow-hidden text-xs font-mono">
                    {diffLines.map((d, i) => (
                      <div key={i} className={`px-3 py-1 ${d.kind === 'added' ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200' : d.kind === 'removed' ? 'bg-red-500/15 text-red-800 dark:text-red-200 line-through' : 'text-[#566175]'}`}>
                        {d.kind === 'added' ? '+ ' : d.kind === 'removed' ? '− ' : '  '}{d.text || ' '}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Action buttons */}
            <div className="flex items-center gap-3 flex-wrap pt-2">
              <button
                onClick={executeTool}
                disabled={busy}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg cop-btn-primary text-sm font-semibold  disabled:opacity-50 transition-colors"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                {busy ? 'Processing…' : toolId === 'compare-pdfs' ? 'Compare Versions' : toolId === 'pdf-to-text' || toolId === 'pdf-to-html' ? 'Extract Content' : `Run ${tool?.name}`}
              </button>

              {(files[0]?.type === 'application/pdf' || sampleLoaded) && (
                <button
                  onClick={async () => {
                    const f = await getPrimaryBytes();
                    onOpenInEditor(f);
                  }}
                  className="px-4 py-2.5 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5"
                >
                  Open in PDF Editor
                </button>
              )}
            </div>

            {error && <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-200">{error}</div>}
            {message && <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-xs text-emerald-800 dark:text-emerald-200 font-medium">{message}</div>}

            {blankStatus.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {blankStatus.map((b) => (
                  <div key={b.pageIndex} className={`p-2.5 rounded-lg border ${b.isBlank ? 'border-amber-500 bg-amber-500/10' : 'border-[#e2e8f0] dark:border-indigo-400/20'}`}>
                    <div className="font-mono font-semibold">Page {b.pageIndex + 1}</div>
                    <div className="text-[11px]">{b.isBlank ? 'Blank (Removed)' : `${(b.whiteRatio * 100).toFixed(1)}% white`}</div>
                  </div>
                ))}
              </div>
            )}

            {extractedOutput && (
              <div className="space-y-2">
                <div className="flex justify-end gap-2">
                  <button onClick={() => navigator.clipboard.writeText(extractedOutput)} className="inline-flex items-center gap-1 text-xs font-semibold text-[#4f46e5] dark:text-[#818cf8]"><Copy className="w-3.5 h-3.5" />Copy</button>
                  <button onClick={() => downloadBlob(new Blob([extractedOutput], { type: 'text/plain' }), toolId === 'pdf-to-html' ? 'document.html' : 'document.txt')} className="inline-flex items-center gap-1 text-xs font-semibold"><Download className="w-3.5 h-3.5" />Download</button>
                </div>
                <pre className="p-4 rounded-xl border border-[#e2e8f0] dark:border-indigo-400/20 bg-[#f4f6fb] dark:bg-[#101230] text-xs font-mono whitespace-pre-wrap max-h-96 overflow-y-auto">{extractedOutput}</pre>
              </div>
            )}

            {outputResult && (
              <div className="pt-4 border-t border-[#e2e8f0] dark:border-indigo-400/20 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-mono text-[#566175] dark:text-[#a5b4fc]">
                    {outputResult.name} ({formatBytes(outputResult.bytes.byteLength)})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onOpenInEditor({ name: outputResult.name, bytes: outputResult.bytes })}
                      className="px-3 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 text-xs font-medium hover:border-[#4f46e5]"
                    >
                      Open Result in Editor
                    </button>
                    <button
                      onClick={() => downloadBytes(outputResult.bytes, outputResult.name)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg cop-btn-primary text-xs font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Again
                    </button>
                  </div>
                </div>
                <PdfBytesPreview bytes={outputResult.bytes} title="Exact Downloaded PDF Preview" maxPages={9} scale={1.1} compact />
              </div>
            )}
          </>
        )}
      </div>

      {/* Rich Structured SEO Sections: 3-Step Guide, FAQ Accordion & Related Tool Links */}
      {seoInfo && (
        <div className="space-y-8 pt-6">
          {/* How It Works */}
          <section aria-labelledby="tool-howto-heading" className="space-y-4">
            <h2 id="tool-howto-heading" className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#0f172a] dark:text-[#eef2ff]">
              How to use {seoInfo.headline}
            </h2>
            <ol className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {seoInfo.howTo.map((step, idx) => (
                <li
                  key={step.name}
                  className="bg-white dark:bg-[#171a42] border border-[#e2e8f0] dark:border-indigo-400/20 rounded-2xl p-5 space-y-2"
                >
                  <div className="w-7 h-7 rounded-lg bg-[#eef2ff] dark:bg-indigo-500/20 text-[#4f46e5] dark:text-[#a5b4fc] font-mono text-xs font-bold flex items-center justify-center">
                    {idx + 1}
                  </div>
                  <h3 className="font-display text-sm font-bold text-[#0f172a] dark:text-[#eef2ff]">{step.name}</h3>
                  <p className="text-xs leading-relaxed text-[#566175] dark:text-[#c7d2fe]/80">{step.text}</p>
                </li>
              ))}
            </ol>
          </section>

          {/* Frequently Asked Questions */}
          <section aria-labelledby="tool-faq-heading" className="space-y-3">
            <h2 id="tool-faq-heading" className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#0f172a] dark:text-[#eef2ff]">
              Frequently asked questions
            </h2>
            <div className="divide-y divide-[#e2e8f0] dark:divide-indigo-400/20 rounded-2xl border border-[#e2e8f0] dark:border-indigo-400/20 bg-white dark:bg-[#171a42] overflow-hidden">
              {seoInfo.faqs.map((faq) => (
                <details key={faq.q} className="group px-5 py-4">
                  <summary className="cursor-pointer list-none flex items-center justify-between gap-4 text-sm font-semibold text-[#0f172a] dark:text-[#eef2ff]">
                    <span>{faq.q}</span>
                    <ChevronRight className="w-4 h-4 shrink-0 text-[#4f46e5] dark:text-[#a5b4fc] transition-transform group-open:rotate-90" />
                  </summary>
                  <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-[#566175] dark:text-[#c7d2fe]/85">
                    {faq.a}
                  </p>
                </details>
              ))}
            </div>
          </section>

          {/* Related Free Tools (Internal Crawl Graph) */}
          <section aria-labelledby="tool-related-heading" className="space-y-3">
            <h2 id="tool-related-heading" className="font-display text-lg font-bold tracking-tight text-[#0f172a] dark:text-[#eef2ff]">
              Related free tools
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {seoInfo.related.map((rid) => {
                const relTool = TOOLS_CATALOG.find((t) => t.id === rid);
                if (!relTool) return null;
                const href = rid === 'edit-pdf' ? '/editor' : rid === 'ai-workflow' ? '/workflows' : `/tools/${rid}`;
                return (
                  <a
                    key={rid}
                    href={href}
                    onClick={(e) => handleRouteClick(e, href)}
                    className="cop-card p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-display text-sm font-bold text-[#0f172a] dark:text-[#eef2ff] truncate">{relTool.name}</div>
                      <div className="text-[11px] text-[#566175] dark:text-[#c7d2fe]/75 line-clamp-1 mt-0.5">{relTool.shortDesc}</div>
                    </div>
                    <ArrowRight className="cop-card-arrow w-4 h-4 shrink-0" />
                  </a>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

async function buildInvoicePdf(
  inv: { from: string; to: string; number: string; date: string; taxPct: number; notes: string },
  items: Array<{ desc: string; qty: number; rate: number }>,
  headingFont = 'helvetica',
  bodyFont = 'helvetica'
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([612, 792]);

  if (!isStandardPdfFont(headingFont) || !isStandardPdfFont(bodyFont)) {
    await ensureFontsLoaded([headingFont, bodyFont]);
    const hCss = getFontCssFamily(headingFont);
    const bCss = getFontCssFamily(bodyFont);
    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = 612 * scale;
    canvas.height = 792 * scale;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';

    ctx.fillStyle = '#0f172a';
    ctx.font = `700 ${30 * scale}px ${hCss}`;
    ctx.fillText('INVOICE', 52 * scale, 48 * scale);

    ctx.fillStyle = '#4f46e5';
    ctx.font = `400 ${10 * scale}px ${bCss}`;
    ctx.fillText(`${inv.number}  |  ${inv.date}`, 390 * scale, 56 * scale);

    ctx.fillStyle = '#64748b';
    ctx.font = `700 ${8 * scale}px ${hCss}`;
    ctx.fillText('FROM', 52 * scale, 108 * scale);
    ctx.fillText('BILL TO', 320 * scale, 108 * scale);
    ctx.fillStyle = '#0f172a';
    ctx.font = `400 ${10 * scale}px ${bCss}`;
    inv.from.split('\n').forEach((ln, i) => ctx.fillText(ln, 52 * scale, (124 + i * 14) * scale));
    inv.to.split('\n').forEach((ln, i) => ctx.fillText(ln, 320 * scale, (124 + i * 14) * scale));

    let y = 200;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(52 * scale, y * scale, 508 * scale, 24 * scale);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${9 * scale}px ${hCss}`;
    ctx.fillText('Description', 64 * scale, (y + 7) * scale);
    ctx.fillText('Qty', 380 * scale, (y + 7) * scale);
    ctx.fillText('Rate', 430 * scale, (y + 7) * scale);
    ctx.fillText('Total', 500 * scale, (y + 7) * scale);
    y += 32;

    let subtotal = 0;
    for (const it of items) {
      const lineTotal = it.qty * it.rate;
      subtotal += lineTotal;
      ctx.fillStyle = '#0f172a';
      ctx.font = `400 ${10 * scale}px ${bCss}`;
      ctx.fillText(it.desc, 64 * scale, y * scale);
      ctx.fillStyle = '#64748b';
      ctx.fillText(String(it.qty), 380 * scale, y * scale);
      ctx.fillText(`$${it.rate.toFixed(2)}`, 430 * scale, y * scale);
      ctx.fillStyle = '#0f172a';
      ctx.fillText(`$${lineTotal.toFixed(2)}`, 500 * scale, y * scale);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(52 * scale, (y + 18) * scale, 508 * scale, 1);
      y += 28;
    }

    const tax = subtotal * (inv.taxPct / 100);
    const grand = subtotal + tax;
    y += 18;
    ctx.fillStyle = '#64748b';
    ctx.font = `400 ${10 * scale}px ${bCss}`;
    ctx.fillText('Subtotal', 410 * scale, y * scale);
    ctx.fillStyle = '#0f172a';
    ctx.fillText(`$${subtotal.toFixed(2)}`, 500 * scale, y * scale);
    y += 18;
    ctx.fillStyle = '#64748b';
    ctx.fillText(`Tax (${inv.taxPct}%)`, 410 * scale, y * scale);
    ctx.fillStyle = '#0f172a';
    ctx.fillText(`$${tax.toFixed(2)}`, 500 * scale, y * scale);
    y += 24;
    ctx.font = `700 ${12 * scale}px ${hCss}`;
    ctx.fillStyle = '#0f172a';
    ctx.fillText('Total Due', 410 * scale, y * scale);
    ctx.fillStyle = '#4f46e5';
    ctx.fillText(`$${grand.toFixed(2)}`, 500 * scale, y * scale);

    ctx.fillStyle = '#64748b';
    ctx.font = `400 ${9 * scale}px ${bCss}`;
    ctx.fillText(inv.notes, 52 * scale, 695 * scale);

    const jpgUrl = canvas.toDataURL('image/jpeg', 0.92);
    const img = await doc.embedJpg(new Uint8Array(await (await fetch(jpgUrl)).arrayBuffer()));
    page.drawImage(img, { x: 0, y: 0, width: 612, height: 792 });
    return doc.save();
  }

  const pickStd = (id: string, isBold: boolean) => {
    const fb = getStandardFallback(id);
    if (fb === 'times') return isBold ? StandardFonts.TimesRomanBold : StandardFonts.TimesRoman;
    if (fb === 'courier') return isBold ? StandardFonts.CourierBold : StandardFonts.Courier;
    return isBold ? StandardFonts.HelveticaBold : StandardFonts.Helvetica;
  };
  const helv = await doc.embedFont(pickStd(bodyFont, false));
  const bold = await doc.embedFont(pickStd(headingFont, true));
  const mono = await doc.embedFont(StandardFonts.Courier);

  page.drawText('INVOICE', { x: 52, y: 726, size: 28, font: bold, color: hexToRgbColor('#0f172a') });
  page.drawText(sanitizeWinAnsiText(`${inv.number}  |  ${inv.date}`), { x: 400, y: 734, size: 10, font: mono, color: hexToRgbColor('#4f46e5') });

  page.drawText('FROM', { x: 52, y: 682, size: 8, font: bold, color: hexToRgbColor('#64748b') });
  page.drawText(sanitizeWinAnsiText(inv.from), { x: 52, y: 666, size: 10, font: helv, lineHeight: 14, color: hexToRgbColor('#0f172a') });
  page.drawText('BILL TO', { x: 320, y: 682, size: 8, font: bold, color: hexToRgbColor('#64748b') });
  page.drawText(sanitizeWinAnsiText(inv.to), { x: 320, y: 666, size: 10, font: helv, lineHeight: 14, color: hexToRgbColor('#0f172a') });

  let y = 590;
  page.drawRectangle({ x: 52, y: y - 6, width: 508, height: 24, color: hexToRgbColor('#0f172a') });
  page.drawText('Description', { x: 64, y: y + 2, size: 9, font: bold, color: hexToRgbColor('#FFFFFF') });
  page.drawText('Qty', { x: 380, y: y + 2, size: 9, font: bold, color: hexToRgbColor('#FFFFFF') });
  page.drawText('Rate', { x: 430, y: y + 2, size: 9, font: bold, color: hexToRgbColor('#FFFFFF') });
  page.drawText('Total', { x: 500, y: y + 2, size: 9, font: bold, color: hexToRgbColor('#FFFFFF') });
  y -= 28;

  let subtotal = 0;
  for (const it of items) {
    const lineTotal = it.qty * it.rate;
    subtotal += lineTotal;
    page.drawText(sanitizeWinAnsiText(it.desc), { x: 64, y, size: 10, font: helv, color: hexToRgbColor('#0f172a'), maxWidth: 300 });
    page.drawText(String(it.qty), { x: 380, y, size: 10, font: mono, color: hexToRgbColor('#64748B') });
    page.drawText(`$${it.rate.toFixed(2)}`, { x: 430, y, size: 10, font: mono, color: hexToRgbColor('#64748B') });
    page.drawText(`$${lineTotal.toFixed(2)}`, { x: 500, y, size: 10, font: mono, color: hexToRgbColor('#0f172a') });
    page.drawLine({ start: { x: 52, y: y - 9 }, end: { x: 560, y: y - 9 }, thickness: 0.5, color: hexToRgbColor('#e2e8f0') });
    y -= 26;
  }

  const tax = subtotal * (inv.taxPct / 100);
  const grand = subtotal + tax;
  y -= 18;
  page.drawText('Subtotal', { x: 410, y, size: 10, font: helv, color: hexToRgbColor('#64748B') });
  page.drawText(`$${subtotal.toFixed(2)}`, { x: 500, y, size: 10, font: mono, color: hexToRgbColor('#0f172a') });
  y -= 18;
  page.drawText(`Tax (${inv.taxPct}%)`, { x: 410, y, size: 10, font: helv, color: hexToRgbColor('#64748B') });
  page.drawText(`$${tax.toFixed(2)}`, { x: 500, y, size: 10, font: mono, color: hexToRgbColor('#0f172a') });
  y -= 24;
  page.drawText('Total Due', { x: 410, y, size: 12, font: bold, color: hexToRgbColor('#0f172a') });
  page.drawText(`$${grand.toFixed(2)}`, { x: 500, y, size: 12, font: bold, color: hexToRgbColor('#4f46e5') });

  page.drawText(sanitizeWinAnsiText(inv.notes), { x: 52, y: 92, size: 9, font: helv, color: hexToRgbColor('#64748b'), maxWidth: 500 });
  return doc.save();
}
