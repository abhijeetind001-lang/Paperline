import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FilePlus2,
  FileText,
  Image as ImageIcon,
  Loader2,
  ScanText,
  Sparkles,
  Upload,
} from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import {
  buildSamplePdf,
  destroyPdfDocument,
  downloadBlob,
  downloadBytes,
  extractPdfLayoutPages,
  loadPdfDocument,
  renderPageToCanvas,
  type ExtractedLayoutPage,
  type LayoutTextBlock,
} from '../lib/pdfEngine';

type ViewMode = 'visual' | 'plain' | 'markdown' | 'edit';
type ExtractMode = 'ai-visual' | 'local-pdf';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildStandaloneLayoutHtml(pages: ExtractedLayoutPage[]): string {
  const sections = pages
    .map((pg) => {
      const blocksHtml = pg.blocks
        .map((b) => {
          const fam =
            b.fontFamily === 'serif'
              ? 'Georgia, "Times New Roman", serif'
              : b.fontFamily === 'mono'
                ? '"JetBrains Mono", "Courier New", monospace'
                : 'Inter, Helvetica, Arial, sans-serif';
          const weight = b.bold ? '700' : '400';
          const style = b.italic ? 'italic' : 'normal';
          const col = /^#[0-9a-fA-F]{3,8}$/.test(b.color || '') ? b.color : '#0f172a';
          const fontSizePx = Math.max(8, Math.round(b.fontSizeRatio * 8.2));
          return `<div style="position:absolute;left:${b.xPct.toFixed(2)}%;top:${b.yPct.toFixed(2)}%;width:${Math.max(8, b.wPct).toFixed(2)}%;font-family:${fam};font-size:${fontSizePx}px;font-weight:${weight};font-style:${style};text-align:${b.align};color:${col};line-height:1.18;white-space:pre-wrap;">${escapeHtml(b.text)}</div>`;
        })
        .join('\n');
      return `<section style="position:relative;width:794px;height:${Math.round(794 / Math.max(0.4, pg.aspectRatio))}px;margin:24px auto;background:#ffffff;box-shadow:0 4px 24px rgba(15,23,42,.1);overflow:hidden;">\n${blocksHtml}\n</section>`;
    })
    .join('\n');
  return `<!doctype html><html><head><meta charset="utf-8"><title>Extracted Exact Layout</title><style>body{margin:0;padding:24px;background:#f4f6fb;font-family:sans-serif;}</style></head><body>\n${sections}\n</body></html>`;
}

async function buildLayoutPdfBytes(pages: ExtractedLayoutPage[]): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  const baseW = 612;
  for (const pg of pages) {
    const baseH = Math.round(baseW / Math.max(0.4, pg.aspectRatio));
    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = baseW * scale;
    canvas.height = baseH * scale;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textBaseline = 'top';

    for (const b of pg.blocks) {
      const fam =
        b.fontFamily === 'serif'
          ? 'Georgia, "Times New Roman", serif'
          : b.fontFamily === 'mono'
            ? '"Courier New", monospace'
            : 'Helvetica, Arial, sans-serif';
      const fontSizePx = Math.max(9, (b.fontSizeRatio / 100) * canvas.height);
      ctx.font = `${b.italic ? 'italic ' : ''}${b.bold ? 'bold ' : ''}${fontSizePx}px ${fam}`;
      ctx.fillStyle = /^#[0-9a-fA-F]{3,8}$/.test(b.color || '') ? (b.color as string) : '#0f172a';
      ctx.textAlign = b.align;
      const boxW = Math.max(40, (b.wPct / 100) * canvas.width);
      const startX = (b.xPct / 100) * canvas.width;
      const drawX =
        b.align === 'center' ? startX + boxW / 2 : b.align === 'right' ? startX + boxW : startX;
      const startY = (b.yPct / 100) * canvas.height;
      const lines = b.text.split('\n');
      lines.forEach((ln, idx) => {
        ctx.fillText(ln, drawX, startY + idx * fontSizePx * 1.2);
      });
    }

    const jpgUrl = canvas.toDataURL('image/jpeg', 0.92);
    const bytes = new Uint8Array(await (await fetch(jpgUrl)).arrayBuffer());
    const img = await out.embedJpg(bytes);
    out.addPage([baseW, baseH]).drawImage(img, { x: 0, y: 0, width: baseW, height: baseH });
  }
  return out.save();
}

