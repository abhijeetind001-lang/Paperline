import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Circle,
  Copy,
  Crop,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FilePlus2,
  Highlighter,
  Image as ImageIcon,
  Layers,
  Link2,
  Loader2,
  MousePointer2,
  MoveVertical,
  PenTool,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Scissors,
  Search,
  ShieldAlert,
  Sparkles,
  Square,
  Stamp,
  StickyNote,
  TextCursorInput,
  Trash2,
  Type,
  Undo2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
  Minus,
} from 'lucide-react';
import {
  buildSamplePdf,
  destroyPdfDocument,
  detectBlankPages,
  detectContentBounds,
  detectVerticalGaps,
  downloadBytes,
  exportEditedPdf,
  extractAllTextFromPdf,
  extractPageTextItems,
  formatBytes,
  loadPdfDocument,
  renderPageToCanvas,
  sampleBackgroundColor,
  type LoadedPdfDoc,
} from '../lib/pdfEngine';
import type {
  CropRect,
  EditorOverlayObject,
  EditorToolMode,
  PageState,
  TextEditOverride,
  TextItemBox,
  VerticalGapBand,
} from '../lib/types';
import { getFontCssFamily } from '../lib/fontCatalog';
import { SignatureModal } from './SignatureModal';
import { PdfBytesPreview } from './PdfBytesPreview';
import { FontPicker } from './FontPicker';

interface PdfEditorStudioProps {
  initialFile?: { name: string; bytes: Uint8Array } | null;
  initialMode?: EditorToolMode;
  initialRightTab?: 'tool' | 'markup' | 'ai';
  onBack: () => void;
}

interface EditorSnapshot {
  pages: PageState[];
  textEdits: TextEditOverride[];
  overlays: EditorOverlayObject[];
}

const STAMP_PRESETS = ['APPROVED', 'CONFIDENTIAL', 'DRAFT', 'FINAL', 'PAID', 'URGENT', 'COPY'];

