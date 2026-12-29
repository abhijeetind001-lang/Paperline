import React, { useEffect, useState } from 'react';
import { Loader2, FileCheck2 } from 'lucide-react';
import { destroyPdfDocument, loadPdfDocument, renderPageToCanvas } from '../lib/pdfEngine';

interface PdfBytesPreviewProps {
  bytes: Uint8Array;
  title?: string;
  maxPages?: number;
  scale?: number;
  compact?: boolean;
}

interface RenderedPageThumb {
  page: number;
  url: string;
  widthPt: number;
  heightPt: number;
}

/**
 * Renders the EXACT generated output PDF bytes via pdf.js into crisp canvases,
 * guaranteeing 100% WYSIWYG visual verification inside any browser or mobile viewport.
 */
export function PdfBytesPreview({
  bytes,
  title = 'Exact Output Preview',
  maxPages = 12,
  scale = 1.25,
  compact = false,
}: PdfBytesPreviewProps) {
  const [pages, setPages] = useState<RenderedPageThumb[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setPages([]);

    (async () => {
      try {
        const doc = await loadPdfDocument(bytes);
        if (cancelled) {
          await destroyPdfDocument(doc);
          return;
        }
        setTotalPages(doc.numPages);
        const count = Math.min(doc.numPages, maxPages);
        const rendered: RenderedPageThumb[] = [];
        for (let i = 0; i < count; i++) {
          const r = await renderPageToCanvas(doc, i, scale);
          if (cancelled) {
            await destroyPdfDocument(doc);
            return;
          }
          rendered.push({
            page: i + 1,
            url: r.canvas.toDataURL('image/png'),
            widthPt: Math.round(r.widthPt),
            heightPt: Math.round(r.heightPt),
          });
        }
        await destroyPdfDocument(doc);
        if (!cancelled) {
          setPages(rendered);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to preview generated PDF.');
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [bytes, maxPages, scale]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#0f172a] dark:text-[#eef2ff]">
          <FileCheck2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          {title}
        </span>
        {totalPages > 0 && (
          <span className="font-mono text-[11px] text-[#566175] dark:text-[#a5b4fc]">
            {totalPages} page{totalPages === 1 ? '' : 's'}
            {totalPages > maxPages ? ` (showing first ${maxPages})` : ''}
          </span>
        )}
      </div>

      {loading && (
        <div className="flex items-center justify-center gap-2 py-10 rounded-xl border border-[#e2e8f0] dark:border-indigo-400/20 bg-[#f4f6fb] dark:bg-[#101230] text-xs text-[#566175] dark:text-[#a5b4fc]">
          <Loader2 className="w-4 h-4 animate-spin text-[#4f46e5]" />
          Rendering exact output pages…
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-200">
          {error}
        </div>
      )}

      {!loading && !error && pages.length > 0 && (
        <div
          className={`grid gap-4 ${
            compact
              ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              : 'grid-cols-1'
          }`}
        >
          {pages.map((p) => (
            <div
              key={p.page}
              className="rounded-xl border border-[#e2e8f0] dark:border-indigo-400/20 bg-[#f4f6fb] dark:bg-[#101230] p-3 flex flex-col items-center gap-2"
            >
              <div className="w-full flex justify-center">
                <img
                  src={p.url}
                  alt={`Output page ${p.page}`}
                  className={`rounded shadow-md border border-black/10 bg-white h-auto ${
                    compact ? 'max-h-[340px] object-contain' : 'max-w-full'
                  }`}
                />
              </div>
              <div className="text-[11px] font-mono text-[#566175] dark:text-[#a5b4fc]">
                Page {p.page} · {p.widthPt}×{p.heightPt}pt
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