export function ImageToTextStudio() {
  const [sourceFile, setSourceFile] = useState<{
    name: string;
    isPdf: boolean;
    bytes: Uint8Array;
    imageDataUrl?: string;
    aspectRatio: number;
    pageCount: number;
  } | null>(null);
  const [extractMode, setExtractMode] = useState<ExtractMode>('ai-visual');
  const [pageScope, setPageScope] = useState<'current' | 'all'>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('visual');
  const [selectedPageIdx, setSelectedPageIdx] = useState(0);
  const [results, setResults] = useState<ExtractedLayoutPage[]>([]);
  const [editableText, setEditableText] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [pdfPreviewThumbs, setPdfPreviewThumbs] = useState<Array<{ url: string; aspect: number }>>([]);

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setResults([]);
    setSelectedPageIdx(0);
    setPdfPreviewThumbs([]);

    const bytes = new Uint8Array(await file.arrayBuffer());
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);

    if (isPdf) {
      const doc = await loadPdfDocument(bytes);
      const thumbs: Array<{ url: string; aspect: number }> = [];
      for (let i = 0; i < Math.min(doc.numPages, 12); i++) {
        const rendered = await renderPageToCanvas(doc, i, 1.4);
        thumbs.push({
          url: rendered.canvas.toDataURL('image/jpeg', 0.85),
          aspect: rendered.width / Math.max(1, rendered.height),
        });
      }
      const numPages = doc.numPages;
      await destroyPdfDocument(doc);
      setPdfPreviewThumbs(thumbs);
      setSourceFile({
        name: file.name,
        isPdf: true,
        bytes,
        aspectRatio: thumbs[0]?.aspect || 0.77,
        pageCount: numPages,
      });
    } else {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result || ''));
        r.onerror = () => reject(new Error('Failed to read image file.'));
        r.readAsDataURL(file);
      });
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Unsupported image format.'));
        el.src = dataUrl;
      });
      setExtractMode('ai-visual');
      setSourceFile({
        name: file.name,
        isPdf: false,
        bytes,
        imageDataUrl: dataUrl,
        aspectRatio: img.naturalWidth / Math.max(1, img.naturalHeight),
        pageCount: 1,
      });
    }
  };

  const handleLoadSample = async () => {
    setError(null);
    setResults([]);
    setSelectedPageIdx(0);
    const bytes = await buildSamplePdf();
    const doc = await loadPdfDocument(bytes);
    const thumbs: Array<{ url: string; aspect: number }> = [];
    for (let i = 0; i < doc.numPages; i++) {
      const rendered = await renderPageToCanvas(doc, i, 1.4);
      thumbs.push({
        url: rendered.canvas.toDataURL('image/jpeg', 0.85),
        aspect: rendered.width / Math.max(1, rendered.height),
      });
    }
    const numPages = doc.numPages;
    await destroyPdfDocument(doc);
    setPdfPreviewThumbs(thumbs);
    setSourceFile({
      name: 'paperline_works_guide.pdf',
      isPdf: true,
      bytes,
      aspectRatio: thumbs[0]?.aspect || 0.77,
      pageCount: numPages,
    });
  };

  const runOcrOnImageDataUrl = async (dataUrl: string, pageNum: number, aspectRatio: number): Promise<ExtractedLayoutPage> => {
    const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) throw new Error('Could not encode image for layout OCR.');
    const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
    const imageBase64 = match[2];

    const res = await fetch('/api/ai/ocr-layout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64, mimeType }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Layout OCR request failed.');
    }

    const blocks: LayoutTextBlock[] = Array.isArray(data.blocks)
      ? data.blocks.map((b: Record<string, unknown>) => ({
          text: String(b.text ?? ''),
          xPct: Math.max(0, Math.min(96, Number(b.xPct ?? 4))),
          yPct: Math.max(0, Math.min(96, Number(b.yPct ?? 4))),
          wPct: Math.max(6, Math.min(98, Number(b.wPct ?? 40))),
          fontSizeRatio: Math.max(0.8, Math.min(10, Number(b.fontSizeRatio ?? 1.8))),
          bold: Boolean(b.bold),
          italic: Boolean(b.italic),
          align: b.align === 'center' || b.align === 'right' ? b.align : 'left',
          fontFamily: b.fontFamily === 'serif' || b.fontFamily === 'mono' ? b.fontFamily : 'sans',
          color: typeof b.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(b.color) ? b.color : '#0f172a',
        }))
      : [];

    return {
      page: pageNum,
      aspectRatio,
      blocks,
      exactPlainText: String(data.exactPlainText ?? ''),
      markdown: String(data.markdown ?? ''),
      previewImageDataUrl: dataUrl,
    };
  };

  const handleExtract = async () => {
    if (!sourceFile) {
      setError('Upload an image or PDF first (or click Try Sample PDF).');
      return;
    }
    setBusy(true);
    setError(null);
    setProgress('Preparing document…');
    try {
      let extracted: ExtractedLayoutPage[] = [];
      if (sourceFile.isPdf && extractMode === 'local-pdf') {
        setProgress('Extracting exact PDF coordinates & spacing locally…');
        extracted = await extractPdfLayoutPages(sourceFile.bytes, true);
      } else if (sourceFile.isPdf) {
        const doc = await loadPdfDocument(sourceFile.bytes);
        const targetIndices =
          pageScope === 'current'
            ? [Math.min(selectedPageIdx, doc.numPages - 1)]
            : Array.from({ length: Math.min(doc.numPages, 6) }, (_, i) => i);

        for (let i = 0; i < targetIndices.length; i++) {
          const pIdx = targetIndices[i];
          setProgress(`Reading exact layout on page ${pIdx + 1} (${i + 1}/${targetIndices.length})…`);
          const rendered = await renderPageToCanvas(doc, pIdx, 1.65);
          const dataUrl = rendered.canvas.toDataURL('image/jpeg', 0.88);
          const pgResult = await runOcrOnImageDataUrl(
            dataUrl,
            pIdx + 1,
            rendered.width / Math.max(1, rendered.height)
          );
          extracted.push(pgResult);
        }
        await destroyPdfDocument(doc);
      } else if (sourceFile.imageDataUrl) {
        setProgress('Analyzing image typography, gaps & exact positions…');
        // Downscale giant images safely so request stays fast and crisp
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Image load failed.'));
          el.src = sourceFile.imageDataUrl!;
        });
        const maxDim = 1800;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const encoded = canvas.toDataURL('image/jpeg', 0.9);
        const pgResult = await runOcrOnImageDataUrl(
          encoded,
          1,
          canvas.width / Math.max(1, canvas.height)
        );
        extracted = [pgResult];
      }

      setResults(extracted);
      setSelectedPageIdx(0);
      setEditableText(
        extracted.map((p) => (extracted.length > 1 ? `=== Page ${p.page} ===\n${p.exactPlainText}` : p.exactPlainText)).join('\n\n')
      );
      setViewMode('visual');
      setProgress('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Extraction failed.');
      setProgress('');
    } finally {
      setBusy(false);
    }
  };

  const activeResult = results[selectedPageIdx] ?? null;
  const fullPlainText = useMemo(
    () =>
      results
        .map((p) => (results.length > 1 ? `=== Page ${p.page} ===\n${p.exactPlainText}` : p.exactPlainText))
        .join('\n\n'),
    [results]
  );
  const fullMarkdown = useMemo(
    () =>
      results
        .map((p) => (results.length > 1 ? `<!-- Page ${p.page} -->\n${p.markdown}` : p.markdown))
        .join('\n\n---\n\n'),
    [results]
  );

  const copyText = (label: string, val: string) => {
    void navigator.clipboard.writeText(val);
    setCopied(label);
    setTimeout(() => setCopied(null), 1800);
  };

  return (
    <div className="space-y-5">
      {/* Top Mode Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#eef2ff] dark:bg-[#101230] border border-[#e2e8f0] dark:border-indigo-400/20 text-xs">
          <button
            type="button"
            onClick={() => setExtractMode('ai-visual')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all ${
              extractMode === 'ai-visual'
                ? 'bg-white dark:bg-[#1d2152] text-[#4f46e5] dark:text-white shadow-sm'
                : 'text-[#566175] dark:text-[#a5b4fc]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI Visual Exact Layout
          </button>
          <button
            type="button"
            onClick={() => setExtractMode('local-pdf')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all ${
              extractMode === 'local-pdf'
                ? 'bg-white dark:bg-[#1d2152] text-[#4f46e5] dark:text-white shadow-sm'
                : 'text-[#566175] dark:text-[#a5b4fc]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Instant Local PDF Layout
          </button>
        </div>

        <button
          type="button"
          onClick={() => { void handleLoadSample(); }}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border border-[#cbd5e1] dark:border-indigo-400/30 bg-white dark:bg-[#101230] hover:border-[#4f46e5]"
        >
          <FilePlus2 className="w-3.5 h-3.5 text-[#4f46e5] dark:text-[#818cf8]" />
          Try Paperline Works Sample
        </button>
      </div>

      {/* Upload Dropzone */}
      <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-[#cbd5e1] dark:border-indigo-400/30 bg-[#f4f6fb]/70 dark:bg-[#101230]/50 p-8 text-center hover:border-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#818cf8]/10 transition-all">
        <div className="w-12 h-12 rounded-2xl bg-[#EEF2FF] dark:bg-indigo-500/20 text-[#4f46e5] dark:text-[#818cf8] flex items-center justify-center mx-auto mb-3">
          {sourceFile ? (
            sourceFile.isPdf ? <FileText className="w-5 h-5" /> : <ImageIcon className="w-5 h-5" />
          ) : (
            <Upload className="w-5 h-5" />
          )}
        </div>
        <div className="text-sm font-semibold text-[#0f172a] dark:text-[#EEF2FF]">
          {sourceFile
            ? `${sourceFile.name} (${sourceFile.isPdf ? `${sourceFile.pageCount} page${sourceFile.pageCount === 1 ? '' : 's'} PDF` : 'Image'})`
            : 'Drop any PDF, PNG, JPG, WebP, or screenshot'}
        </div>
        <div className="text-xs text-[#566175] dark:text-[#94A3B8] mt-1">
          Preserves big &amp; small font sizes, exact spacing gaps, columns, alignment, and tables
        </div>
        <input
          type="file"
          accept="application/pdf,image/png,image/jpeg,image/webp,image/gif,image/bmp"
          className="hidden"
          onChange={(e) => { void handleUpload(e.target.files?.[0]); }}
        />
      </label>

      {/* PDF Page Scope */}
      {sourceFile?.isPdf && sourceFile.pageCount > 1 && extractMode === 'ai-visual' && (
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="text-[#566175] dark:text-[#a5b4fc] font-medium">Pages to extract:</span>
          <button
            type="button"
            onClick={() => setPageScope('all')}
            className={`px-3 py-1 rounded-lg border font-semibold ${
              pageScope === 'all' ? 'border-[#4f46e5] bg-[#4f46e5] text-white' : 'border-[#e2e8f0] dark:border-indigo-400/20'
            }`}
          >
            All Pages (up to 6)
          </button>
          <button
            type="button"
            onClick={() => setPageScope('current')}
            className={`px-3 py-1 rounded-lg border font-semibold ${
              pageScope === 'current' ? 'border-[#4f46e5] bg-[#4f46e5] text-white' : 'border-[#e2e8f0] dark:border-indigo-400/20'
            }`}
          >
            Only Page {selectedPageIdx + 1}
          </button>
          {pageScope === 'current' && pdfPreviewThumbs.length > 1 && (
            <select
              value={selectedPageIdx}
              onChange={(e) => setSelectedPageIdx(Number(e.target.value))}
              className="px-2.5 py-1 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-white dark:bg-[#171a42]"
            >
              {pdfPreviewThumbs.map((_, idx) => (
                <option key={idx} value={idx}>
                  Page {idx + 1}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* Extract Action */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => { void handleExtract(); }}
          disabled={busy || !sourceFile}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg cop-btn-primary text-sm font-semibold disabled:opacity-50 transition-colors"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ScanText className="w-4 h-4" />}
          {busy ? (progress || 'Extracting…') : 'Extract Exact Text & Layout'}
        </button>
        {sourceFile?.isPdf && extractMode === 'local-pdf' && (
          <span className="text-[11px] text-[#566175] dark:text-[#a5b4fc]">
            Zero server upload · Uses embedded PDF coordinates
          </span>
        )}
        {extractMode === 'ai-visual' && (
          <span className="text-[11px] text-[#566175] dark:text-[#a5b4fc]">
            Works on scans, photos, screenshots, giant fonts, gaps &amp; any language
          </span>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-200">
          {error}
        </div>
      )}

      {/* Results Studio */}
      {results.length > 0 && activeResult && (
        <div className="pt-4 border-t border-[#e2e8f0] dark:border-indigo-400/20 space-y-4">
          {/* Page selector if multi-page */}
          {results.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {results.map((r, idx) => (
                <button
                  key={r.page}
                  type="button"
                  onClick={() => setSelectedPageIdx(idx)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                    idx === selectedPageIdx
                      ? 'border-[#4f46e5] bg-[#4f46e5] text-white'
                      : 'border-[#e2e8f0] dark:border-indigo-400/20 hover:border-[#4f46e5]'
                  }`}
                >
                  Page {r.page}
                </button>
              ))}
            </div>
          )}

          {/* View Tabs + Export Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#eef2ff] dark:bg-[#101230] text-xs">
              {(
                [
                  ['visual', 'Exact Visual Replica'],
                  ['plain', 'Spaced Text (.txt)'],
                  ['markdown', 'Markdown (.md)'],
                  ['edit', 'Edit Extracted'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setViewMode(id)}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                    viewMode === id
                      ? 'bg-white dark:bg-[#1d2152] text-[#4f46e5] dark:text-white shadow-sm'
                      : 'text-[#566175] dark:text-[#a5b4fc]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => copyText('txt', viewMode === 'edit' ? editableText : viewMode === 'markdown' ? fullMarkdown : fullPlainText)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 font-semibold hover:border-[#4f46e5]"
              >
                {copied === 'txt' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied === 'txt' ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadBlob(
                    new Blob([viewMode === 'edit' ? editableText : fullPlainText], { type: 'text/plain;charset=utf-8' }),
                    `${(sourceFile?.name || 'extracted').replace(/\.[^.]+$/, '')}_exact.txt`
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 font-semibold hover:border-[#4f46e5]"
              >
                <Download className="w-3.5 h-3.5" />
                .txt
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadBlob(
                    new Blob([fullMarkdown], { type: 'text/markdown;charset=utf-8' }),
                    `${(sourceFile?.name || 'extracted').replace(/\.[^.]+$/, '')}.md`
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 font-semibold hover:border-[#4f46e5]"
              >
                <Download className="w-3.5 h-3.5" />
                .md
              </button>
              <button
                type="button"
                onClick={() => {
                  const html = buildStandaloneLayoutHtml(results);
                  downloadBlob(
                    new Blob([html], { type: 'text/html;charset=utf-8' }),
                    `${(sourceFile?.name || 'extracted').replace(/\.[^.]+$/, '')}_layout.html`
                  );
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 font-semibold hover:border-[#4f46e5]"
              >
                <Download className="w-3.5 h-3.5" />
                .html
              </button>
              <button
                type="button"
                onClick={async () => {
                  const pdfBytes = await buildLayoutPdfBytes(results);
                  downloadBytes(pdfBytes, `${(sourceFile?.name || 'extracted').replace(/\.[^.]+$/, '')}_exact_layout.pdf`);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#4f46e5] text-white font-semibold hover:bg-[#4338ca]"
              >
                <Download className="w-3.5 h-3.5" />
                Exact PDF
              </button>
            </div>
          </div>

          {/* Active Output View */}
          {viewMode === 'visual' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Original Image/Page */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#566175] dark:text-[#a5b4fc]">
                  Original Page {activeResult.page}
                </div>
                <div className="rounded-xl border border-[#e2e8f0] dark:border-indigo-400/25 bg-white overflow-hidden shadow-sm">
                  {activeResult.previewImageDataUrl ? (
                    <img
                      src={activeResult.previewImageDataUrl}
                      alt={`Original page ${activeResult.page}`}
                      className="w-full h-auto block"
                    />
                  ) : (
                    <div className="p-10 text-center text-xs text-slate-400">No preview image</div>
                  )}
                </div>
              </div>

              {/* Extracted Exact Layout Selectable Text Layer */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#4f46e5] dark:text-[#a5b4fc]">
                  Extracted Exact Layout (Selectable Live Text · {activeResult.blocks.length} blocks)
                </div>
                <div
                  className="relative w-full rounded-xl border border-[#4f46e5]/40 bg-white overflow-hidden shadow-sm select-text"
                  style={{ aspectRatio: String(Math.max(0.4, activeResult.aspectRatio)) }}
                >
                  {activeResult.blocks.map((b, i) => {
                    const fam =
                      b.fontFamily === 'serif'
                        ? 'Georgia, "Times New Roman", serif'
                        : b.fontFamily === 'mono'
                          ? '"JetBrains Mono", monospace'
                          : 'Inter, Helvetica, Arial, sans-serif';
                    const col = /^#[0-9a-fA-F]{3,8}$/.test(b.color || '') ? b.color : '#0f172a';
                    return (
                      <div
                        key={i}
                        style={{
                          position: 'absolute',
                          left: `${b.xPct}%`,
                          top: `${b.yPct}%`,
                          width: `${Math.max(6, b.wPct)}%`,
                          fontSize: `clamp(6px, ${b.fontSizeRatio * 0.42}vw, ${Math.max(9, b.fontSizeRatio * 7.8)}px)`,
                          fontFamily: fam,
                          fontWeight: b.bold ? 700 : 400,
                          fontStyle: b.italic ? 'italic' : 'normal',
                          textAlign: b.align,
                          color: col,
                          lineHeight: 1.15,
                          whiteSpace: 'pre-wrap',
                        }}
                      >
                        {b.text}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {viewMode === 'plain' && (
            <pre className="p-4 rounded-xl border border-[#e2e8f0] dark:border-indigo-400/20 bg-[#f4f6fb] dark:bg-[#101230] text-[11px] leading-relaxed font-mono whitespace-pre overflow-x-auto max-h-[520px]">
              {fullPlainText || '(No text detected)'}
            </pre>
          )}

          {viewMode === 'markdown' && (
            <pre className="p-4 rounded-xl border border-[#e2e8f0] dark:border-indigo-400/20 bg-[#f4f6fb] dark:bg-[#101230] text-xs leading-relaxed font-mono whitespace-pre-wrap overflow-x-auto max-h-[520px]">
              {fullMarkdown || '(No text detected)'}
            </pre>
          )}

          {viewMode === 'edit' && (
            <textarea
              value={editableText}
              onChange={(e) => setEditableText(e.target.value)}
              rows={18}
              className="w-full p-4 rounded-xl border border-[#e2e8f0] dark:border-indigo-400/25 bg-[#f4f6fb] dark:bg-[#101230] text-xs font-mono whitespace-pre focus:outline-none focus:border-[#4f46e5]"
            />
          )}
        </div>
      )}
    </div>
  );
}