export function PdfEditorStudio({
  initialFile,
  initialMode = 'edit-text',
  initialRightTab = 'tool',
  onBack,
}: PdfEditorStudioProps) {
  const [sourceBytes, setSourceBytes] = useState<Uint8Array | null>(initialFile?.bytes ?? null);
  const [fileName, setFileName] = useState<string>(initialFile?.name ?? 'document.pdf');
  const [pdfDoc, setPdfDoc] = useState<LoadedPdfDoc | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [previewingOutput, setPreviewingOutput] = useState(false);
  const [previewOutputBytes, setPreviewOutputBytes] = useState<Uint8Array | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const [pages, setPages] = useState<PageState[]>([]);
  const [activePageIdx, setActivePageIdx] = useState(0); // index inside active (non-deleted) list
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const [blankSet, setBlankSet] = useState<Set<number>>(new Set());

  const [mode, setMode] = useState<EditorToolMode>(initialMode);
  const [rightTab, setRightTab] = useState<'tool' | 'markup' | 'ai'>(initialRightTab);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(initialRightTab === 'ai');
  const [zoom, setZoom] = useState(1.1);
  const [showGrid, setShowGrid] = useState(false);

  // Page render state
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [pageDims, setPageDims] = useState({ widthPt: 612, heightPt: 792, pxW: 612, pxH: 792 });
  const renderCacheCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Real PDF Text Edit state
  const [textItems, setTextItems] = useState<TextItemBox[]>([]);
  const [textEdits, setTextEdits] = useState<TextEditOverride[]>([]);
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [findCaseSensitive, setFindCaseSensitive] = useState(false);

  // Remove Empty Space state
  const [spaceMode, setSpaceMode] = useState<'gaps' | 'margins' | 'blank' | 'crop'>('gaps');
  const [sensitivity, setSensitivity] = useState(245);
  const [minGapPx, setMinGapPx] = useState(36);
  const [gapKeepPaddingPt, setGapKeepPaddingPt] = useState(14);
  const [trimPaddingPt, setTrimPaddingPt] = useState(18);
  const [gapBands, setGapBands] = useState<VerticalGapBand[]>([]);
  const [applyGapCollapse, setApplyGapCollapse] = useState(false);
  const [applyAutoTrim, setApplyAutoTrim] = useState(false);
  const [scanningSpace, setScanningSpace] = useState(false);
  const [blankReport, setBlankReport] = useState<Array<{ pageIndex: number; whiteRatio: number; isBlank: boolean }>>([]);

  // Overlays & annotations
  const [overlays, setOverlays] = useState<EditorOverlayObject[]>([]);
  const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(null);
  const [strokeColor, setStrokeColor] = useState('#4f46e5');
  const [fillColor, setFillColor] = useState('transparent');
  const [strokeWidth, setStrokeWidth] = useState(2.2);
  const [fontSizePt, setFontSizePt] = useState(13);
  const [overlayFontFamily, setOverlayFontFamily] = useState('helvetica');
  const [stampText, setStampText] = useState('APPROVED');
  const [rasterizeSafeRedactions, setRasterizeSafeRedactions] = useState(true);
  const [signatureOpen, setSignatureOpen] = useState(false);

  // Document-wide markup
  const [watermark, setWatermark] = useState({
    enabled: false,
    text: 'CONFIDENTIAL',
    opacity: 0.14,
    fontSize: 52,
    angle: -42,
    color: '#4f46e5',
    tiled: false,
    fontFamily: 'helvetica',
  });
  const [pageNumbers, setPageNumbers] = useState({
    enabled: false,
    position: 'bottom-right' as 'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-right',
    format: 'Page {page} of {total}',
    startAt: 1,
    fontSize: 9,
    fontFamily: 'helvetica',
  });
  const [headerFooter, setHeaderFooter] = useState({
    enabled: false,
    headerLeft: '',
    headerRight: '',
    footerLeft: '',
    footerRight: '',
    fontFamily: 'helvetica',
    fontSize: 8.5,
  });

  // Undo / Redo
  const [history, setHistory] = useState<EditorSnapshot[]>([]);
  const [future, setFuture] = useState<EditorSnapshot[]>([]);

  // Interactive drag state
  const [drawingObj, setDrawingObj] = useState<EditorOverlayObject | null>(null);
  const [draftCrop, setDraftCrop] = useState<CropRect | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; mode: 'draw' | 'move' | 'crop'; origX?: number; origY?: number } | null>(null);

  // AI Assistant chat state
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMessages, setAiMessages] = useState<
    Array<{ id: string; role: 'user' | 'assistant'; text: string; action?: string }>
  >([]);
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiLang, setAiLang] = useState('Spanish');
  const [aiTone, setAiTone] = useState('clear, concise executive');
  const [aiCopiedId, setAiCopiedId] = useState<string | null>(null);
  const extractedTextCacheRef = useRef<string | null>(null);

  // Smart Suggestions bar state (auto-scans uploaded PDFs locally in ms)
  const [suggestionsDismissed, setSuggestionsDismissed] = useState(false);
  const [lastSuggestionUndo, setLastSuggestionUndo] = useState<{ label: string; undo: () => void } | null>(null);

  const activePages = useMemo(() => pages.filter((p) => !p.deleted), [pages]);
  const currentPage = activePages[activePageIdx] ?? null;

  const pushHistory = useCallback(() => {
    setHistory((prev) => [
      ...prev.slice(-24),
      {
        pages: pages.map((p) => ({ ...p })),
        textEdits: textEdits.map((e) => ({ ...e })),
        overlays: overlays.map((o) => ({ ...o })),
      },
    ]);
    setFuture([]);
  }, [pages, textEdits, overlays]);

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (!prev.length) return prev;
      const last = prev[prev.length - 1];
      setFuture((f) => [
        {
          pages: pages.map((p) => ({ ...p })),
          textEdits: textEdits.map((e) => ({ ...e })),
          overlays: overlays.map((o) => ({ ...o })),
        },
        ...f.slice(0, 24),
      ]);
      setPages(last.pages);
      setTextEdits(last.textEdits);
      setOverlays(last.overlays);
      return prev.slice(0, -1);
    });
  }, [pages, textEdits, overlays]);

  const handleRedo = useCallback(() => {
    setFuture((prev) => {
      if (!prev.length) return prev;
      const next = prev[0];
      setHistory((h) => [
        ...h.slice(-24),
        {
          pages: pages.map((p) => ({ ...p })),
          textEdits: textEdits.map((e) => ({ ...e })),
          overlays: overlays.map((o) => ({ ...o })),
        },
      ]);
      setPages(next.pages);
      setTextEdits(next.textEdits);
      setOverlays(next.overlays);
      return prev.slice(1);
    });
  }, [pages, textEdits, overlays]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedOverlayId) {
          pushHistory();
          setOverlays((prev) => prev.filter((o) => o.id !== selectedOverlayId));
          setSelectedOverlayId(null);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleUndo, handleRedo, selectedOverlayId, pushHistory]);

  const showToast = (msg: string) => {
    setStatusNote(msg);
    setTimeout(() => setStatusNote((cur) => (cur === msg ? null : cur)), 3200);
  };

  // Load PDF bytes whenever sourceBytes changes
  useEffect(() => {
    if (!sourceBytes) return;
    let cancelled = false;
    let loaded: LoadedPdfDoc | null = null;
    (async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        loaded = await loadPdfDocument(sourceBytes);
        if (cancelled) {
          void destroyPdfDocument(loaded);
          return;
        }
        setPdfDoc(loaded);
        const initPages: PageState[] = [];
        const thumbs: Record<string, string> = {};
        for (let i = 0; i < loaded.numPages; i++) {
          const p = await loaded.getPage(i + 1);
          const vp = p.getViewport({ scale: 1 });
          const id = `pg-${i}`;
          initPages.push({
            id,
            sourcePageIndex: i,
            rotation: 0,
            widthPt: vp.width,
            heightPt: vp.height,
          });
          const { canvas } = await renderPageToCanvas(loaded, i, 0.28);
          thumbs[id] = canvas.toDataURL('image/jpeg', 0.75);
        }
        if (cancelled) return;
        extractedTextCacheRef.current = null;
        setSuggestionsDismissed(false);
        setLastSuggestionUndo(null);
        setPages(initPages);
        setThumbnails(thumbs);
        setActivePageIdx(0);
        setTextEdits([]);
        setOverlays([]);
        setGapBands([]);
        setApplyGapCollapse(false);
        setApplyAutoTrim(false);
        setBlankReport([]);
        setBlankSet(new Set());
        setHistory([]);
        setFuture([]);

        // Auto-fit zoom neatly on mobile phones & narrow viewports
        if (typeof window !== 'undefined' && window.innerWidth < 768 && initPages[0]) {
          const fit = (window.innerWidth - 32) / initPages[0].widthPt;
          setZoom(Math.max(0.45, Math.min(1.0, Math.round(fit * 100) / 100)));
        }

        // Fast local scan for suggestions (empty vertical gaps on page 1 + blank sheets)
        try {
          const firstRendered = await renderPageToCanvas(loaded, 0, 0.9, 0);
          if (!cancelled) {
            const firstGaps = detectVerticalGaps(firstRendered.canvas, 0, firstRendered.heightPt, sensitivity, minGapPx);
            const firstBounds = detectContentBounds(firstRendered.canvas, sensitivity);
            setGapBands(firstGaps);
            setPages((prev) =>
              prev.map((p, idx) => (idx === 0 ? { ...p, autoTrimBounds: firstBounds } : p))
            );
          }
          const blankRep = await detectBlankPages(sourceBytes, 0.992);
          if (!cancelled) {
            setBlankReport(blankRep);
            setBlankSet(new Set(blankRep.filter((r) => r.isBlank).map((r) => r.pageIndex)));
          }
        } catch {
          // Non-fatal; manual scan controls remain available
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to open PDF file.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      if (loaded) void destroyPdfDocument(loaded);
    };
  }, [sourceBytes]);

  // Render active page + extract real text items
  useEffect(() => {
    if (!pdfDoc || !currentPage) return;
    let cancelled = false;
    (async () => {
      if (currentPage.sourcePageIndex === null) {
        const c = displayCanvasRef.current;
        if (!c) return;
        const w = Math.round(currentPage.widthPt * 1.4);
        const h = Math.round(currentPage.heightPt * 1.4);
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
        }
        setPageDims({ widthPt: currentPage.widthPt, heightPt: currentPage.heightPt, pxW: w, pxH: h });
        setTextItems([]);
        return;
      }

      const rendered = await renderPageToCanvas(pdfDoc, currentPage.sourcePageIndex, 1.5, currentPage.rotation);
      if (cancelled) return;
      renderCacheCanvasRef.current = rendered.canvas;
      const target = displayCanvasRef.current;
      if (target) {
        target.width = rendered.width;
        target.height = rendered.height;
        const ctx = target.getContext('2d');
        ctx?.drawImage(rendered.canvas, 0, 0);
      }
      setPageDims({
        widthPt: rendered.widthPt,
        heightPt: rendered.heightPt,
        pxW: rendered.width,
        pxH: rendered.height,
      });

      const extracted = await extractPageTextItems(pdfDoc, currentPage.sourcePageIndex, currentPage.rotation);
      if (!cancelled) {
        setTextItems(extracted);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, currentPage?.id, currentPage?.rotation, currentPage?.sourcePageIndex]);

  const handleFileUpload = async (file?: File) => {
    if (!file) return;
    const arr = new Uint8Array(await file.arrayBuffer());
    setFileName(file.name);
    setSourceBytes(arr);
  };

  const handleLoadSample = async () => {
    setLoading(true);
    try {
      const sample = await buildSamplePdf();
      setFileName('paperline_works_guide.pdf');
      setSourceBytes(sample);
      showToast('Loaded Paperline Works sample guide with About, Features, editable text, and a blank page.');
    } finally {
      setLoading(false);
    }
  };

  const scanCurrentPageSpace = useCallback(async () => {
    if (!pdfDoc || !currentPage || currentPage.sourcePageIndex === null) return;
    setScanningSpace(true);
    try {
      const rendered = await renderPageToCanvas(pdfDoc, currentPage.sourcePageIndex, 1.2, currentPage.rotation);
      const bands = detectVerticalGaps(
        rendered.canvas,
        currentPage.sourcePageIndex,
        rendered.heightPt,
        sensitivity,
        minGapPx
      );
      const bounds = detectContentBounds(rendered.canvas, sensitivity);
      setGapBands((prev) => [
        ...prev.filter((g) => g.pageIndex !== currentPage.sourcePageIndex),
        ...bands,
      ]);
      setPages((prev) =>
        prev.map((p) => (p.id === currentPage.id ? { ...p, autoTrimBounds: bounds } : p))
      );
      const totalSaved = bands.reduce((a, b) => a + b.heightPt, 0);
      showToast(
        bands.length
          ? `Found ${bands.length} empty gap${bands.length === 1 ? '' : 's'} (~${totalSaved}pt) on page ${activePageIdx + 1}.`
          : `No vertical gaps taller than ${minGapPx}px found on this page.`
      );
    } finally {
      setScanningSpace(false);
    }
  }, [pdfDoc, currentPage, sensitivity, minGapPx, activePageIdx]);

  const scanAllPagesSpace = async () => {
    if (!pdfDoc) return;
    setScanningSpace(true);
    try {
      const nextBands: VerticalGapBand[] = [];
      const boundsMap = new Map<number, CropRect>();
      for (const p of activePages) {
        if (p.sourcePageIndex === null) continue;
        const rendered = await renderPageToCanvas(pdfDoc, p.sourcePageIndex, 1.0, p.rotation);
        nextBands.push(...detectVerticalGaps(rendered.canvas, p.sourcePageIndex, rendered.heightPt, sensitivity, minGapPx));
        boundsMap.set(p.sourcePageIndex, detectContentBounds(rendered.canvas, sensitivity));
      }
      setGapBands(nextBands);
      setPages((prev) =>
        prev.map((p) =>
          p.sourcePageIndex !== null && boundsMap.has(p.sourcePageIndex)
            ? { ...p, autoTrimBounds: boundsMap.get(p.sourcePageIndex) }
            : p
        )
      );
      setApplyGapCollapse(nextBands.length > 0);
      setApplyAutoTrim(true);
      showToast(`Scanned all pages: ${nextBands.length} empty bands & margin bounds ready to remove.`);
    } finally {
      setScanningSpace(false);
    }
  };

  const scanBlankPagesNow = async () => {
    if (!sourceBytes) return;
    setScanningSpace(true);
    try {
      const report = await detectBlankPages(sourceBytes, 0.992);
      setBlankReport(report);
      const set = new Set(report.filter((r) => r.isBlank).map((r) => r.pageIndex));
      setBlankSet(set);
      showToast(
        set.size > 0
          ? `Detected ${set.size} blank page${set.size === 1 ? '' : 's'}. Ready to delete.`
          : 'No blank pages detected in this document.'
      );
    } finally {
      setScanningSpace(false);
    }
  };

  const deleteDetectedBlankPages = () => {
    if (blankSet.size === 0) return;
    const remaining = activePages.filter((p) => p.sourcePageIndex === null || !blankSet.has(p.sourcePageIndex));
    if (remaining.length === 0) {
      showToast('Cannot delete every page in the document.');
      return;
    }
    pushHistory();
    setPages((prev) =>
      prev.map((p) =>
        p.sourcePageIndex !== null && blankSet.has(p.sourcePageIndex) ? { ...p, deleted: true } : p
      )
    );
    setActivePageIdx(0);
    setBlankSet(new Set());
    showToast('Deleted blank pages cleanly.');
  };

  // Start editing an existing text line (samples real background color!)
  const beginEditTextItem = (item: TextItemBox) => {
    setSelectedTextId(item.id);
    setSelectedOverlayId(null);
    const existing = textEdits.find((e) => e.id === item.id);
    if (!existing) {
      const bg = renderCacheCanvasRef.current
        ? sampleBackgroundColor(renderCacheCanvasRef.current, item)
        : '#ffffff';
      pushHistory();
      setTextEdits((prev) => [
        ...prev,
        {
          id: item.id,
          pageIndex: item.pageIndex,
          originalText: item.text,
          newText: item.text,
          xNorm: item.xNorm,
          yNorm: item.yNorm,
          wNorm: item.wNorm,
          hNorm: item.hNorm,
          fontSizePt: item.fontSizePt,
          fontFamily: item.fontFamily,
          bold: item.bold,
          italic: item.italic,
          color: '#0f172a',
          bgColor: bg,
          align: 'left',
        },
      ]);
    }
  };

  const updateSelectedTextEdit = (patch: Partial<TextEditOverride>) => {
    if (!selectedTextId) return;
    setTextEdits((prev) => prev.map((e) => (e.id === selectedTextId ? { ...e, ...patch } : e)));
  };

  const revertTextEdit = (id: string) => {
    pushHistory();
    setTextEdits((prev) => prev.filter((e) => e.id !== id));
    if (selectedTextId === id) setSelectedTextId(null);
  };

  const handleFindReplaceAll = async () => {
    if (!pdfDoc || !findQuery.trim()) return;
    const regex = new RegExp(
      findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      findCaseSensitive ? 'g' : 'gi'
    );
    pushHistory();
    const additions: TextEditOverride[] = [];
    let matchCount = 0;

    for (const p of activePages) {
      if (p.sourcePageIndex === null) continue;
      const items = await extractPageTextItems(pdfDoc, p.sourcePageIndex, p.rotation);
      const hits = items.filter((it) => {
        regex.lastIndex = 0;
        return regex.test(it.text);
      });
      if (!hits.length) continue;
      const rendered = await renderPageToCanvas(pdfDoc, p.sourcePageIndex, 1.0, p.rotation);
      for (const hit of hits) {
        const prevEdit = textEdits.find((e) => e.id === hit.id);
        const baseText = prevEdit ? prevEdit.newText : hit.text;
        regex.lastIndex = 0;
        const m = baseText.match(regex);
        if (!m) continue;
        matchCount += m.length;
        const nextText = baseText.replace(regex, replaceQuery);
        additions.push({
          id: hit.id,
          pageIndex: hit.pageIndex,
          originalText: hit.text,
          newText: nextText,
          xNorm: hit.xNorm,
          yNorm: hit.yNorm,
          wNorm: hit.wNorm,
          hNorm: hit.hNorm,
          fontSizePt: prevEdit?.fontSizePt ?? hit.fontSizePt,
          fontFamily: prevEdit?.fontFamily ?? hit.fontFamily,
          bold: prevEdit?.bold ?? hit.bold,
          italic: prevEdit?.italic ?? hit.italic,
          color: prevEdit?.color ?? '#0f172a',
          bgColor: prevEdit?.bgColor ?? sampleBackgroundColor(rendered.canvas, hit),
          align: prevEdit?.align ?? 'left',
        });
      }
    }

    if (!additions.length) {
      showToast(`No matches found for "${findQuery}".`);
      return;
    }

    setTextEdits((prev) => {
      const map = new Map(prev.map((e) => [e.id, e]));
      additions.forEach((a) => map.set(a.id, a));
      return Array.from(map.values());
    });
    showToast(`Replaced ${matchCount} occurrence${matchCount === 1 ? '' : 's'} across the PDF.`);
  };

  // Page list operations
  const rotatePage = (pageId: string, delta: number) => {
    pushHistory();
    setPages((prev) => prev.map((p) => (p.id === pageId ? { ...p, rotation: (p.rotation + delta + 360) % 360 } : p)));
  };

  const duplicatePage = (pageId: string) => {
    const idx = pages.findIndex((p) => p.id === pageId);
    if (idx === -1) return;
    pushHistory();
    const copy: PageState = { ...pages[idx], id: `pg-dup-${Date.now()}` };
    if (thumbnails[pageId]) {
      setThumbnails((t) => ({ ...t, [copy.id]: thumbnails[pageId] }));
    }
    setPages((prev) => [...prev.slice(0, idx + 1), copy, ...prev.slice(idx + 1)]);
    const activeSourceIdx = activePages.findIndex((p) => p.id === pageId);
    setOverlays((prev) => [
      ...prev,
      ...prev
        .filter((o) => (o.pageId ? o.pageId === pageId : o.pageIndex === activeSourceIdx))
        .map((o, i) => ({
          ...o,
          id: `${o.id}-dup-${Date.now()}-${i}`,
          pageId: copy.id,
          pageIndex: activeSourceIdx + 1,
        })),
    ]);
    showToast('Duplicated page.');
  };

  const addBlankPage = () => {
    pushHistory();
    const blank: PageState = {
      id: `pg-blank-${Date.now()}`,
      sourcePageIndex: null,
      rotation: 0,
      widthPt: 612,
      heightPt: 792,
    };
    setPages((prev) => [...prev, blank]);
    setActivePageIdx(activePages.length);
    showToast('Added blank page.');
  };

  const deletePage = (pageId: string) => {
    if (activePages.length <= 1) {
      showToast('A PDF must have at least 1 page.');
      return;
    }
    pushHistory();
    setPages((prev) => prev.map((p) => (p.id === pageId ? { ...p, deleted: true } : p)));
    setActivePageIdx((cur) => Math.max(0, Math.min(cur, activePages.length - 2)));
  };

  const movePage = (pageId: string, dir: -1 | 1) => {
    const activeIdx = activePages.findIndex((p) => p.id === pageId);
    const targetIdx = activeIdx + dir;
    if (activeIdx === -1 || targetIdx < 0 || targetIdx >= activePages.length) return;
    const swapId = activePages[targetIdx].id;
    pushHistory();
    setPages((prev) => {
      const next = [...prev];
      const i1 = next.findIndex((p) => p.id === pageId);
      const i2 = next.findIndex((p) => p.id === swapId);
      [next[i1], next[i2]] = [next[i2], next[i1]];
      return next;
    });
    setActivePageIdx(targetIdx);
  };

  // Stage pointer handlers for annotations, shapes, redactions, manual crop
  const getNormPt = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode === 'select' || mode === 'edit-text') return;
    const pt = getNormPt(e);

    if (mode === 'remove-space' && spaceMode === 'crop') {
      dragStartRef.current = { x: pt.x, y: pt.y, mode: 'crop' };
      setDraftCrop({ x: pt.x, y: pt.y, w: 0.01, h: 0.01 });
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    if (mode === 'remove-space') return;

    if (mode === 'add-text') {
      pushHistory();
      const obj: EditorOverlayObject = {
        id: `ov-${Date.now()}`,
        pageIndex: activePageIdx,
        pageId: currentPage?.id,
        kind: 'text',
        xNorm: Math.max(0.02, pt.x - 0.02),
        yNorm: Math.max(0.02, pt.y - 0.02),
        wNorm: 0.28,
        hNorm: 0.06,
        text: 'New text block',
        color: strokeColor,
        fontSizePt,
        fontFamily: overlayFontFamily,
        fillColor: 'transparent',
      };
      setOverlays((prev) => [...prev, obj]);
      setSelectedOverlayId(obj.id);
      setMode('select');
      return;
    }

    if (mode === 'stamp') {
      pushHistory();
      const obj: EditorOverlayObject = {
        id: `ov-${Date.now()}`,
        pageIndex: activePageIdx,
        pageId: currentPage?.id,
        kind: 'stamp',
        xNorm: Math.max(0.02, pt.x - 0.11),
        yNorm: Math.max(0.02, pt.y - 0.03),
        wNorm: 0.22,
        hNorm: 0.06,
        text: stampText,
        color: strokeColor,
        fontSizePt: 13,
        fontFamily: overlayFontFamily,
        opacity: 0.9,
      };
      setOverlays((prev) => [...prev, obj]);
      setSelectedOverlayId(obj.id);
      setMode('select');
      return;
    }

    if (mode === 'note') {
      pushHistory();
      const obj: EditorOverlayObject = {
        id: `ov-${Date.now()}`,
        pageIndex: activePageIdx,
        pageId: currentPage?.id,
        kind: 'note',
        xNorm: Math.max(0.02, pt.x - 0.02),
        yNorm: Math.max(0.02, pt.y - 0.02),
        wNorm: 0.22,
        hNorm: 0.1,
        text: 'Review note',
      };
      setOverlays((prev) => [...prev, obj]);
      setSelectedOverlayId(obj.id);
      setMode('select');
      return;
    }

    if (mode === 'link') {
      pushHistory();
      const obj: EditorOverlayObject = {
        id: `ov-${Date.now()}`,
        pageIndex: activePageIdx,
        pageId: currentPage?.id,
        kind: 'link',
        xNorm: pt.x,
        yNorm: pt.y,
        wNorm: 0.24,
        hNorm: 0.04,
        url: 'https://example.com',
      };
      setOverlays((prev) => [...prev, obj]);
      setSelectedOverlayId(obj.id);
      setMode('select');
      return;
    }

    if (mode === 'form-text') {
      pushHistory();
      const obj: EditorOverlayObject = {
        id: `ov-${Date.now()}`,
        pageIndex: activePageIdx,
        pageId: currentPage?.id,
        kind: 'form-text',
        xNorm: pt.x,
        yNorm: pt.y,
        wNorm: 0.26,
        hNorm: 0.04,
        fieldName: `field_${overlays.length + 1}`,
        text: '',
      };
      setOverlays((prev) => [...prev, obj]);
      setSelectedOverlayId(obj.id);
      setMode('select');
      return;
    }

    if (mode === 'form-check') {
      pushHistory();
      const obj: EditorOverlayObject = {
        id: `ov-${Date.now()}`,
        pageIndex: activePageIdx,
        pageId: currentPage?.id,
        kind: 'form-check',
        xNorm: pt.x,
        yNorm: pt.y,
        wNorm: 0.032,
        hNorm: 0.025,
        fieldName: `check_${overlays.length + 1}`,
        checked: true,
      };
      setOverlays((prev) => [...prev, obj]);
      setSelectedOverlayId(obj.id);
      setMode('select');
      return;
    }

    if (mode === 'signature') {
      setSignatureOpen(true);
      return;
    }

    // Freehand / shapes / whiteout / redact
    const kindMap: Partial<Record<EditorToolMode, EditorOverlayObject['kind']>> = {
      draw: 'path',
      highlight: 'highlight',
      rect: 'rect',
      ellipse: 'ellipse',
      line: 'line',
      arrow: 'arrow',
      whiteout: 'whiteout',
      redact: 'redact',
    };
    const kind = kindMap[mode];
    if (!kind) return;

    dragStartRef.current = { x: pt.x, y: pt.y, mode: 'draw' };
    setDrawingObj({
      id: `ov-${Date.now()}`,
      pageIndex: activePageIdx,
      pageId: currentPage?.id,
      kind,
      xNorm: pt.x,
      yNorm: pt.y,
      wNorm: 0.01,
      hNorm: 0.01,
      color: kind === 'highlight' ? '#FACC15' : kind === 'redact' ? '#000000' : strokeColor,
      fillColor: kind === 'whiteout' ? '#FFFFFF' : kind === 'redact' ? '#000000' : fillColor,
      strokeWidth: kind === 'highlight' ? 14 : strokeWidth,
      opacity: kind === 'highlight' ? 0.36 : 1,
      points: [{ x: pt.x, y: pt.y }],
    });
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const pt = getNormPt(e);
    if (dragStartRef.current.mode === 'crop') {
      const sx = dragStartRef.current.x;
      const sy = dragStartRef.current.y;
      setDraftCrop({
        x: Math.min(sx, pt.x),
        y: Math.min(sy, pt.y),
        w: Math.max(0.02, Math.abs(pt.x - sx)),
        h: Math.max(0.02, Math.abs(pt.y - sy)),
      });
      return;
    }

    if (dragStartRef.current.mode === 'draw' && drawingObj) {
      if (drawingObj.kind === 'path' || drawingObj.kind === 'highlight') {
        setDrawingObj((prev) =>
          prev ? { ...prev, points: [...(prev.points || []), pt] } : null
        );
      } else if (drawingObj.kind === 'line' || drawingObj.kind === 'arrow') {
        setDrawingObj((prev) =>
          prev ? { ...prev, points: [dragStartRef.current!, pt] } : null
        );
      } else {
        const sx = dragStartRef.current.x;
        const sy = dragStartRef.current.y;
        setDrawingObj((prev) =>
          prev
            ? {
                ...prev,
                xNorm: Math.min(sx, pt.x),
                yNorm: Math.min(sy, pt.y),
                wNorm: Math.max(0.015, Math.abs(pt.x - sx)),
                hNorm: Math.max(0.015, Math.abs(pt.y - sy)),
              }
            : null
        );
      }
    }
  };

  const handleStagePointerUp = () => {
    if (!dragStartRef.current) return;
    if (dragStartRef.current.mode === 'crop' && draftCrop && currentPage) {
      pushHistory();
      setPages((prev) =>
        prev.map((p) => (p.id === currentPage.id ? { ...p, manualCrop: draftCrop } : p))
      );
      setDraftCrop(null);
      showToast('Manual crop applied to this page (applied on export).');
    } else if (drawingObj) {
      pushHistory();
      setOverlays((prev) => [...prev, drawingObj]);
      setSelectedOverlayId(drawingObj.id);
      setDrawingObj(null);
    }
    dragStartRef.current = null;
  };

  const handleOverlayImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        pushHistory();
        const obj: EditorOverlayObject = {
          id: `ov-img-${Date.now()}`,
          pageIndex: activePageIdx,
          pageId: currentPage?.id,
          kind: 'image',
          xNorm: 0.25,
          yNorm: 0.25,
          wNorm: 0.28,
          hNorm: 0.2,
          imageDataUrl: reader.result,
          opacity: 1,
        };
        setOverlays((prev) => [...prev, obj]);
        setSelectedOverlayId(obj.id);
        setMode('select');
      }
    };
    reader.readAsDataURL(file);
  };

  const buildCurrentOutputBytes = async (): Promise<Uint8Array | null> => {
    if (!sourceBytes) return null;
    return exportEditedPdf({
      sourceBytes,
      pages,
      textEdits,
      overlays,
      gapBands,
      applyGapCollapse,
      gapKeepPaddingPt,
      applyAutoTrim,
      autoTrimPaddingPt: trimPaddingPt,
      watermark,
      pageNumbers,
      headerFooter,
      rasterizeSafeRedactions,
    });
  };

  const handlePreviewOutput = async () => {
    if (!sourceBytes) return;
    setPreviewingOutput(true);
    setErrorMsg(null);
    try {
      const outBytes = await buildCurrentOutputBytes();
      if (outBytes) setPreviewOutputBytes(outBytes);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Preview generation failed.');
    } finally {
      setPreviewingOutput(false);
    }
  };

  const handleExport = async () => {
    if (!sourceBytes) return;
    setExporting(true);
    setErrorMsg(null);
    try {
      const outBytes = await buildCurrentOutputBytes();
      if (!outBytes) return;
      const outName = fileName.toLowerCase().endsWith('.pdf')
        ? fileName.replace(/\.pdf$/i, '_edited.pdf')
        : `${fileName}_edited.pdf`;
      downloadBytes(outBytes, outName);
      showToast(`Exported ${outName} (${formatBytes(outBytes.byteLength)})`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(false);
    }
  };

  const runAiHelper = async (
    action: 'summarize' | 'rename' | 'extract_entities' | 'rewrite' | 'suggest_edits' | 'qa' | 'translate'
  ) => {
    if (!sourceBytes) return;
    const labelMap: Record<typeof action, string> = {
      summarize: 'Summarize this PDF',
      rename: 'Suggest clean filenames',
      extract_entities: 'Extract dates, names, amounts & IDs',
      rewrite: `Rewrite key text (${aiTone} tone)`,
      suggest_edits: 'Proofread and suggest Find → Replace edits',
      translate: `Translate document into ${aiLang || 'English'}`,
      qa: aiQuestion.trim() || 'What is this document about?',
    };
    const userMsgId = `u-${Date.now()}`;
    setAiMessages((prev) => [...prev, { id: userMsgId, role: 'user', text: labelMap[action], action }]);
    if (action === 'qa') setAiQuestion('');
    setAiBusy(true);
    setErrorMsg(null);
    try {
      let joined = extractedTextCacheRef.current;
      if (joined === null) {
        const extracted = await extractAllTextFromPdf(sourceBytes);
        joined = extracted.map((p) => `[Page ${p.page}]\n${p.text}`).join('\n\n').trim();
        extractedTextCacheRef.current = joined;
      }
      if (!joined) {
        setAiMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: 'No selectable text was found in this PDF to analyze. Scanned image-only pages require text layers before AI analysis.',
          },
        ]);
        return;
      }
      const res = await fetch('/api/ai/analyze-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          text: joined,
          fileName,
          question: action === 'qa' ? labelMap.qa : aiQuestion,
          targetLanguage: aiLang,
          tone: aiTone,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI request failed.');
      setAiMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: data.result || 'No output returned.', action },
      ]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to run AI assist.';
      setErrorMsg(message);
      setAiMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: `Error: ${message}` },
      ]);
    } finally {
      setAiBusy(false);
    }
  };

  const selectedTextEdit = textEdits.find((e) => e.id === selectedTextId) ?? null;
  const selectedOverlay = overlays.find((o) => o.id === selectedOverlayId) ?? null;
  const currentPageGaps = gapBands.filter((g) => g.pageIndex === currentPage?.sourcePageIndex);
  const currentPageEdits = textEdits.filter((e) => e.pageIndex === currentPage?.sourcePageIndex);
  const currentPageOverlays = overlays.filter((o) =>
    o.pageId ? o.pageId === currentPage?.id : o.pageIndex === activePageIdx
  );
  const displayWidthPx = Math.round(pageDims.widthPt * zoom);
  const displayHeightPx = Math.round(pageDims.heightPt * zoom);

  // Detect sensitive data (phone, email, address/postal, SSN/ID/card) locally on the active page
  const sensitiveMatches = useMemo(() => {
    const phoneRe = /(?:\+?\d[\d\s().-]{7,}\d)/;
    const emailRe = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
    const addrRe =
      /\b(?:\d{1,5}\s+[A-Za-z0-9.\s]+(?:Street|St\.|Avenue|Ave\.?|Road|Rd\.?|Boulevard|Blvd\.?|Lane|Ln\.?|Drive|Dr\.?|Suite|Ste\.?)|ZIP\s*:?\s*\d{5}|PIN\s*:?\s*\d{6})\b/i;
    const idRe = /\b(?:\d{3}[-\s]\d{2}[-\s]\d{4}|\d{4}[-\s]\d{4}[-\s]\d{4}(?:[-\s]\d{4})?)\b/;

    return textItems.filter((it) => {
      const t = it.text || '';
      const alreadyRedacted = overlays.some(
        (ov) =>
          (ov.pageId ? ov.pageId === currentPage?.id : ov.pageIndex === activePageIdx) &&
          ov.kind === 'redact' &&
          Math.abs(ov.xNorm - it.xNorm) < 0.015 &&
          Math.abs(ov.yNorm - it.yNorm) < 0.015
      );
      if (alreadyRedacted) return false;
      return phoneRe.test(t) || emailRe.test(t) || addrRe.test(t) || idRe.test(t);
    });
  }, [textItems, overlays, activePageIdx, currentPage?.id]);

  // Detect DRAFT or outdated year text items for quick replace suggestion
  const draftMatches = useMemo(
    () => textItems.filter((it) => /\bDRAFT\b/i.test(it.text) && !textEdits.some((e) => e.id === it.id)),
    [textItems, textEdits]
  );
  const oldYearMatches = useMemo(
    () => textItems.filter((it) => /\b202[0-4]\b/.test(it.text) && !textEdits.some((e) => e.id === it.id)),
    [textItems, textEdits]
  );

  const applyHideSensitiveData = () => {
    if (!sensitiveMatches.length) return;
    const prevOverlays = overlays.map((o) => ({ ...o }));
    const prevRaster = rasterizeSafeRedactions;
    pushHistory();
    const newRedacts: EditorOverlayObject[] = sensitiveMatches.map((it, idx) => ({
      id: `ov-redact-auto-${Date.now()}-${idx}`,
      pageIndex: activePageIdx,
      pageId: currentPage?.id,
      kind: 'redact',
      xNorm: Math.max(0, it.xNorm - 0.004),
      yNorm: Math.max(0, it.yNorm - 0.003),
      wNorm: Math.min(1, it.wNorm + 0.008),
      hNorm: Math.min(1, it.hNorm + 0.006),
      color: '#000000',
      fillColor: '#000000',
      opacity: 1,
    }));
    setOverlays((prev) => [...prev, ...newRedacts]);
    setRasterizeSafeRedactions(true);
    setLastSuggestionUndo({
      label: `Hid ${newRedacts.length} sensitive item${newRedacts.length === 1 ? '' : 's'}`,
      undo: () => {
        setOverlays(prevOverlays);
        setRasterizeSafeRedactions(prevRaster);
        setLastSuggestionUndo(null);
        showToast('Restored hidden sensitive data.');
      },
    });
    showToast(`Hidden ${newRedacts.length} sensitive item${newRedacts.length === 1 ? '' : 's'}. Click Undo to restore.`);
  };

  const applyQuickRemoveSpace = async () => {
    const prevCollapse = applyGapCollapse;
    const prevTrim = applyAutoTrim;
    const prevGaps = gapBands.map((g) => ({ ...g }));
    if (gapBands.length === 0) {
      await scanAllPagesSpace();
    } else {
      setApplyGapCollapse(true);
      setApplyAutoTrim(true);
    }
    setMode('remove-space');
    setRightTab('tool');
    setLastSuggestionUndo({
      label: 'Empty space removal turned on',
      undo: () => {
        setApplyGapCollapse(prevCollapse);
        setApplyAutoTrim(prevTrim);
        setGapBands(prevGaps);
        setLastSuggestionUndo(null);
        showToast('Reverted empty space removal.');
      },
    });
    showToast('Empty space removal enabled. Export or adjust sliders anytime.');
  };

  const applyQuickDeleteBlanks = () => {
    if (blankSet.size === 0) return;
    const prevPages = pages.map((p) => ({ ...p }));
    const prevBlankSet = new Set(blankSet);
    const count = blankSet.size;
    deleteDetectedBlankPages();
    setLastSuggestionUndo({
      label: `Deleted ${count} blank page${count === 1 ? '' : 's'}`,
      undo: () => {
        setPages(prevPages);
        setBlankSet(prevBlankSet);
        setLastSuggestionUndo(null);
        showToast('Restored deleted blank pages.');
      },
    });
  };

  const applyQuickReplaceDraft = () => {
    if (!draftMatches.length) {
      setMode('edit-text');
      setRightTab('tool');
      setFindQuery('2024');
      setReplaceQuery('2025');
      return;
    }
    const prevEdits = textEdits.map((e) => ({ ...e }));
    pushHistory();
    const added: TextEditOverride[] = draftMatches.map((item) => ({
      id: item.id,
      pageIndex: item.pageIndex,
      originalText: item.text,
      newText: item.text.replace(/\bDRAFT\b/gi, 'FINAL'),
      xNorm: item.xNorm,
      yNorm: item.yNorm,
      wNorm: item.wNorm,
      hNorm: item.hNorm,
      fontSizePt: item.fontSizePt,
      fontFamily: item.fontFamily,
      bold: item.bold,
      italic: item.italic,
      color: '#0f172a',
      bgColor: renderCacheCanvasRef.current
        ? sampleBackgroundColor(renderCacheCanvasRef.current, item)
        : '#ffffff',
      align: 'left',
    }));
    setTextEdits((prev) => [...prev, ...added]);
    setLastSuggestionUndo({
      label: `Replaced DRAFT → FINAL (${added.length})`,
      undo: () => {
        setTextEdits(prevEdits);
        setLastSuggestionUndo(null);
        showToast('Reverted DRAFT text replacements.');
      },
    });
    showToast(`Replaced DRAFT with FINAL in ${added.length} place${added.length === 1 ? '' : 's'}.`);
  };

  const smartSuggestions = useMemo(() => {
    const list: Array<{
      id: string;
      label: string;
      detail: string;
      icon: React.ComponentType<{ className?: string }>;
      accent: 'rose' | 'indigo' | 'amber' | 'violet';
      onClick: () => void;
    }> = [];

    if (sensitiveMatches.length > 0) {
      list.push({
        id: 'hide-sensitive',
        label: `Hide Sensitive Data (${sensitiveMatches.length})`,
        detail: 'Phone, email, address or ID',
        icon: ShieldAlert,
        accent: 'rose',
        onClick: applyHideSensitiveData,
      });
    }

    if (currentPageGaps.length > 0 && !applyGapCollapse) {
      list.push({
        id: 'remove-space',
        label: `Remove Empty Space (${currentPageGaps.length})`,
        detail: 'Collapse blank gaps & margins',
        icon: Scissors,
        accent: 'indigo',
        onClick: () => void applyQuickRemoveSpace(),
      });
    } else if (!applyGapCollapse && !applyAutoTrim) {
      list.push({
        id: 'scan-space',
        label: 'Trim Empty Margins',
        detail: 'Clean whitespace automatically',
        icon: Crop,
        accent: 'indigo',
        onClick: () => void applyQuickRemoveSpace(),
      });
    }

    if (blankSet.size > 0) {
      list.push({
        id: 'delete-blanks',
        label: `Delete Blank Pages (${blankSet.size})`,
        detail: 'Remove empty sheets',
        icon: Trash2,
        accent: 'amber',
        onClick: applyQuickDeleteBlanks,
      });
    }

    if (draftMatches.length > 0) {
      list.push({
        id: 'replace-draft',
        label: `Replace DRAFT → FINAL (${draftMatches.length})`,
        detail: 'Update document status text',
        icon: TextCursorInput,
        accent: 'violet',
        onClick: applyQuickReplaceDraft,
      });
    } else if (oldYearMatches.length > 0) {
      list.push({
        id: 'update-year',
        label: `Update Old Year (${oldYearMatches.length})`,
        detail: 'Open Find & Replace',
        icon: TextCursorInput,
        accent: 'violet',
        onClick: applyQuickReplaceDraft,
      });
    }

    if (list.length < 3) {
      list.push({
        id: 'ai-summary',
        label: 'Summarize with AI',
        detail: 'Quick executive takeaways',
        icon: Sparkles,
        accent: 'violet',
        onClick: () => {
          setRightTab('ai');
          setMobileInspectorOpen(true);
          void runAiHelper('summarize');
        },
      });
    }

    return list.slice(0, 4);
  }, [
    sensitiveMatches.length,
    currentPageGaps.length,
    applyGapCollapse,
    applyAutoTrim,
    blankSet.size,
    draftMatches.length,
    oldYearMatches.length,
    overlays,
    textEdits,
    gapBands,
  ]);

  // Empty state when no file loaded
  if (!sourceBytes) {
    return (
      <div className="relative min-h-[calc(100vh-64px)] flex flex-col items-center justify-center p-6 drafting-grid bg-[#f4f6fb] dark:bg-[#101230]">
        <div className="w-full max-w-2xl bg-white dark:bg-[#171a42] border border-[#e2e8f0] dark:border-indigo-400/20 rounded-2xl p-8 sm:p-12 text-center shadow-[0_16px_48px_-20px_rgba(15,23,42,0.1)]">
          <p className="text-xs font-medium text-[#4f46e5] dark:text-[#818cf8] mb-3">
            AI PDF Editor Studio
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight mb-3 text-[#0F172A] dark:text-[#F1F5F9] text-balance">
            Open any PDF to edit text, clean space, and chat with AI
          </h1>
          <p className="text-sm sm:text-base text-[#566175] dark:text-[#a5b4fc] max-w-lg mx-auto mb-8 leading-relaxed">
            Modify existing text directly in place, collapse blank vertical gaps, trim wide margins, sign, redact, annotate, and run AI summaries or Q&A locally in your browser.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <label className="cursor-pointer inline-flex items-center gap-2 px-6 py-3 rounded-lg cop-btn-primary text-sm font-semibold">
              <Upload className="w-4 h-4" />
              Choose PDF File
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => handleFileUpload(e.target.files?.[0])}
              />
            </label>
            <button
              onClick={handleLoadSample}
              disabled={loading}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/30 bg-white dark:bg-[#1d2152] text-[#0F172A] dark:text-[#F1F5F9] text-sm font-semibold hover:border-[#4f46e5] transition-colors"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FilePlus2 className="w-4 h-4 text-[#4f46e5] dark:text-[#818cf8]" />}
              Try Sample Proposal PDF
            </button>
          </div>
          <p className="mt-7 text-xs text-[#566175] dark:text-[#a5b4fc]">
            Local browser processing · Zero signup · No watermarks
          </p>
        </div>
      </div>
    );
  }

  const toolItems: Array<{ id: EditorToolMode; label: string; icon: React.ComponentType<{ className?: string }>; highlight?: boolean }> = [
    { id: 'select', label: 'Select', icon: MousePointer2 },
    { id: 'edit-text', label: 'Edit Text', icon: TextCursorInput, highlight: true },
    { id: 'remove-space', label: 'Remove Space', icon: Scissors, highlight: true },
    { id: 'add-text', label: 'Add Text', icon: Type },
    { id: 'draw', label: 'Draw', icon: PenTool },
    { id: 'highlight', label: 'Highlight', icon: Highlighter },
    { id: 'rect', label: 'Rectangle', icon: Square },
    { id: 'ellipse', label: 'Ellipse', icon: Circle },
    { id: 'line', label: 'Line', icon: Minus },
    { id: 'arrow', label: 'Arrow', icon: ArrowUpRight },
    { id: 'whiteout', label: 'Whiteout', icon: Eraser },
    { id: 'redact', label: 'Redact', icon: EyeOff },
    { id: 'signature', label: 'Signature', icon: PenTool },
    { id: 'stamp', label: 'Stamp', icon: Stamp },
    { id: 'note', label: 'Note', icon: StickyNote },
    { id: 'link', label: 'Link', icon: Link2 },
    { id: 'form-text', label: 'Text Field', icon: Layers },
    { id: 'form-check', label: 'Checkbox', icon: CheckSquare },
  ];

  return (
    <div className="h-[calc(100vh-64px)] flex flex-col bg-[#eef2ff] dark:bg-[#101230] overflow-hidden">
      {/* Top Studio Bar */}
      <div className="h-14 shrink-0 bg-white/95 dark:bg-[#171a42]/95 backdrop-blur-md border-b border-[#e2e8f0] dark:border-indigo-400/20 px-2.5 sm:px-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          <button
            onClick={onBack}
            className="p-2 rounded-full text-[#566175] dark:text-[#a5b4fc] hover:bg-[#eef2ff] dark:hover:bg-white/10 hover:text-[#4f46e5] shrink-0 transition-colors"
            title="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <input
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
            className="text-xs sm:text-sm font-semibold bg-transparent border border-transparent hover:border-[#e2e8f0] dark:hover:border-indigo-400/25 focus:border-[#4f46e5] rounded-lg px-2 py-1 min-w-[84px] max-w-[130px] sm:max-w-[260px] truncate focus:outline-none text-[#0f172a] dark:text-[#eef2ff]"
          />
          <span className="hidden lg:inline px-2.5 py-0.5 rounded-full bg-[#eef2ff] dark:bg-indigo-500/20 text-[11px] font-mono font-medium text-[#4f46e5] dark:text-[#a5b4fc] whitespace-nowrap">
            {activePages.length}p · {textEdits.length} edits
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="flex items-center gap-0.5 p-0.5 sm:p-1 rounded-full border border-[#e2e8f0] dark:border-indigo-400/20 bg-[#f4f6fb] dark:bg-[#101230]">
            <button
              onClick={handleUndo}
              disabled={!history.length}
              className="p-1.5 rounded-full hover:bg-[#eef2ff] dark:hover:bg-white/10 text-[#0f172a] dark:text-[#eef2ff] disabled:opacity-30 transition-colors"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleRedo}
              disabled={!future.length}
              className="p-1.5 rounded-full hover:bg-[#eef2ff] dark:hover:bg-white/10 text-[#0f172a] dark:text-[#eef2ff] disabled:opacity-30 transition-colors"
              title="Redo (Ctrl+Y)"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="hidden sm:flex items-center gap-0.5 p-1 rounded-full border border-[#e2e8f0] dark:border-indigo-400/20 bg-[#f4f6fb] dark:bg-[#101230]">
            <button
              onClick={() => setZoom((z) => Math.max(0.45, Math.round((z - 0.15) * 100) / 100))}
              className="p-1.5 rounded-full hover:bg-[#eef2ff] dark:hover:bg-white/10 transition-colors"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-mono font-medium w-11 text-center tabular-nums text-[#0f172a] dark:text-[#eef2ff]">{Math.round(zoom * 100)}%</span>
            <button
              onClick={() => setZoom((z) => Math.min(2.2, Math.round((z + 0.15) * 100) / 100))}
              className="p-1.5 rounded-full hover:bg-[#eef2ff] dark:hover:bg-white/10 transition-colors"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            onClick={() => setShowGrid((g) => !g)}
            className={`hidden md:inline-flex px-3 py-1.5 text-xs font-medium rounded-full transition-colors ${
              showGrid
                ? 'bg-[#4f46e5] text-white'
                : 'border border-[#e2e8f0] dark:border-indigo-400/20 hover:bg-[#eef2ff] dark:hover:bg-white/10 text-[#566175] dark:text-[#a5b4fc]'
            }`}
          >
            Grid
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <label className="hidden md:inline-flex cursor-pointer items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full border border-[#e2e8f0] dark:border-indigo-400/25 bg-white dark:bg-[#1d2152] hover:border-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-indigo-500/20 whitespace-nowrap transition-colors">
            <Upload className="w-3.5 h-3.5 text-[#4f46e5] dark:text-[#818cf8]" />
            Replace File
            <input
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => handleFileUpload(e.target.files?.[0])}
            />
          </label>
          <button
            onClick={() => {
              setRightTab('ai');
              setMobileInspectorOpen(true);
            }}
            className="md:hidden p-2 rounded-full border border-[#e2e8f0] dark:border-indigo-400/25 bg-white dark:bg-[#1d2152] text-[#4f46e5] dark:text-[#818cf8]"
            title="AI Assistant"
          >
            <Sparkles className="w-4 h-4" />
          </button>
          <button
            onClick={handlePreviewOutput}
            disabled={previewingOutput || exporting}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-[#e2e8f0] dark:border-indigo-400/25 bg-white dark:bg-[#1d2152] text-[#0f172a] dark:text-[#eef2ff] hover:border-[#4f46e5] text-xs font-semibold disabled:opacity-60 whitespace-nowrap transition-colors"
            title="Inspect the exact PDF output before downloading"
          >
            {previewingOutput ? <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4f46e5]" /> : <Eye className="w-3.5 h-3.5 text-[#4f46e5] dark:text-[#818cf8]" />}
            <span>Preview</span>
          </button>
          <button
            onClick={handleExport}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full cop-btn-primary text-xs font-semibold disabled:opacity-60 whitespace-nowrap"
          >
            {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">Download PDF</span>
            <span className="sm:hidden">Save</span>
          </button>
        </div>
      </div>

      {/* Main 4-Column Studio Body (Responsive: bottom horizontal dock on mobile) */}
      <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
        {/* Compact Tool Rail (Bottom Horizontal Strip on Mobile, Vertical Left Rail on Desktop) */}
        <div className="order-last md:order-first w-full md:w-[74px] shrink-0 bg-white dark:bg-[#171a42] border-t md:border-t-0 md:border-r border-[#e2e8f0] dark:border-indigo-400/20 overflow-x-auto md:overflow-x-hidden md:overflow-y-auto py-1.5 md:py-2 px-2 md:px-1 flex flex-row md:flex-col items-center gap-1">
          {toolItems.map((t) => {
            const Icon = t.icon;
            const active = mode === t.id;
            return (
              <button
                key={t.id}
                onClick={() => {
                  setMode(t.id);
                  if (t.id === 'signature') setSignatureOpen(true);
                  if (t.id === 'edit-text' || t.id === 'remove-space') setRightTab('tool');
                }}
                className={`shrink-0 w-[64px] md:w-full py-1.5 px-1 rounded-xl flex flex-col items-center gap-0.5 text-[10px] font-medium transition-colors ${
                  active
                    ? 'bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] text-white shadow-sm'
                    : t.highlight
                      ? 'text-[#4f46e5] dark:text-[#818cf8] hover:bg-[#4f46e5]/10'
                      : 'text-[#566175] dark:text-[#a5b4fc] hover:bg-indigo-50 dark:hover:bg-white/10 hover:text-[#0f172a] dark:hover:text-white'
                }`}
                title={t.label}
              >
                <Icon className="w-4 h-4" />
                <span className="leading-tight text-center truncate w-full">{t.label}</span>
              </button>
            );
          })}
          <label
            className="shrink-0 w-[64px] md:w-full py-1.5 px-1 rounded-xl flex flex-col items-center gap-0.5 text-[10px] font-medium text-[#566175] dark:text-[#a5b4fc] hover:bg-indigo-50 dark:hover:bg-white/10 cursor-pointer"
            title="Insert Image"
          >
            <ImageIcon className="w-4 h-4" />
            <span>Image</span>
            <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleOverlayImageUpload} />
          </label>
        </div>

        {/* Left Page Thumbnails Rail */}
        <div className="hidden lg:flex w-44 shrink-0 flex-col bg-[#f4f6fb] dark:bg-[#101230] border-r border-[#e2e8f0] dark:border-indigo-400/20 overflow-y-auto p-3 gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#566175] dark:text-[#a5b4fc]">Pages ({activePages.length})</span>
            <button
              onClick={addBlankPage}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
              title="Add blank page"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          {activePages.map((p, idx) => {
            const isActive = idx === activePageIdx;
            const isBlank = p.sourcePageIndex !== null && blankSet.has(p.sourcePageIndex);
            return (
              <div
                key={p.id}
                onClick={() => setActivePageIdx(idx)}
                className={`group rounded-lg p-1.5 cursor-pointer transition-colors border ${
                  isActive
                    ? 'border-[#4f46e5] bg-white dark:bg-[#171a42]'
                    : isBlank
                      ? 'border-amber-500 bg-amber-50/40 dark:bg-amber-500/10'
                      : 'border-transparent hover:bg-indigo-50 dark:hover:bg-white/5'
                }`}
              >
                <div className="relative bg-white rounded overflow-hidden aspect-[3/4] border border-[#e2e8f0] dark:border-indigo-400/20 flex items-center justify-center">
                  {thumbnails[p.id] ? (
                    <img
                      src={thumbnails[p.id]}
                      alt={`Page ${idx + 1}`}
                      className="w-full h-full object-contain"
                      style={{ transform: `rotate(${p.rotation}deg)` }}
                    />
                  ) : (
                    <span className="text-[10px] text-[#888]">Blank</span>
                  )}
                  {isBlank && (
                    <div className="absolute bottom-1 inset-x-1 text-[9px] font-semibold bg-amber-500 text-white text-center rounded py-0.5">
                      Blank
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between mt-1.5 px-0.5">
                  <span className="text-[11px] font-mono tabular-nums text-[#566175] dark:text-[#a5b4fc]">
                    {idx + 1}
                  </span>
                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={(e) => { e.stopPropagation(); movePage(p.id, -1); }} className="p-0.5 hover:text-[#4f46e5] dark:hover:text-[#818cf8]" title="Move up"><ChevronUp className="w-3 h-3" /></button>
                    <button onClick={(e) => { e.stopPropagation(); movePage(p.id, 1); }} className="p-0.5 hover:text-[#4f46e5] dark:hover:text-[#818cf8]" title="Move down"><ChevronDown className="w-3 h-3" /></button>
                    <button onClick={(e) => { e.stopPropagation(); rotatePage(p.id, 90); }} className="p-0.5 hover:text-[#4f46e5] dark:hover:text-[#818cf8]" title="Rotate 90°"><RotateCw className="w-3 h-3" /></button>
                    <button onClick={(e) => { e.stopPropagation(); duplicatePage(p.id); }} className="p-0.5 hover:text-[#4f46e5] dark:hover:text-[#818cf8]" title="Duplicate"><Copy className="w-3 h-3" /></button>
                    <button onClick={(e) => { e.stopPropagation(); deletePage(p.id); }} className="p-0.5 hover:text-red-600" title="Delete"><Trash2 className="w-3 h-3" /></button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Central Interactive PDF Drafting Canvas */}
        <div className="flex-1 overflow-auto p-3 sm:p-6 flex flex-col items-center relative drafting-grid">
          {statusNote && (
            <div className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-[#101230] text-white dark:bg-white dark:text-[#101230] text-xs font-medium shadow-lg whitespace-nowrap max-w-[92vw] truncate">
              {statusNote}
            </div>
          )}
          {errorMsg && (
            <div className="mb-3 w-full max-w-3xl px-4 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-200 text-xs flex items-center justify-between">
              <span>{errorMsg}</span>
              <button onClick={() => setErrorMsg(null)} className="font-semibold ml-3">Dismiss</button>
            </div>
          )}

          {/* Smart Suggestions Bar right above the PDF Preview */}
          {!loading && !suggestionsDismissed && (smartSuggestions.length > 0 || lastSuggestionUndo) && (
            <div className="w-full max-w-4xl mb-4 bg-white/95 dark:bg-[#171a42]/95 backdrop-blur-md border border-indigo-200/80 dark:border-indigo-400/25 rounded-2xl p-2.5 sm:p-3 shadow-[0_8px_28px_-14px_rgba(79,70,229,0.22)]">
              <div className="flex items-center justify-between gap-2 mb-2 px-1">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#4f46e5] dark:text-[#a5b4fc]">
                  <Sparkles className="w-3.5 h-3.5" />
                  Smart Suggestions for this PDF
                </div>
                <div className="flex items-center gap-2">
                  {lastSuggestionUndo && (
                    <button
                      onClick={lastSuggestionUndo.undo}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-500/20 text-[#4f46e5] dark:text-[#c7d2fe] text-[11px] font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-500/30 transition-colors"
                    >
                      <Undo2 className="w-3 h-3" />
                      Undo
                    </button>
                  )}
                  <button
                    onClick={() => setSuggestionsDismissed(true)}
                    className="p-1 rounded-full text-[#566175] hover:bg-indigo-50 dark:text-[#a5b4fc] dark:hover:bg-white/10"
                    title="Hide suggestions"
                    aria-label="Hide suggestions"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                {smartSuggestions.map((s) => {
                  const Icon = s.icon;
                  const accentCls =
                    s.accent === 'rose'
                      ? 'border-rose-200 dark:border-rose-400/30 bg-rose-50/70 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:border-rose-400'
                      : s.accent === 'amber'
                        ? 'border-amber-200 dark:border-amber-400/30 bg-amber-50/70 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:border-amber-400'
                        : s.accent === 'violet'
                          ? 'border-violet-200 dark:border-violet-400/30 bg-violet-50/70 dark:bg-violet-500/10 text-violet-700 dark:text-violet-300 hover:border-violet-400'
                          : 'border-indigo-200 dark:border-indigo-400/30 bg-indigo-50/70 dark:bg-indigo-500/10 text-[#4f46e5] dark:text-[#c7d2fe] hover:border-[#4f46e5]';
                  return (
                    <button
                      key={s.id}
                      onClick={s.onClick}
                      className={`shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl border text-left transition-all ${accentCls}`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold leading-tight whitespace-nowrap">{s.label}</div>
                        <div className="text-[10px] opacity-75 leading-tight whitespace-nowrap">{s.detail}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
              {lastSuggestionUndo && (
                <div className="mt-2 pt-2 border-t border-[#e2e8f0] dark:border-indigo-400/20 flex items-center justify-between gap-2 px-1 text-[11px]">
                  <span className="text-[#566175] dark:text-[#c7d2fe] truncate">{lastSuggestionUndo.label}</span>
                  <button
                    onClick={lastSuggestionUndo.undo}
                    className="font-semibold text-[#4f46e5] dark:text-[#818cf8] hover:underline whitespace-nowrap"
                  >
                    Undo action
                  </button>
                </div>
              )}
            </div>
          )}

          {loading ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 text-sm text-[#566175]">
              <Loader2 className="w-6 h-6 animate-spin text-[#4f46e5] dark:text-[#818cf8]" />
              Rendering document pages…
            </div>
          ) : (
            <div
              ref={stageRef}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              style={{ width: displayWidthPx, height: displayHeightPx }}
              className={`relative shrink-0 bg-white shadow-xl border border-black/15 select-none ${
                mode === 'edit-text'
                  ? 'cursor-text'
                  : mode === 'select'
                    ? 'cursor-default'
                    : 'cursor-crosshair'
              }`}
            >
              <canvas ref={displayCanvasRef} className="w-full h-full block pointer-events-none" />

              {showGrid && (
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, rgba(225,67,42,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(225,67,42,0.12) 1px, transparent 1px)',
                    backgroundSize: '28px 28px',
                  }}
                />
              )}

              {/* True In-Place Text Edit Layer */}
              {textItems.map((item) => {
                const edit = textEdits.find((e) => e.id === item.id);
                const isSelected = selectedTextId === item.id;
                if (!edit && mode !== 'edit-text') return null;

                return (
                  <div
                    key={item.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      beginEditTextItem(item);
                    }}
                    style={{
                      left: `${item.xNorm * 100}%`,
                      top: `${item.yNorm * 100}%`,
                      width: `${Math.max(item.wNorm, edit ? edit.wNorm : 0) * 100}%`,
                      height: `${item.hNorm * 100}%`,
                      backgroundColor: edit ? edit.bgColor : 'transparent',
                    }}
                    className={`absolute flex items-center cursor-text transition-all ${
                      isSelected
                        ? 'ring-2 ring-[#4f46e5] z-20'
                        : edit
                          ? 'ring-1 ring-[#4f46e5]/60 z-10'
                          : 'hover:bg-[#4f46e5]/10 hover:ring-1 hover:ring-dashed hover:ring-[#4f46e5]/70'
                    }`}
                    title={edit ? 'Click to edit text replacement' : `Edit: "${item.text}"`}
                  >
                    {edit && (
                      <input
                        value={edit.newText}
                        onChange={(e) =>
                          setTextEdits((prev) =>
                            prev.map((ed) => (ed.id === item.id ? { ...ed, newText: e.target.value } : ed))
                          )
                        }
                        onFocus={() => setSelectedTextId(item.id)}
                        style={{
                          fontSize: `${Math.max(7, edit.fontSizePt * zoom)}px`,
                          color: edit.color,
                          fontFamily: getFontCssFamily(edit.fontFamily),
                          fontWeight: edit.bold ? 700 : 400,
                          fontStyle: edit.italic ? 'italic' : 'normal',
                          textAlign: edit.align,
                        }}
                        className="w-full h-full bg-transparent outline-none px-0.5 leading-none"
                      />
                    )}
                  </div>
                );
              })}

              {/* Remove Empty Space: Vertical Gap Bands Overlay */}
              {(mode === 'remove-space' || applyGapCollapse) &&
                currentPageGaps.map((g) => (
                  <div
                    key={g.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      setGapBands((prev) =>
                        prev.map((b) => (b.id === g.id ? { ...b, enabled: !b.enabled } : b))
                      );
                    }}
                    style={{
                      top: `${g.yStartNorm * 100}%`,
                      height: `${g.heightNorm * 100}%`,
                    }}
                    className={`absolute inset-x-0 cursor-pointer flex items-center justify-center border-y border-dashed transition-opacity ${
                      g.enabled
                        ? 'gap-hatch border-[#4f46e5] opacity-100'
                        : 'bg-black/5 border-black/20 opacity-45'
                    }`}
                  >
                    <span className="px-2 py-0.5 rounded bg-[#0f172a]/85 text-white text-[10px] font-mono">
                      {g.enabled ? `Remove ${g.heightPt}pt empty space` : `Kept (${g.heightPt}pt)`}
                    </span>
                  </div>
                ))}

              {/* Remove Empty Space: Auto-Trim Margins Preview with Shaded Outer Mask */}
              {(applyAutoTrim || (mode === 'remove-space' && spaceMode === 'margins')) &&
                currentPage?.autoTrimBounds &&
                !currentPage?.manualCrop && (() => {
                  const padX = Math.max(0, (trimPaddingPt / Math.max(1, pageDims.widthPt)) * 100);
                  const padY = Math.max(0, (trimPaddingPt / Math.max(1, pageDims.heightPt)) * 100);
                  const l = Math.max(0, currentPage.autoTrimBounds.x * 100 - padX);
                  const t = Math.max(0, currentPage.autoTrimBounds.y * 100 - padY);
                  const w = Math.min(100 - l, currentPage.autoTrimBounds.w * 100 + padX * 2);
                  const h = Math.min(100 - t, currentPage.autoTrimBounds.h * 100 + padY * 2);
                  return (
                    <div
                      className="pointer-events-none absolute border-2 border-dashed border-[#4f46e5] z-10"
                      style={{
                        left: `${l}%`,
                        top: `${t}%`,
                        width: `${w}%`,
                        height: `${h}%`,
                        boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.22)',
                      }}
                    />
                  );
                })()}

              {/* Manual Crop Preview with Shaded Outer Mask */}
              {(draftCrop || currentPage?.manualCrop) && (() => {
                const c = draftCrop || currentPage!.manualCrop!;
                return (
                  <div
                    className="pointer-events-none absolute border-2 border-[#4f46e5] bg-[#4f46e5]/5 z-10"
                    style={{
                      left: `${c.x * 100}%`,
                      top: `${c.y * 100}%`,
                      width: `${c.w * 100}%`,
                      height: `${c.h * 100}%`,
                      boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.34)',
                    }}
                  />
                );
              })()}

              {/* Live SVG Freehand Paths / Lines / Arrows (exact pixel coords matching export) */}
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none z-20"
                viewBox={`0 0 ${Math.max(1, pageDims.widthPt)} ${Math.max(1, pageDims.heightPt)}`}
                preserveAspectRatio="none"
              >
                {[...currentPageOverlays, ...(drawingObj ? [drawingObj] : [])].map((ov) => {
                  const pw = Math.max(1, pageDims.widthPt);
                  const ph = Math.max(1, pageDims.heightPt);
                  if ((ov.kind === 'path' || ov.kind === 'highlight') && ov.points && ov.points.length >= 2) {
                    const d = ov.points
                      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x * pw} ${pt.y * ph}`)
                      .join(' ');
                    return (
                      <path
                        key={ov.id}
                        d={d}
                        fill="none"
                        stroke={ov.color || (ov.kind === 'highlight' ? '#FACC15' : '#0f172a')}
                        strokeWidth={ov.strokeWidth ?? (ov.kind === 'highlight' ? 14 : 2)}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeOpacity={ov.opacity ?? (ov.kind === 'highlight' ? 0.35 : 1)}
                      />
                    );
                  }
                  if ((ov.kind === 'line' || ov.kind === 'arrow') && ov.points && ov.points.length >= 2) {
                    const a = ov.points[0];
                    const b = ov.points[ov.points.length - 1];
                    const sx = a.x * pw;
                    const sy = a.y * ph;
                    const ex = b.x * pw;
                    const ey = b.y * ph;
                    const sw = ov.strokeWidth ?? 2;
                    const col = ov.color || '#4f46e5';
                    const angle = Math.atan2(ey - sy, ex - sx);
                    const headLen = 10;
                    const w1x = ex - headLen * Math.cos(angle - 0.5);
                    const w1y = ey - headLen * Math.sin(angle - 0.5);
                    const w2x = ex - headLen * Math.cos(angle + 0.5);
                    const w2y = ey - headLen * Math.sin(angle + 0.5);
                    return (
                      <g key={ov.id} opacity={ov.opacity ?? 1}>
                        <line x1={sx} y1={sy} x2={ex} y2={ey} stroke={col} strokeWidth={sw} strokeLinecap="round" />
                        {ov.kind === 'arrow' && (
                          <polyline
                            points={`${w1x},${w1y} ${ex},${ey} ${w2x},${w2y}`}
                            fill="none"
                            stroke={col}
                            strokeWidth={sw}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        )}
                      </g>
                    );
                  }
                  return null;
                })}
              </svg>

              {/* Positioned Overlay Elements */}
              {[...currentPageOverlays, ...(drawingObj ? [drawingObj] : [])].map((ov) => {
                if (ov.kind === 'path' || ov.kind === 'highlight' || ov.kind === 'line' || ov.kind === 'arrow') {
                  return null;
                }
                const selected = selectedOverlayId === ov.id;
                return (
                  <div
                    key={ov.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedOverlayId(ov.id);
                      setSelectedTextId(null);
                    }}
                    style={{
                      left: `${ov.xNorm * 100}%`,
                      top: `${ov.yNorm * 100}%`,
                      width: `${ov.wNorm * 100}%`,
                      height: `${ov.hNorm * 100}%`,
                      opacity: ov.opacity ?? 1,
                    }}
                    className={`absolute cursor-move ${selected ? 'ring-2 ring-[#4f46e5] z-30' : 'z-20'}`}
                  >
                    {ov.kind === 'whiteout' && (
                      <div className="w-full h-full" style={{ backgroundColor: ov.fillColor || '#ffffff' }} />
                    )}
                    {ov.kind === 'redact' && <div className="w-full h-full bg-black" />}
                    {ov.kind === 'rect' && (
                      <div
                        className="w-full h-full"
                        style={{
                          border: `${ov.strokeWidth ?? 1.5}px solid ${ov.color || '#4f46e5'}`,
                          backgroundColor: ov.fillColor && ov.fillColor !== 'transparent' ? ov.fillColor : 'transparent',
                        }}
                      />
                    )}
                    {ov.kind === 'ellipse' && (
                      <div
                        className="w-full h-full rounded-full"
                        style={{
                          border: `${ov.strokeWidth ?? 1.5}px solid ${ov.color || '#4f46e5'}`,
                          backgroundColor: ov.fillColor && ov.fillColor !== 'transparent' ? ov.fillColor : 'transparent',
                        }}
                      />
                    )}
                    {ov.kind === 'text' && (
                      <textarea
                        value={ov.text || ''}
                        onChange={(e) =>
                          setOverlays((prev) =>
                            prev.map((o) => (o.id === ov.id ? { ...o, text: e.target.value } : o))
                          )
                        }
                        style={{
                          color: ov.color,
                          fontSize: `${(ov.fontSizePt ?? 12) * zoom}px`,
                          fontFamily: getFontCssFamily(ov.fontFamily || 'helvetica'),
                          fontWeight: ov.bold ? 700 : 400,
                          fontStyle: ov.italic ? 'italic' : 'normal',
                        }}
                        className="w-full h-full bg-transparent resize-none outline-none leading-tight"
                      />
                    )}
                    {ov.kind === 'stamp' && (
                      <div
                        className="w-full h-full border-2 flex items-center justify-center font-bold tracking-wider"
                        style={{
                          borderColor: ov.color || '#4f46e5',
                          color: ov.color || '#4f46e5',
                          fontSize: `${(ov.fontSizePt ?? 12) * zoom}px`,
                          fontFamily: getFontCssFamily(ov.fontFamily || 'helvetica'),
                        }}
                      >
                        {ov.text}
                      </div>
                    )}
                    {ov.kind === 'note' && (
                      <div className="w-full h-full bg-amber-100 border border-amber-500 p-1.5 text-[11px] text-amber-950 overflow-hidden shadow-sm">
                        <textarea
                          value={ov.text || ''}
                          onChange={(e) =>
                            setOverlays((prev) =>
                              prev.map((o) => (o.id === ov.id ? { ...o, text: e.target.value } : o))
                            )
                          }
                          style={{ fontFamily: getFontCssFamily(ov.fontFamily || 'helvetica') }}
                          className="w-full h-full bg-transparent outline-none resize-none"
                        />
                      </div>
                    )}
                    {ov.kind === 'link' && (
                      <div className="w-full h-full border border-blue-600/70 bg-blue-500/10 flex items-center px-1 text-[10px] text-blue-700 truncate">
                        {ov.url}
                      </div>
                    )}
                    {ov.kind === 'form-text' && (
                      <input
                        placeholder={ov.fieldName}
                        value={ov.text || ''}
                        onChange={(e) =>
                          setOverlays((prev) =>
                            prev.map((o) => (o.id === ov.id ? { ...o, text: e.target.value } : o))
                          )
                        }
                        className="w-full h-full border border-blue-500 bg-blue-50/70 px-1.5 text-xs outline-none"
                      />
                    )}
                    {ov.kind === 'form-check' && (
                      <label className="w-full h-full flex items-center justify-center border border-blue-500 bg-blue-50/70">
                        <input
                          type="checkbox"
                          checked={Boolean(ov.checked)}
                          onChange={(e) =>
                            setOverlays((prev) =>
                              prev.map((o) => (o.id === ov.id ? { ...o, checked: e.target.checked } : o))
                            )
                          }
                          className="accent-blue-600"
                        />
                      </label>
                    )}
                    {(ov.kind === 'signature' || ov.kind === 'image') && ov.imageDataUrl && (
                      <img src={ov.imageDataUrl} alt={ov.kind} className="w-full h-full object-contain pointer-events-none" />
                    )}
                  </div>
                );
              })}

              {/* Live Watermark Preview (Single Centered & Tiled 3×4 Grid) */}
              {watermark.enabled && watermark.text.trim() && (
                watermark.tiled ? (
                  <div className="pointer-events-none absolute inset-0 overflow-hidden grid grid-cols-3 grid-rows-4 z-30">
                    {Array.from({ length: 12 }).map((_, i) => (
                      <div key={i} className="flex items-center justify-center">
                        <span
                          className="font-bold whitespace-nowrap select-none"
                          style={{
                            color: watermark.color,
                            opacity: watermark.opacity,
                            fontSize: `${watermark.fontSize * 0.52 * zoom}px`,
                            fontFamily: getFontCssFamily(watermark.fontFamily),
                            transform: `rotate(${watermark.angle}deg)`,
                          }}
                        >
                          {watermark.text}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="pointer-events-none absolute inset-0 overflow-hidden flex items-center justify-center z-30">
                    <span
                      className="font-bold whitespace-nowrap select-none"
                      style={{
                        color: watermark.color,
                        opacity: watermark.opacity,
                        fontSize: `${watermark.fontSize * zoom}px`,
                        fontFamily: getFontCssFamily(watermark.fontFamily),
                        transform: `rotate(${watermark.angle}deg)`,
                      }}
                    >
                      {watermark.text}
                    </span>
                  </div>
                )
              )}

              {/* Live Header & Footer Preview (exact 32pt horizontal / 22pt & 16pt vertical offsets) */}
              {headerFooter.enabled && (() => {
                const repl = (s: string) =>
                  s
                    .replace(/\{page\}/g, String(activePageIdx + 1))
                    .replace(/\{total\}/g, String(activePages.length))
                    .replace(/\{date\}/g, new Date().toLocaleDateString());
                const fs = `${(headerFooter.fontSize || 8.5) * zoom}px`;
                const px = `${32 * zoom}px`;
                const ff = getFontCssFamily(headerFooter.fontFamily);
                return (
                  <div className="pointer-events-none absolute inset-0 z-30 text-[#64748B]" style={{ fontFamily: ff }}>
                    {headerFooter.headerLeft && (
                      <span className="absolute whitespace-nowrap" style={{ left: px, top: `${14 * zoom}px`, fontSize: fs }}>
                        {repl(headerFooter.headerLeft)}
                      </span>
                    )}
                    {headerFooter.headerRight && (
                      <span className="absolute whitespace-nowrap" style={{ right: px, top: `${14 * zoom}px`, fontSize: fs }}>
                        {repl(headerFooter.headerRight)}
                      </span>
                    )}
                    {headerFooter.footerLeft && (
                      <span className="absolute whitespace-nowrap" style={{ left: px, bottom: `${16 * zoom}px`, fontSize: fs }}>
                        {repl(headerFooter.footerLeft)}
                      </span>
                    )}
                    {headerFooter.footerRight && (
                      <span className="absolute whitespace-nowrap" style={{ right: px, bottom: `${16 * zoom}px`, fontSize: fs }}>
                        {repl(headerFooter.footerRight)}
                      </span>
                    )}
                  </div>
                );
              })()}

              {/* Live Page Number Preview (exact pt offsets matching exportEditedPdf) */}
              {pageNumbers.enabled && (
                <div
                  className="pointer-events-none absolute z-30 text-[#64748B] whitespace-nowrap"
                  style={{
                    fontSize: `${pageNumbers.fontSize * zoom}px`,
                    fontFamily: getFontCssFamily(pageNumbers.fontFamily),
                    ...(pageNumbers.position === 'bottom-center'
                      ? { bottom: `${16 * zoom}px`, left: 0, right: 0, textAlign: 'center' as const }
                      : pageNumbers.position === 'bottom-left'
                        ? { bottom: `${16 * zoom}px`, left: `${32 * zoom}px` }
                        : pageNumbers.position === 'top-right'
                          ? { top: `${16 * zoom}px`, right: `${32 * zoom}px` }
                          : { bottom: `${16 * zoom}px`, right: `${32 * zoom}px` }),
                  }}
                >
                  {pageNumbers.format
                    .replace(/\{page\}/g, String((pageNumbers.startAt || 1) + activePageIdx))
                    .replace(/\{total\}/g, String((pageNumbers.startAt || 1) + activePages.length - 1))}
                </div>
              )}
            </div>
          )}

          {/* Mobile page nav & AI/Inspector toggle */}
          <div className="md:hidden mt-4 flex items-center gap-2">
            <div className="flex items-center gap-3 bg-white dark:bg-[#171a42] px-3 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/20">
              <button onClick={() => setActivePageIdx((i) => Math.max(0, i - 1))} disabled={activePageIdx === 0} className="disabled:opacity-30">
                <ArrowLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono tabular-nums">
                {activePageIdx + 1} / {activePages.length}
              </span>
              <button onClick={() => setActivePageIdx((i) => Math.min(activePages.length - 1, i + 1))} disabled={activePageIdx >= activePages.length - 1} className="disabled:opacity-30">
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
            <button
              onClick={() => {
                setRightTab('ai');
                setMobileInspectorOpen(true);
              }}
              className="cop-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold"
            >
              <Sparkles className="w-3.5 h-3.5" />
              AI
            </button>
            <button
              onClick={() => {
                setRightTab('tool');
                setMobileInspectorOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/30 bg-white dark:bg-[#171a42] text-xs font-medium"
            >
              Options
            </button>
          </div>
        </div>

        {/* Right Context Inspector (Desktop fixed + Mobile bottom sheet overlay) */}
        <aside
          className={`${
            mobileInspectorOpen
              ? 'fixed inset-x-0 bottom-0 top-16 z-40 flex w-full'
              : 'hidden'
          } md:static md:flex md:w-[330px] shrink-0 flex-col bg-white dark:bg-[#171a42] border-l border-[#e2e8f0] dark:border-indigo-400/20 overflow-hidden`}
        >
          {mobileInspectorOpen && (
            <div className="md:hidden flex items-center justify-between px-4 py-2.5 border-b border-[#e2e8f0] dark:border-indigo-400/20">
              <span className="text-xs font-semibold">Inspector & AI Assistant</span>
              <button
                onClick={() => setMobileInspectorOpen(false)}
                className="p-1 rounded-md hover:bg-[#eef2ff] dark:hover:bg-[#1d2152]"
                aria-label="Close inspector"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          <div className="flex items-center border-b border-[#e2e8f0] dark:border-indigo-400/20 p-1.5 gap-1">
            {[
              { id: 'tool' as const, label: mode === 'remove-space' ? 'Space' : 'Edit Tool' },
              { id: 'markup' as const, label: 'Stamps & #' },
              { id: 'ai' as const, label: 'AI Assist' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setRightTab(t.id)}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  rightTab === t.id
                    ? 'bg-[#eef2ff] dark:bg-[#1d2152] text-[#0f172a] dark:text-white'
                    : 'text-[#566175] dark:text-[#a5b4fc] hover:text-[#0f172a] dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {rightTab === 'tool' && mode === 'remove-space' && (
              <>
                <div className="space-y-2">
                  <div className="text-xs font-semibold">Remove Empty Space</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: 'gaps' as const, label: 'Vertical Gaps', icon: MoveVertical },
                      { id: 'margins' as const, label: 'Auto Margins', icon: Crop },
                      { id: 'blank' as const, label: 'Blank Pages', icon: Trash2 },
                      { id: 'crop' as const, label: 'Manual Crop', icon: Scissors },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.id}
                          onClick={() => setSpaceMode(opt.id)}
                          className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                            spaceMode === opt.id
                              ? 'border-[#4f46e5] bg-[#4f46e5]/10 text-[#4f46e5] dark:text-[#818cf8]'
                              : 'border-[#e2e8f0] dark:border-indigo-400/20 hover:bg-indigo-50 dark:hover:bg-white/5'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {(spaceMode === 'gaps' || spaceMode === 'margins') && (
                  <div className="space-y-3 pt-2 border-t border-[#e2e8f0] dark:border-indigo-400/20">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-[#566175] dark:text-[#a5b4fc]">White Sensitivity</span>
                        <span className="font-mono">{sensitivity}</span>
                      </div>
                      <input
                        type="range"
                        min={210}
                        max={252}
                        value={sensitivity}
                        onChange={(e) => setSensitivity(Number(e.target.value))}
                        className="w-full accent-[#4f46e5]"
                      />
                    </div>

                    {spaceMode === 'gaps' && (
                      <>
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-[#566175] dark:text-[#a5b4fc]">Min Gap Height</span>
                            <span className="font-mono">{minGapPx}px</span>
                          </div>
                          <input
                            type="range"
                            min={16}
                            max={120}
                            value={minGapPx}
                            onChange={(e) => setMinGapPx(Number(e.target.value))}
                            className="w-full accent-[#4f46e5]"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-[#566175] dark:text-[#a5b4fc]">Leave Breathing Room</span>
                            <span className="font-mono">{gapKeepPaddingPt}pt</span>
                          </div>
                          <input
                            type="range"
                            min={4}
                            max={36}
                            value={gapKeepPaddingPt}
                            onChange={(e) => setGapKeepPaddingPt(Number(e.target.value))}
                            className="w-full accent-[#4f46e5]"
                          />
                        </div>
                      </>
                    )}

                    {spaceMode === 'margins' && (
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-[#566175] dark:text-[#a5b4fc]">Keep Margin Padding</span>
                          <span className="font-mono">{trimPaddingPt}pt</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={48}
                          value={trimPaddingPt}
                          onChange={(e) => setTrimPaddingPt(Number(e.target.value))}
                          className="w-full accent-[#4f46e5]"
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={scanCurrentPageSpace}
                        disabled={scanningSpace}
                        className="py-2 rounded-lg text-xs font-semibold bg-[#0f172a] text-white dark:bg-white dark:text-[#0f172a] hover:opacity-90 disabled:opacity-50"
                      >
                        {scanningSpace ? 'Scanning…' : 'Scan Page'}
                      </button>
                      <button
                        onClick={scanAllPagesSpace}
                        disabled={scanningSpace}
                        className="py-2 rounded-lg text-xs font-semibold cop-btn-primary  disabled:opacity-50"
                      >
                        Clean All Pages
                      </button>
                    </div>

                    <label className="flex items-center gap-2 text-xs pt-1">
                      <input
                        type="checkbox"
                        checked={applyGapCollapse}
                        onChange={(e) => setApplyGapCollapse(e.target.checked)}
                        className="accent-[#4f46e5]"
                      />
                      Collapse enabled blank vertical gaps on export
                    </label>
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={applyAutoTrim}
                        onChange={(e) => setApplyAutoTrim(e.target.checked)}
                        className="accent-[#4f46e5]"
                      />
                      Auto-trim outer white margins on export
                    </label>
                  </div>
                )}

                {spaceMode === 'gaps' && currentPageGaps.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-[#e2e8f0] dark:border-indigo-400/20">
                    <div className="text-xs font-semibold">Detected Gaps ({currentPageGaps.length})</div>
                    {currentPageGaps.map((g, idx) => (
                      <label
                        key={g.id}
                        className="flex items-center justify-between text-xs p-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/20 cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={g.enabled}
                            onChange={() =>
                              setGapBands((prev) =>
                                prev.map((b) => (b.id === g.id ? { ...b, enabled: !b.enabled } : b))
                              )
                            }
                            className="accent-[#4f46e5]"
                          />
                          Gap {idx + 1}
                        </span>
                        <span className="font-mono text-[#4f46e5] dark:text-[#818cf8]">{g.heightPt}pt</span>
                      </label>
                    ))}
                  </div>
                )}

                {spaceMode === 'blank' && (
                  <div className="space-y-3 pt-2 border-t border-[#e2e8f0] dark:border-indigo-400/20">
                    <p className="text-xs text-[#566175] dark:text-[#a5b4fc] leading-relaxed">
                      Scans pixel luminance and character count across every sheet to find empty scanned pages.
                    </p>
                    <button
                      onClick={scanBlankPagesNow}
                      disabled={scanningSpace}
                      className="w-full py-2 rounded-lg text-xs font-semibold bg-[#0f172a] text-white dark:bg-white dark:text-[#0f172a]"
                    >
                      {scanningSpace ? 'Scanning…' : 'Detect Blank Pages'}
                    </button>
                    {blankReport.length > 0 && (
                      <div className="space-y-1.5">
                        {blankReport.map((r) => (
                          <div
                            key={r.pageIndex}
                            className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded border border-[#e2e8f0] dark:border-indigo-400/20"
                          >
                            <span className="font-mono">Page {r.pageIndex + 1}</span>
                            <span className={r.isBlank ? 'text-amber-600 font-semibold' : 'text-[#566175] dark:text-[#a5b4fc]'}>
                              {r.isBlank ? 'Blank' : `${(r.whiteRatio * 100).toFixed(1)}% white`}
                            </span>
                          </div>
                        ))}
                        {blankSet.size > 0 && (
                          <button
                            onClick={deleteDetectedBlankPages}
                            className="w-full mt-2 py-2 rounded-lg text-xs font-semibold cop-btn-primary "
                          >
                            Delete {blankSet.size} Blank Page{blankSet.size === 1 ? '' : 's'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {spaceMode === 'crop' && (
                  <div className="space-y-3 pt-2 border-t border-[#e2e8f0] dark:border-indigo-400/20">
                    <p className="text-xs text-[#566175] dark:text-[#a5b4fc] leading-relaxed">
                      Drag directly on the document page to draw a custom crop box.
                    </p>
                    {currentPage?.manualCrop && (
                      <div className="space-y-2">
                        <div className="text-xs font-mono text-[#566175] dark:text-[#a5b4fc]">
                          Crop: {Math.round(currentPage.manualCrop.w * 100)}% × {Math.round(currentPage.manualCrop.h * 100)}%
                        </div>
                        <button
                          onClick={() => {
                            pushHistory();
                            setPages((prev) => prev.map((p) => ({ ...p, manualCrop: currentPage.manualCrop })));
                            showToast('Applied manual crop to all pages.');
                          }}
                          className="w-full py-2 rounded-lg text-xs font-semibold bg-[#0f172a] text-white dark:bg-white dark:text-[#0f172a]"
                        >
                          Apply Crop to All Pages
                        </button>
                        <button
                          onClick={() => {
                            pushHistory();
                            setPages((prev) =>
                              prev.map((p) => (p.id === currentPage.id ? { ...p, manualCrop: undefined } : p))
                            );
                          }}
                          className="w-full py-2 rounded-lg text-xs border border-[#e2e8f0] dark:border-indigo-400/20"
                        >
                          Clear Crop
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {rightTab === 'tool' && mode !== 'remove-space' && (
              <>
                {/* Find & Replace All */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <Search className="w-3.5 h-3.5 text-[#4f46e5] dark:text-[#818cf8]" />
                    Find & Replace Text
                  </div>
                  <input
                    value={findQuery}
                    onChange={(e) => setFindQuery(e.target.value)}
                    placeholder="Find text (e.g. DRAFT)"
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent focus:outline-none focus:border-[#4f46e5]"
                  />
                  <input
                    value={replaceQuery}
                    onChange={(e) => setReplaceQuery(e.target.value)}
                    placeholder="Replace with (e.g. FINAL)"
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent focus:outline-none focus:border-[#4f46e5]"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-[11px] text-[#566175] dark:text-[#a5b4fc]">
                      <input
                        type="checkbox"
                        checked={findCaseSensitive}
                        onChange={(e) => setFindCaseSensitive(e.target.checked)}
                        className="accent-[#4f46e5]"
                      />
                      Match case
                    </label>
                    <button
                      onClick={handleFindReplaceAll}
                      disabled={!findQuery.trim()}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold cop-btn-primary  disabled:opacity-40"
                    >
                      Replace All
                    </button>
                  </div>
                </div>

                {/* Selected In-Place Text Edit Inspector */}
                {selectedTextEdit && (
                  <div className="space-y-3 pt-4 border-t border-[#e2e8f0] dark:border-indigo-400/20">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">Edit Text Span</span>
                      <button
                        onClick={() => revertTextEdit(selectedTextEdit.id)}
                        className="inline-flex items-center gap-1 text-[11px] text-[#4f46e5] dark:text-[#818cf8] hover:underline"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Revert
                      </button>
                    </div>
                    <textarea
                      value={selectedTextEdit.newText}
                      onChange={(e) => updateSelectedTextEdit({ newText: e.target.value })}
                      rows={2}
                      className="w-full px-2.5 py-2 text-xs rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent focus:outline-none focus:border-[#4f46e5]"
                    />
                    <div className="grid grid-cols-1 gap-2">
                      <FontPicker
                        compact
                        label="Font Family (65+ Fonts)"
                        value={selectedTextEdit.fontFamily}
                        onChange={(fid) => updateSelectedTextEdit({ fontFamily: fid })}
                      />
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-[#566175] dark:text-[#a5b4fc]">Size (pt)</span>
                        <input
                          type="number"
                          min={6}
                          max={96}
                          step={0.5}
                          value={selectedTextEdit.fontSizePt}
                          onChange={(e) => updateSelectedTextEdit({ fontSizePt: Number(e.target.value) })}
                          className="w-24 ml-auto px-2 py-1.5 text-xs font-mono rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent"
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => updateSelectedTextEdit({ bold: !selectedTextEdit.bold })}
                        className={`px-2.5 py-1 text-xs font-bold rounded border ${
                          selectedTextEdit.bold
                            ? 'bg-[#0f172a] text-white border-[#0f172a]'
                            : 'border-[#e2e8f0] dark:border-indigo-400/25'
                        }`}
                      >
                        B
                      </button>
                      <button
                        onClick={() => updateSelectedTextEdit({ italic: !selectedTextEdit.italic })}
                        className={`px-2.5 py-1 text-xs italic font-serif rounded border ${
                          selectedTextEdit.italic
                            ? 'bg-[#0f172a] text-white border-[#0f172a]'
                            : 'border-[#e2e8f0] dark:border-indigo-400/25'
                        }`}
                      >
                        I
                      </button>
                      <label className="ml-auto flex items-center gap-1 text-[11px]">
                        Ink
                        <input
                          type="color"
                          value={selectedTextEdit.color}
                          onChange={(e) => updateSelectedTextEdit({ color: e.target.value })}
                          className="w-6 h-6 rounded border-0 cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center gap-1 text-[11px]">
                        BG
                        <input
                          type="color"
                          value={selectedTextEdit.bgColor}
                          onChange={(e) => updateSelectedTextEdit({ bgColor: e.target.value })}
                          className="w-6 h-6 rounded border-0 cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {/* Active Text Edits list */}
                {currentPageEdits.length > 0 && (
                  <div className="space-y-1.5 pt-4 border-t border-[#e2e8f0] dark:border-indigo-400/20">
                    <div className="text-xs font-semibold">Modified Text ({currentPageEdits.length})</div>
                    {currentPageEdits.map((ed) => (
                      <div
                        key={ed.id}
                        onClick={() => setSelectedTextId(ed.id)}
                        className="p-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/20 cursor-pointer hover:border-[#4f46e5] text-[11px]"
                      >
                        <div className="line-through text-[#888] truncate">{ed.originalText}</div>
                        <div className="font-medium truncate">{ed.newText}</div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Selected Overlay Controls */}
                {selectedOverlay && (
                  <div className="space-y-2.5 pt-4 border-t border-[#e2e8f0] dark:border-indigo-400/20">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold capitalize">{selectedOverlay.kind} Properties</span>
                      <button
                        onClick={() => {
                          pushHistory();
                          setOverlays((prev) => prev.filter((o) => o.id !== selectedOverlay.id));
                          setSelectedOverlayId(null);
                        }}
                        className="text-xs text-red-600 hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                    {(selectedOverlay.kind === 'link') && (
                      <input
                        value={selectedOverlay.url || ''}
                        onChange={(e) =>
                          setOverlays((prev) =>
                            prev.map((o) => (o.id === selectedOverlay.id ? { ...o, url: e.target.value } : o))
                          )
                        }
                        placeholder="https://..."
                        className="w-full px-2.5 py-1.5 text-xs rounded border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent"
                      />
                    )}
                    {['text', 'stamp', 'note'].includes(selectedOverlay.kind) && (
                      <div className="space-y-2">
                        <FontPicker
                          compact
                          label="Overlay Font (65+ Fonts)"
                          value={selectedOverlay.fontFamily || 'helvetica'}
                          onChange={(fid) =>
                            setOverlays((prev) =>
                              prev.map((o) => (o.id === selectedOverlay.id ? { ...o, fontFamily: fid } : o))
                            )
                          }
                        />
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={6}
                            max={96}
                            value={selectedOverlay.fontSizePt ?? 12}
                            onChange={(e) =>
                              setOverlays((prev) =>
                                prev.map((o) => (o.id === selectedOverlay.id ? { ...o, fontSizePt: Number(e.target.value) } : o))
                              )
                            }
                            className="w-20 px-2 py-1 text-xs font-mono rounded border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent"
                          />
                          <button
                            onClick={() =>
                              setOverlays((prev) =>
                                prev.map((o) => (o.id === selectedOverlay.id ? { ...o, bold: !o.bold } : o))
                              )
                            }
                            className={`px-2.5 py-1 text-xs font-bold rounded border ${
                              selectedOverlay.bold ? 'bg-[#0f172a] text-white border-[#0f172a]' : 'border-[#e2e8f0] dark:border-indigo-400/25'
                            }`}
                          >
                            B
                          </button>
                          <button
                            onClick={() =>
                              setOverlays((prev) =>
                                prev.map((o) => (o.id === selectedOverlay.id ? { ...o, italic: !o.italic } : o))
                              )
                            }
                            className={`px-2.5 py-1 text-xs italic font-serif rounded border ${
                              selectedOverlay.italic ? 'bg-[#0f172a] text-white border-[#0f172a]' : 'border-[#e2e8f0] dark:border-indigo-400/25'
                            }`}
                          >
                            I
                          </button>
                          <input
                            type="color"
                            value={selectedOverlay.color || '#0f172a'}
                            onChange={(e) =>
                              setOverlays((prev) =>
                                prev.map((o) => (o.id === selectedOverlay.id ? { ...o, color: e.target.value } : o))
                              )
                            }
                            className="ml-auto w-6 h-6 rounded border-0 cursor-pointer"
                          />
                        </div>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <label>
                        Width
                        <input
                          type="range"
                          min={0.03}
                          max={0.9}
                          step={0.01}
                          value={selectedOverlay.wNorm}
                          onChange={(e) =>
                            setOverlays((prev) =>
                              prev.map((o) => (o.id === selectedOverlay.id ? { ...o, wNorm: Number(e.target.value) } : o))
                            )
                          }
                          className="w-full accent-[#4f46e5]"
                        />
                      </label>
                      <label>
                        Height
                        <input
                          type="range"
                          min={0.02}
                          max={0.6}
                          step={0.01}
                          value={selectedOverlay.hNorm}
                          onChange={(e) =>
                            setOverlays((prev) =>
                              prev.map((o) => (o.id === selectedOverlay.id ? { ...o, hNorm: Number(e.target.value) } : o))
                            )
                          }
                          className="w-full accent-[#4f46e5]"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {/* Drawing & Stamp Style */}
                <div className="space-y-3 pt-4 border-t border-[#e2e8f0] dark:border-indigo-400/20">
                  <div className="text-xs font-semibold">Drawing & Stamp Style</div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {['#4f46e5', '#7c3aed', '#db2777', '#0f172a', '#15803D', '#D97706'].map((col) => (
                      <button
                        key={col}
                        onClick={() => setStrokeColor(col)}
                        className={`w-6 h-6 rounded-full border-2 ${
                          strokeColor === col ? 'border-[#0f172a] dark:border-white scale-110' : 'border-transparent'
                        }`}
                        style={{ backgroundColor: col }}
                      />
                    ))}
                    <input
                      type="color"
                      value={strokeColor}
                      onChange={(e) => setStrokeColor(e.target.value)}
                      className="w-6 h-6 rounded cursor-pointer border-0"
                    />
                  </div>
                  <FontPicker
                    compact
                    label="Default Text / Stamp Font"
                    value={overlayFontFamily}
                    onChange={setOverlayFontFamily}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[11px] text-[#566175] dark:text-[#a5b4fc]">
                      Stroke ({strokeWidth}px)
                      <input
                        type="range"
                        min={1}
                        max={8}
                        step={0.5}
                        value={strokeWidth}
                        onChange={(e) => setStrokeWidth(Number(e.target.value))}
                        className="w-full accent-[#4f46e5]"
                      />
                    </label>
                    <label className="text-[11px] text-[#566175] dark:text-[#a5b4fc]">
                      Text ({fontSizePt}pt)
                      <input
                        type="range"
                        min={8}
                        max={64}
                        value={fontSizePt}
                        onChange={(e) => setFontSizePt(Number(e.target.value))}
                        className="w-full accent-[#4f46e5]"
                      />
                    </label>
                  </div>
                  {mode === 'stamp' && (
                    <div className="flex flex-wrap gap-1.5">
                      {STAMP_PRESETS.map((st) => (
                        <button
                          key={st}
                          onClick={() => setStampText(st)}
                          className={`px-2 py-1 text-[10px] font-semibold rounded border ${
                            stampText === st
                              ? 'border-[#4f46e5] bg-[#4f46e5] text-white'
                              : 'border-[#e2e8f0] dark:border-indigo-400/25'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  )}
                  <label className="flex items-center gap-2 text-[11px] text-[#566175] dark:text-[#a5b4fc]">
                    <input
                      type="checkbox"
                      checked={rasterizeSafeRedactions}
                      onChange={(e) => setRasterizeSafeRedactions(e.target.checked)}
                      className="accent-[#4f46e5]"
                    />
                    Permanently rasterize redacted pages so text cannot be copied
                  </label>
                  <label className="flex items-center gap-2 text-[11px] text-[#566175] dark:text-[#a5b4fc]">
                    <span>Shape Fill</span>
                    <select
                      value={fillColor}
                      onChange={(e) => setFillColor(e.target.value)}
                      className="ml-auto px-2 py-1 rounded border border-[#e2e8f0] dark:border-indigo-400/20 bg-white dark:bg-[#171a42]"
                    >
                      <option value="transparent">Transparent</option>
                      <option value="#FFFFFF">White</option>
                      <option value="#FEF3C7">Soft Amber</option>
                      <option value="#FEE2E2">Soft Red</option>
                    </select>
                  </label>
                </div>
              </>
            )}

            {rightTab === 'markup' && (
              <div className="space-y-5">
                <div className="space-y-2.5">
                  <label className="flex items-center justify-between text-xs font-semibold">
                    Watermark
                    <input
                      type="checkbox"
                      checked={watermark.enabled}
                      onChange={(e) => setWatermark((w) => ({ ...w, enabled: e.target.checked }))}
                      className="accent-[#4f46e5]"
                    />
                  </label>
                  <input
                    value={watermark.text}
                    onChange={(e) => setWatermark((w) => ({ ...w, text: e.target.value }))}
                    placeholder="Watermark text"
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent"
                  />
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <label>
                      Opacity ({Math.round(watermark.opacity * 100)}%)
                      <input
                        type="range"
                        min={0.05}
                        max={0.6}
                        step={0.02}
                        value={watermark.opacity}
                        onChange={(e) => setWatermark((w) => ({ ...w, opacity: Number(e.target.value) }))}
                        className="w-full accent-[#4f46e5]"
                      />
                    </label>
                    <label>
                      Angle ({watermark.angle}°)
                      <input
                        type="range"
                        min={-90}
                        max={90}
                        value={watermark.angle}
                        onChange={(e) => setWatermark((w) => ({ ...w, angle: Number(e.target.value) }))}
                        className="w-full accent-[#4f46e5]"
                      />
                    </label>
                  </div>
                  <FontPicker
                    compact
                    label="Watermark Font"
                    value={watermark.fontFamily}
                    onChange={(fid) => setWatermark((w) => ({ ...w, fontFamily: fid }))}
                  />
                  <label className="flex items-center gap-2 text-[11px]">
                    <input
                      type="checkbox"
                      checked={watermark.tiled}
                      onChange={(e) => setWatermark((w) => ({ ...w, tiled: e.target.checked }))}
                      className="accent-[#4f46e5]"
                    />
                    Tile across entire page
                  </label>
                </div>

                <div className="space-y-2.5 pt-4 border-t border-[#e2e8f0] dark:border-indigo-400/20">
                  <label className="flex items-center justify-between text-xs font-semibold">
                    Page Numbers
                    <input
                      type="checkbox"
                      checked={pageNumbers.enabled}
                      onChange={(e) => setPageNumbers((p) => ({ ...p, enabled: e.target.checked }))}
                      className="accent-[#4f46e5]"
                    />
                  </label>
                  <select
                    value={pageNumbers.position}
                    onChange={(e) =>
                      setPageNumbers((p) => ({
                        ...p,
                        position: e.target.value as typeof p.position,
                      }))
                    }
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-white dark:bg-[#171a42]"
                  >
                    <option value="bottom-right">Bottom Right</option>
                    <option value="bottom-center">Bottom Center</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="top-right">Top Right</option>
                  </select>
                  <input
                    value={pageNumbers.format}
                    onChange={(e) => setPageNumbers((p) => ({ ...p, format: e.target.value }))}
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent"
                  />
                  <FontPicker
                    compact
                    label="Numbering Font"
                    value={pageNumbers.fontFamily}
                    onChange={(fid) => setPageNumbers((p) => ({ ...p, fontFamily: fid }))}
                  />
                </div>

                <div className="space-y-2 pt-4 border-t border-[#e2e8f0] dark:border-indigo-400/20">
                  <label className="flex items-center justify-between text-xs font-semibold">
                    Header & Footer
                    <input
                      type="checkbox"
                      checked={headerFooter.enabled}
                      onChange={(e) => setHeaderFooter((h) => ({ ...h, enabled: e.target.checked }))}
                      className="accent-[#4f46e5]"
                    />
                  </label>
                  <input
                    value={headerFooter.headerLeft}
                    onChange={(e) => setHeaderFooter((h) => ({ ...h, headerLeft: e.target.value }))}
                    placeholder="Header left ({date})"
                    className="w-full px-2.5 py-1.5 text-xs rounded border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent"
                  />
                  <input
                    value={headerFooter.footerLeft}
                    onChange={(e) => setHeaderFooter((h) => ({ ...h, footerLeft: e.target.value }))}
                    placeholder="Footer left"
                    className="w-full px-2.5 py-1.5 text-xs rounded border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent"
                  />
                  <FontPicker
                    compact
                    label="Header/Footer Font"
                    value={headerFooter.fontFamily}
                    onChange={(fid) => setHeaderFooter((h) => ({ ...h, fontFamily: fid }))}
                  />
                </div>
              </div>
            )}

            {rightTab === 'ai' && (
              <div className="flex flex-col h-full gap-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-white">
                    <span className="w-6 h-6 rounded-md bg-[#EEF2FF] dark:bg-indigo-500/20 text-[#4f46e5] dark:text-[#818cf8] flex items-center justify-center">
                      <Sparkles className="w-3.5 h-3.5" />
                    </span>
                    AI PDF Assistant
                  </div>
                  {aiMessages.length > 0 && (
                    <button
                      onClick={() => setAiMessages([])}
                      className="text-[11px] text-[#566175] hover:text-[#0F172A] dark:hover:text-white"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* Suggested Real AI Actions */}
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { id: 'summarize' as const, label: 'Summarize' },
                    { id: 'extract_entities' as const, label: 'Extract Info' },
                    { id: 'suggest_edits' as const, label: 'Proofread' },
                    { id: 'rename' as const, label: 'Smart Rename' },
                    { id: 'rewrite' as const, label: 'Rewrite Text' },
                    { id: 'translate' as const, label: 'Translate' },
                  ].map((act) => (
                    <button
                      key={act.id}
                      onClick={() => runAiHelper(act.id)}
                      disabled={aiBusy}
                      className="py-2 px-2.5 text-xs font-medium rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-[#f4f6fb] dark:bg-[#1d2152] hover:border-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-indigo-500/15 disabled:opacity-50 transition-colors text-left truncate"
                    >
                      {act.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <label className="space-y-1">
                    <span className="text-[10px] font-medium text-[#566175] dark:text-[#a5b4fc]">
                      Translate to
                    </span>
                    <input
                      value={aiLang}
                      onChange={(e) => setAiLang(e.target.value)}
                      placeholder="Spanish"
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#e2e8f0] dark:border-indigo-400/30 bg-transparent focus:outline-none focus:border-[#4f46e5]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] font-medium text-[#566175] dark:text-[#a5b4fc]">
                      Rewrite tone
                    </span>
                    <input
                      value={aiTone}
                      onChange={(e) => setAiTone(e.target.value)}
                      placeholder="executive"
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#e2e8f0] dark:border-indigo-400/30 bg-transparent focus:outline-none focus:border-[#4f46e5]"
                    />
                  </label>
                </div>

                {/* Chat Thread */}
                <div className="flex-1 min-h-[180px] max-h-[380px] overflow-y-auto space-y-3 pr-1">
                  {aiMessages.length === 0 && !aiBusy && (
                    <div className="p-4 rounded-xl border border-dashed border-[#e2e8f0] dark:border-indigo-400/30 text-center space-y-1.5">
                      <p className="text-xs font-medium text-[#0F172A] dark:text-white">
                        Ask anything about this PDF
                      </p>
                      <p className="text-[11px] text-[#566175] dark:text-[#a5b4fc] leading-relaxed">
                        Click a suggested action above or type a question below. Text is sent only when you invoke an AI request.
                      </p>
                    </div>
                  )}

                  {aiMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[92%] rounded-xl px-3 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                          msg.role === 'user'
                            ? 'bg-[#0F172A] dark:bg-[#4f46e5] text-white rounded-tr-sm'
                            : 'bg-[#eef2ff] dark:bg-[#1d2152] border border-[#e2e8f0] dark:border-indigo-400/25 text-[#0F172A] dark:text-[#e0e7ff] rounded-tl-sm'
                        }`}
                      >
                        {msg.text}
                        {msg.role === 'assistant' && (
                          <div className="mt-2 pt-1.5 border-t border-[#e2e8f0] dark:border-indigo-400/20 flex justify-end">
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(msg.text);
                                setAiCopiedId(msg.id);
                                setTimeout(() => setAiCopiedId(null), 1500);
                              }}
                              className="inline-flex items-center gap-1 text-[10px] font-medium text-[#566175] hover:text-[#4f46e5] dark:hover:text-[#818cf8]"
                            >
                              <Copy className="w-3 h-3" />
                              {aiCopiedId === msg.id ? 'Copied' : 'Copy'}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}

                  {aiBusy && (
                    <div className="p-3 rounded-xl bg-[#eef2ff] dark:bg-[#1d2152] border border-[#e2e8f0] dark:border-indigo-400/20 space-y-2">
                      <div className="flex items-center gap-2 text-xs text-[#566175] dark:text-[#a5b4fc]">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4f46e5] dark:text-[#818cf8]" />
                        Analyzing PDF content…
                      </div>
                      <div className="h-2 w-4/5 rounded bg-[#CBD5E1]/70 dark:bg-slate-600/50 animate-shimmer" />
                      <div className="h-2 w-2/3 rounded bg-[#CBD5E1]/50 dark:bg-slate-600/40 animate-shimmer" />
                    </div>
                  )}
                </div>

                {/* Chat Prompt Composer */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!aiBusy && aiQuestion.trim()) runAiHelper('qa');
                  }}
                  className="flex gap-1.5 pt-2 border-t border-[#e2e8f0] dark:border-indigo-400/20"
                >
                  <input
                    value={aiQuestion}
                    onChange={(e) => setAiQuestion(e.target.value)}
                    placeholder="Ask a question about this PDF…"
                    className="flex-1 min-w-0 px-3 py-2 text-xs rounded-lg border border-[#e2e8f0] dark:border-indigo-400/30 bg-white dark:bg-[#101230] focus:outline-none focus:border-[#4f46e5]"
                  />
                  <button
                    type="submit"
                    disabled={aiBusy || !aiQuestion.trim()}
                    className="cop-btn-primary px-3.5 py-2 rounded-lg text-xs font-semibold disabled:opacity-40 whitespace-nowrap"
                  >
                    Ask
                  </button>
                </form>
              </div>
            )}
          </div>
        </aside>
      </div>

      <SignatureModal
        open={signatureOpen}
        onClose={() => setSignatureOpen(false)}
        onSelect={(dataUrl) => {
          pushHistory();
          const obj: EditorOverlayObject = {
            id: `ov-sig-${Date.now()}`,
            pageIndex: activePageIdx,
            pageId: currentPage?.id,
            kind: 'signature',
            xNorm: 0.16,
            yNorm: 0.62,
            wNorm: 0.28,
            hNorm: 0.1,
            imageDataUrl: dataUrl,
            opacity: 1,
          };
          setOverlays((prev) => [...prev, obj]);
          setSelectedOverlayId(obj.id);
          setMode('select');
        }}
      />

      {/* Exact Final Output Preview Modal */}
      {previewOutputBytes && (
        <div className="fixed inset-0 z-50 bg-[#0f172a]/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
          <div className="w-full max-w-4xl max-h-[92vh] bg-white dark:bg-[#171a42] rounded-2xl border border-[#e2e8f0] dark:border-indigo-400/25 shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[#e2e8f0] dark:border-indigo-400/20">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-[#0f172a] dark:text-[#eef2ff]">Final Output Preview</h2>
                <p className="text-[11px] text-[#566175] dark:text-[#a5b4fc]">
                  This renders the exact PDF file bytes that will be downloaded ({formatBytes(previewOutputBytes.byteLength)}).
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const outName = fileName.toLowerCase().endsWith('.pdf')
                      ? fileName.replace(/\.pdf$/i, '_edited.pdf')
                      : `${fileName}_edited.pdf`;
                    downloadBytes(previewOutputBytes, outName);
                    showToast(`Exported ${outName} (${formatBytes(previewOutputBytes.byteLength)})`);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full cop-btn-primary text-xs font-semibold whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download This PDF
                </button>
                <button
                  onClick={() => setPreviewOutputBytes(null)}
                  className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#566175] dark:text-[#a5b4fc]"
                  aria-label="Close preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <PdfBytesPreview bytes={previewOutputBytes} title="Exact Exported Pages" maxPages={20} scale={1.35} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
