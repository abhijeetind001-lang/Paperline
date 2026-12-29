import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  FileArchive,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  Layers,
  Lock,
  MoveHorizontal,
  Scissors,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TextCursorInput,
  Undo2,
  Upload,
  Wand2,
  Zap,
} from 'lucide-react';
import { PaperlineLogoMark } from './PaperlineLogo';
import { HeroWorkspacePreview, PrivacyFlowIllustration } from './ProductVisuals';
import type { EditorToolMode } from '../lib/types';

interface HomePageProps {
  onNavigate: (route: string) => void;
  onOpenFileInEditor: (file: File) => void;
  onOpenSampleEditor: (mode?: EditorToolMode, openAi?: boolean) => void;
}

const PIPELINE_STEPS = [
  { num: '01', label: 'Merge Input Stack', meta: '3 files combined' },
  { num: '02', label: 'Delete Blank Pages', meta: '1 blank sheet removed' },
  { num: '03', label: 'Collapse Vertical Gaps', meta: '235pt empty space cut' },
  { num: '04', label: 'Replace DRAFT → FINAL', meta: '4 matches updated' },
  { num: '05', label: 'Number & Compress', meta: '1.8 MB → 420 KB' },
];

const ECOSYSTEM_PILLARS = [
  {
    id: 'organize',
    title: 'Organize & Clean',
    count: 9,
    icon: Layers,
    color: 'from-[#4f46e5] to-[#6366f1]',
    summary: 'Merge, split, reorder, extract, compress, delete blank pages, trim empty space & AI pipelines.',
    chips: ['Merge & Split', 'Trim Space', 'Compress'],
  },
  {
    id: 'edit-security',
    title: 'Edit & Security',
    count: 11,
    icon: ShieldCheck,
    color: 'from-[#7c3aed] to-[#a855f7]',
    summary: 'In-place text editing, sign, permanent redaction, watermarks, page numbers, compare & metadata.',
    chips: ['Edit Text', 'Sign & Redact', 'Compare'],
  },
  {
    id: 'convert-to',
    title: 'Convert to PDF',
    count: 4,
    icon: FileSpreadsheet,
    color: 'from-[#db2777] to-[#ec4899]',
    summary: 'Turn images, Markdown/text, CSV/JSON tables, and itemized invoices into crisp PDFs.',
    chips: ['Images → PDF', 'CSV Tables', 'Invoices'],
  },
  {
    id: 'convert-from',
    title: 'Convert from PDF',
    count: 4,
    icon: FileCode2,
    color: 'from-[#0ea5e9] to-[#4f46e5]',
    summary: 'Export high-res PNG/JPG/WebP ZIP packs, Markdown text, semantic HTML, and contact sheets.',
    chips: ['PDF → Images', 'PDF → Text', 'HTML'],
  },
  {
    id: 'tidy-utils',
    title: 'TidyFile Utilities',
    count: 6,
    icon: FileArchive,
    color: 'from-[#10b981] to-[#4f46e5]',
    summary: 'Batch rename files, optimize images, generate QR codes, manage ZIPs, SHA-256 inspect & AI assist.',
    chips: ['Batch Rename', 'QR & ZIP', 'AI Assist'],
  },
] as const;

export function HomePage({
  onNavigate,
  onOpenFileInEditor,
  onOpenSampleEditor,
}: HomePageProps) {
  const [sliderPct, setSliderPct] = useState(50);
  const [isDraggingSlider, setIsDraggingSlider] = useState(false);
  const compareRef = useRef<HTMLDivElement | null>(null);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [activePillarId, setActivePillarId] = useState<string>(ECOSYSTEM_PILLARS[0].id);

  const updateSliderFromClientX = useCallback((clientX: number) => {
    const rect = compareRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const raw = ((clientX - rect.left) / rect.width) * 100;
    const clamped = Math.max(0, Math.min(100, Math.round(raw)));
    setSliderPct(clamped);
  }, []);

  const handleComparePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setIsDraggingSlider(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSliderFromClientX(e.clientX);
  };

  const handleComparePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingSlider) return;
    updateSliderFromClientX(e.clientX);
  };

  const handleComparePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    setIsDraggingSlider(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
  };

  const handleCompareKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setSliderPct((p) => Math.max(0, p - 5));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setSliderPct((p) => Math.min(100, p + 5));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setSliderPct(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setSliderPct(100);
    }
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveStepIdx((i) => (i + 1) % PIPELINE_STEPS.length);
    }, 1800);
    return () => clearInterval(timer);
  }, []);

  const activePillar =
    ECOSYSTEM_PILLARS.find((p) => p.id === activePillarId) ?? ECOSYSTEM_PILLARS[0];

  const highlights = [
    {
      title: 'Edit Existing Text',
      desc: 'Click any line to change wording, dates, or figures with automatic background sampling.',
      icon: TextCursorInput,
      onClick: () => onOpenSampleEditor('edit-text', false),
    },
    {
      title: 'Remove Empty Space',
      desc: 'Collapse blank vertical gaps, auto-trim white margins, delete blank sheets, or crop.',
      icon: Scissors,
      onClick: () => onOpenSampleEditor('remove-space', false),
    },
    {
      title: 'AI Workflow Builder',
      desc: 'Describe any multi-step document routine in plain English and execute it instantly.',
      icon: Wand2,
      onClick: () => onNavigate('/workflows'),
    },
    {
      title: 'Hide Sensitive Data',
      desc: 'Auto-detect phone numbers, emails, addresses & IDs and redact permanently with Undo.',
      icon: ShieldAlert,
      onClick: () => onOpenSampleEditor('redact', false),
    },
    {
      title: 'Compress & Optimize',
      desc: 'Shrink PDF sizes sharply with balanced, strong, or ink-saving grayscale presets.',
      icon: Zap,
      onClick: () => onNavigate('/tools/compress-pdf'),
    },
    {
      title: 'Fast AI Assistant',
      desc: 'Summarize, extract entities, proofread, translate, and ask questions inside any PDF.',
      icon: Sparkles,
      onClick: () => onOpenSampleEditor('edit-text', true),
    },
  ];

  const handleLeft = `clamp(20px, ${sliderPct}%, calc(100% - 20px))`;

  return (
    <div className="max-w-[1140px] mx-auto px-4 sm:px-5 md:px-8 pb-20">
      {/* 1. Signature ComeOnPDF Hero with Ambient Blobs */}
      <section className="relative text-center pt-12 pb-10 md:pt-20 md:pb-12 isolate overflow-visible">
        <div
          className="cop-blob w-[340px] h-[340px] bg-[#a5b4fc] dark:bg-[#4f46e5] opacity-45 dark:opacity-25 -top-8 left-[2%] -z-10"
          aria-hidden="true"
        />
        <div
          className="cop-blob w-[320px] h-[320px] bg-[#f5d0fe] dark:bg-[#7c3aed] opacity-45 dark:opacity-20 top-12 right-[4%] -z-10"
          style={{ animationDelay: '-6s' }}
          aria-hidden="true"
        />

        <p className="text-xs font-semibold text-[#4f46e5] dark:text-[#a5b4fc] tracking-wide mb-4">
          Free browser-first studio · No signup · No watermark
        </p>

        <h1
          className="font-display font-bold tracking-[-0.03em] leading-[1.08] max-w-[19ch] mx-auto text-balance text-[#0f172a] dark:text-[#eef2ff]"
          style={{ fontSize: 'clamp(2.2rem, 5.6vw, 4.1rem)' }}
        >
          Every PDF tool &{' '}
          <span className="cop-grad-text">AI workflow</span>{' '}
          in one calm workspace.
        </h1>

        <p className="mt-5 text-[15px] sm:text-lg text-[#566175] dark:text-[#c7d2fe]/80 max-w-[56ch] mx-auto leading-relaxed">
          Edit existing PDF text right in place, remove empty space automatically, hide sensitive data in one click, and automate workflows with fast AI.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
          <button
            onClick={() => onOpenSampleEditor('edit-text', false)}
            className="cop-btn-primary inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full text-[15px] font-bold whitespace-nowrap"
          >
            Open PDF Editor
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => onNavigate('/tools')}
            className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-white dark:bg-[#171a42] border border-[#cbd5e1] dark:border-indigo-400/30 text-[#0f172a] dark:text-[#eef2ff] text-[15px] font-semibold hover:border-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#1e2252] transition-all whitespace-nowrap"
          >
            Explore All 35 Tools
          </button>
        </div>

        {/* Live Interactive Editor Preview Window */}
        <div className="mt-10 sm:mt-12 text-left">
          <HeroWorkspacePreview
            onOpenFile={onOpenFileInEditor}
            onOpenSampleEditor={() => onOpenSampleEditor('edit-text', false)}
          />
        </div>
      </section>

      {/* 2. Flagship 6-Card ComeOnPDF Rotating Icon-Tile Showcase */}
      <section className="mt-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#4f46e5] dark:text-[#a5b4fc] mb-1">
              Core Capabilities
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Built for real document work
            </h2>
          </div>
          <button
            onClick={() => onNavigate('/features')}
            className="text-sm font-semibold text-[#4f46e5] dark:text-[#a5b4fc] hover:underline underline-offset-4 self-start sm:self-auto"
          >
            View full feature tour →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {highlights.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.title}
                onClick={item.onClick}
                className="cop-card text-left p-5 flex items-center gap-4 w-full"
              >
                <div className="cop-card-icon w-12 h-12 rounded-xl flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-display font-bold text-[15px] text-[#0f172a] dark:text-[#eef2ff]">
                    {item.title}
                  </div>
                  <p className="text-xs text-[#566175] dark:text-[#c7d2fe]/75 mt-0.5 leading-relaxed line-clamp-2">
                    {item.desc}
                  </p>
                </div>
                <ArrowRight className="cop-card-arrow w-4 h-4 shrink-0" />
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Visual Ecosystem Diagram (Replaces 35-tool card dump with an interactive hub diagram + button!) */}
      <section className="mt-14 rounded-[24px] bg-white dark:bg-[#171a42] border border-[#e2e8f0] dark:border-indigo-400/20 p-6 sm:p-10 shadow-[0_12px_36px_rgba(15,23,42,0.06)] space-y-8 overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-xl">
            <div className="text-xs font-bold text-[#4f46e5] dark:text-[#a5b4fc]">
              Unified Toolkit Architecture
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              35 PDF & file tools connected in one engine
            </h2>
            <p className="text-sm text-[#566175] dark:text-[#c7d2fe]/80 leading-relaxed">
              Instead of cluttering your homepage with dozens of buttons, every tool routes through one private local browser engine. Click any branch to see what it handles.
            </p>
          </div>
          <button
            onClick={() => onNavigate('/tools')}
            className="cop-btn-primary inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-sm font-bold whitespace-nowrap self-start md:self-auto"
          >
            Open All 35 Tools
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Interactive Hub-and-Spoke Visual Diagram */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center relative">
          {/* Left: Input Sources */}
          <div className="lg:col-span-3 space-y-2.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#566175] dark:text-[#a5b4fc] mb-2">
              1 · Any Input
            </div>
            {[
              { icon: FileText, label: 'PDFs & Scans', sub: 'Invoices, contracts, slides' },
              { icon: FileImage, label: 'Images', sub: 'JPG, PNG, WebP photos' },
              { icon: FileSpreadsheet, label: 'Data & Text', sub: 'CSV, JSON, Markdown' },
              { icon: FileArchive, label: 'ZIP & Batches', sub: 'Multi-file archives' },
            ].map((inp) => {
              const Icon = inp.icon;
              return (
                <div
                  key={inp.label}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-[#f4f6fb] dark:bg-[#101230] border border-[#e2e8f0] dark:border-indigo-400/20"
                >
                  <div className="w-8 h-8 rounded-lg bg-white dark:bg-[#171a42] text-[#4f46e5] dark:text-[#818cf8] flex items-center justify-center border border-[#e2e8f0] dark:border-indigo-400/20 shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#0f172a] dark:text-[#eef2ff] truncate">{inp.label}</div>
                    <div className="text-[10px] text-[#566175] dark:text-[#a5b4fc] truncate">{inp.sub}</div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Center: Paperline Engine Hub with Animated Connector SVG */}
          <div className="lg:col-span-4 flex flex-col items-center justify-center py-4 relative">
            {/* Desktop connecting SVG lines */}
            <svg
              className="hidden lg:block absolute inset-0 w-full h-full pointer-events-none"
              viewBox="0 0 360 280"
              fill="none"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M0 40 C 70 40, 90 140, 145 140" stroke="#818cf8" strokeOpacity="0.4" strokeWidth="2" strokeDasharray="5 5" />
              <path d="M0 105 C 65 105, 90 140, 145 140" stroke="#818cf8" strokeOpacity="0.4" strokeWidth="2" strokeDasharray="5 5" />
              <path d="M0 175 C 65 175, 90 140, 145 140" stroke="#818cf8" strokeOpacity="0.4" strokeWidth="2" strokeDasharray="5 5" />
              <path d="M0 240 C 70 240, 90 140, 145 140" stroke="#818cf8" strokeOpacity="0.4" strokeWidth="2" strokeDasharray="5 5" />

              <path d="M215 140 C 270 140, 290 35, 360 35" stroke="#7c3aed" strokeOpacity="0.45" strokeWidth="2" strokeDasharray="5 5" />
              <path d="M215 140 C 270 140, 290 88, 360 88" stroke="#7c3aed" strokeOpacity="0.45" strokeWidth="2" strokeDasharray="5 5" />
              <path d="M215 140 C 270 140, 290 140, 360 140" stroke="#db2777" strokeOpacity="0.45" strokeWidth="2" strokeDasharray="5 5" />
              <path d="M215 140 C 270 140, 290 192, 360 192" stroke="#4f46e5" strokeOpacity="0.45" strokeWidth="2" strokeDasharray="5 5" />
              <path d="M215 140 C 270 140, 290 245, 360 245" stroke="#10b981" strokeOpacity="0.45" strokeWidth="2" strokeDasharray="5 5" />
            </svg>

            <div className="relative z-10 flex flex-col items-center">
              <div className="w-28 h-28 rounded-full bg-gradient-to-tr from-[#4f46e5]/15 via-[#7c3aed]/15 to-[#db2777]/15 dark:from-[#4f46e5]/25 dark:to-[#db2777]/20 flex items-center justify-center border border-indigo-300/60 dark:border-indigo-400/35 shadow-[0_14px_40px_rgba(79,70,229,0.2)]">
                <div className="w-20 h-20 rounded-2xl bg-white dark:bg-[#101230] border border-[#e2e8f0] dark:border-indigo-400/30 shadow-md flex items-center justify-center">
                  <PaperlineLogoMark size={46} />
                </div>
              </div>
              <div className="mt-3 text-center">
                <div className="font-display font-bold text-base text-[#0f172a] dark:text-[#eef2ff]">
                  Paperline Engine
                </div>
                <div className="font-mono text-[11px] text-[#4f46e5] dark:text-[#a5b4fc] mt-0.5">
                  35 Tools · Local Browser · $0
                </div>
              </div>
            </div>
          </div>

          {/* Right: 5 Interactive Category Branches */}
          <div className="lg:col-span-5 space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#566175] dark:text-[#a5b4fc] mb-2">
              2 · 5 Specialized Tool Suites (35 Total)
            </div>
            {ECOSYSTEM_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              const isSelected = activePillarId === pillar.id;
              return (
                <button
                  key={pillar.id}
                  onClick={() => setActivePillarId(pillar.id)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-[#eef2ff] dark:bg-indigo-500/20 border-[#4f46e5] shadow-sm translate-x-0.5'
                      : 'bg-[#f4f6fb] dark:bg-[#101230] border-[#e2e8f0] dark:border-indigo-400/20 hover:border-[#4f46e5]/50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-lg bg-gradient-to-br ${pillar.color} text-white flex items-center justify-center shrink-0`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0f172a] dark:text-[#eef2ff] truncate">
                        {pillar.title}
                      </div>
                      <div className="text-[10px] text-[#566175] dark:text-[#a5b4fc] truncate">
                        {pillar.chips.join(' · ')}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-[#4f46e5] dark:text-[#c7d2fe] shrink-0">
                    {pillar.count} tools
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Branch Preview Bar */}
        <div className="rounded-2xl bg-[#f4f6fb] dark:bg-[#101230] border border-[#e2e8f0] dark:border-indigo-400/20 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="font-display font-bold text-sm text-[#0f172a] dark:text-[#eef2ff]">
              {activePillar.title} ({activePillar.count} tools):{' '}
            </span>
            <span className="text-xs sm:text-sm text-[#566175] dark:text-[#c7d2fe]/80">
              {activePillar.summary}
            </span>
          </div>
          <button
            onClick={() => onNavigate('/tools')}
            className="text-xs font-bold text-[#4f46e5] dark:text-[#a5b4fc] hover:underline underline-offset-4 whitespace-nowrap shrink-0 inline-flex items-center gap-1"
          >
            Browse these tools
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* 4. Interactive Before / After Live Comparison Card — FULL 0% TO 100% DIRECT POINTER SLIDER */}
      <section className="mt-14 rounded-[24px] bg-white dark:bg-[#171a42] border border-[#e2e8f0] dark:border-indigo-400/20 p-5 sm:p-10 shadow-[0_10px_30px_rgba(15,23,42,0.06)] space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-[#4f46e5] dark:text-[#a5b4fc]">
              Live Interactive Preview
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Edit text & remove empty space in seconds
            </h2>
            <p className="text-sm text-[#566175] dark:text-[#c7d2fe]/80">
              Drag all the way left or right to compare the original draft with the cleaned result.
            </p>
          </div>
          <button
            onClick={() => onOpenSampleEditor('remove-space', false)}
            className="text-sm font-bold text-[#4f46e5] dark:text-[#a5b4fc] hover:underline underline-offset-4 whitespace-nowrap inline-flex items-center gap-1.5"
          >
            Test on real sample PDF
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div
          ref={compareRef}
          onPointerDown={handleComparePointerDown}
          onPointerMove={handleComparePointerMove}
          onPointerUp={handleComparePointerUp}
          onPointerCancel={handleComparePointerUp}
          onKeyDown={handleCompareKeyDown}
          role="slider"
          tabIndex={0}
          aria-label="Compare before and after PDF cleanup"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={sliderPct}
          className="relative aspect-[4/3] sm:aspect-[16/8.5] rounded-2xl overflow-hidden border border-[#cbd5e1] dark:border-indigo-400/30 bg-white select-none touch-none cursor-ew-resize focus:outline-none focus:ring-2 focus:ring-[#4f46e5] focus:ring-offset-2 dark:focus:ring-offset-[#101230]"
        >
          {/* AFTER */}
          <div className="pointer-events-none absolute inset-0 bg-[#f8fafc] p-5 sm:p-10 flex flex-col justify-between">
            <div className="space-y-4 sm:space-y-5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <div className="text-[10px] font-mono text-[#4f46e5] font-semibold">PAPERLINE STUDIO</div>
                  <div className="font-display text-lg sm:text-3xl font-bold text-slate-900">
                    Proposal & Invoice — <span className="text-emerald-600">FINAL</span>
                  </div>
                </div>
                <div className="text-right font-mono text-[11px] sm:text-xs text-slate-500">
                  <div>2026 Edition</div>
                  <div className="text-emerald-600 font-semibold">Cleaned</div>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 max-w-xl leading-relaxed">
                Updated wording, corrected dates, tightened margins, and zero blank filler bands. Ready for client sign-off.
              </p>
              <div className="rounded-xl border border-slate-200 overflow-hidden text-[11px] sm:text-xs">
                <div className="grid grid-cols-3 bg-[#101230] text-white px-3 sm:px-4 py-2 font-semibold">
                  <span>Deliverable</span>
                  <span className="text-right">Hours</span>
                  <span className="text-right">Amount</span>
                </div>
                <div className="grid grid-cols-3 px-3 sm:px-4 py-2.5 bg-white text-slate-800 border-t border-slate-100 tabular-nums">
                  <span>Editorial PDF System</span>
                  <span className="text-right font-mono">24 hrs</span>
                  <span className="text-right font-mono font-semibold">$2,400</span>
                </div>
                <div className="grid grid-cols-3 px-3 sm:px-4 py-2.5 bg-indigo-50/60 text-slate-800 border-t border-slate-100 tabular-nums">
                  <span>AI Automation Pipeline</span>
                  <span className="text-right font-mono">12 hrs</span>
                  <span className="text-right font-mono font-semibold">$1,200</span>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono text-slate-500 border-t border-slate-200 pt-2.5">
              <span>After · 235pt empty space removed</span>
              <span>Page 1 of 2</span>
            </div>
          </div>

          {/* BEFORE */}
          <div
            className="pointer-events-none absolute inset-0 bg-white p-5 sm:p-10 flex flex-col justify-between overflow-hidden"
            style={{ clipPath: `inset(0 ${100 - sliderPct}% 0 0)` }}
          >
            <div className="space-y-3 sm:space-y-4">
              <div className="border-b border-slate-200 pb-3">
                <div className="text-[10px] font-mono text-slate-400">ORIGINAL DRAFT</div>
                <div className="font-display text-lg sm:text-3xl font-bold text-slate-900">
                  Proposal & Invoice — <span className="bg-amber-200/80 px-1 rounded">DRAFT</span>
                </div>
              </div>
              <div className="h-16 sm:h-28 gap-hatch border-y border-dashed border-[#4f46e5] flex items-center justify-center rounded-lg">
                <span className="px-3 py-1 rounded-full bg-[#101230] text-white font-mono text-[10px] font-semibold">
                  118pt Empty Vertical Space
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 max-w-md">
                Outdated 2025 references and oversized blank spacing scattered across the page.
              </p>
              <div className="h-10 sm:h-16 gap-hatch border-y border-dashed border-[#7c3aed] flex items-center justify-center rounded-lg">
                <span className="px-3 py-1 rounded-full bg-[#101230] text-white font-mono text-[10px] font-semibold">
                  74pt Empty Band Detected
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono text-slate-400">
              <span>Before · Unedited draft</span>
              <span>Unnumbered</span>
            </div>
          </div>

          {/* Dividing line reaches exact 0% left edge and 100% right edge */}
          {sliderPct > 0 && sliderPct < 100 && (
            <div
              className="pointer-events-none absolute inset-y-0 w-[2px] bg-gradient-to-b from-[#4f46e5] via-[#7c3aed] to-[#db2777] z-20"
              style={{ left: `${sliderPct}%`, transform: 'translateX(-50%)' }}
            />
          )}

          {/* Handle glides cleanly edge-to-edge without clipping at 0% or 100% */}
          <div
            className={`pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 sm:w-11 sm:h-11 rounded-full cop-btn-primary flex items-center justify-center z-20 shadow-lg transition-transform ${
              isDraggingSlider ? 'scale-110' : ''
            }`}
            style={{ left: handleLeft }}
          >
            <MoveHorizontal className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </div>
        <div className="flex items-center justify-between text-[11px] font-mono text-[#566175] dark:text-[#a5b4fc]">
          <button
            type="button"
            onClick={() => setSliderPct(0)}
            className={`hover:text-[#4f46e5] transition-colors ${sliderPct === 0 ? 'font-bold text-[#4f46e5] dark:text-white' : ''}`}
          >
            ← 100% After
          </button>
          <span className="tabular-nums">{sliderPct}%</span>
          <button
            type="button"
            onClick={() => setSliderPct(100)}
            className={`hover:text-[#4f46e5] transition-colors ${sliderPct === 100 ? 'font-bold text-[#4f46e5] dark:text-white' : ''}`}
          >
            100% Before →
          </button>
        </div>
      </section>

      {/* 5. Soft Gradient Band — AI Automated Workflow Builder */}
      <section className="cop-band mt-14 rounded-[24px] p-6 sm:p-10 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4f46e5] dark:text-[#c4b5fd]">
              <Sparkles className="w-3.5 h-3.5" />
              AI-Powered Automation
            </div>
            <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight leading-[1.1] text-[#0f172a] dark:text-[#eef2ff]">
              Describe your workflow once. Run it on any batch.
            </h2>
            <p className="text-sm sm:text-[15px] text-[#566175] dark:text-[#c7d2fe]/80 leading-relaxed">
              Type a plain-English request like “merge these invoices, remove blank pages, trim empty space, replace DRAFT with FINAL, add page numbers, and compress.” Paperline builds and executes the pipeline locally.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                onClick={() => onNavigate('/workflows')}
                className="cop-btn-primary inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-bold"
              >
                Launch Workflow Builder
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onNavigate('/features')}
                className="px-5 py-3 rounded-full bg-white/80 dark:bg-[#101230]/60 border border-[#cbd5e1] dark:border-indigo-400/30 text-sm font-semibold hover:border-[#4f46e5] transition-colors"
              >
                See All Capabilities
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-2.5">
            {PIPELINE_STEPS.map((st, idx) => {
              const isActive = idx === activeStepIdx;
              const isDone = idx < activeStepIdx;
              return (
                <button
                  key={st.num}
                  onClick={() => setActiveStepIdx(idx)}
                  className={`w-full text-left px-4 py-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                    isActive
                      ? 'bg-white dark:bg-[#101230] border-[#4f46e5] shadow-[0_8px_24px_rgba(79,70,229,0.16)] translate-x-1'
                      : 'bg-white/75 dark:bg-[#101230]/50 border-[#e2e8f0] dark:border-indigo-400/15'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 ${
                        isActive
                          ? 'cop-btn-primary'
                          : isDone
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                            : 'bg-[#eef2ff] dark:bg-indigo-500/15 text-[#4f46e5] dark:text-[#a5b4fc]'
                      }`}
                    >
                      {isDone ? <Check className="w-3.5 h-3.5" /> : st.num}
                    </span>
                    <span className="font-display font-semibold text-sm text-[#0f172a] dark:text-[#eef2ff] truncate">
                      {st.label}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[#566175] dark:text-[#a5b4fc] whitespace-nowrap shrink-0">
                    {st.meta}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Smart Suggestions Preview Strip */}
      <section className="mt-14 rounded-[24px] bg-white dark:bg-[#171a42] border border-[#e2e8f0] dark:border-indigo-400/20 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-md">
          <div className="text-xs font-bold text-[#4f46e5] dark:text-[#a5b4fc] inline-flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5" />
            Smart Upload Detection
          </div>
          <h2 className="font-display text-2xl font-bold tracking-tight">
            Instant suggestions right above your PDF
          </h2>
          <p className="text-sm text-[#566175] dark:text-[#c7d2fe]/80 leading-relaxed">
            The moment you open a file in Edit PDF, Paperline spots phone numbers, emails, addresses, blank gaps, and drafts—offering one-click fixes with an instant Undo button.
          </p>
        </div>

        <div className="flex-1 bg-[#f4f6fb] dark:bg-[#101230] border border-[#e2e8f0] dark:border-indigo-400/20 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#4f46e5] dark:text-[#a5b4fc]">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Smart Suggestions for this PDF
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-500/20 text-[#4f46e5] dark:text-[#c7d2fe]">
              <Undo2 className="w-3 h-3" />
              Undo
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-400/30 bg-rose-50/70 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              Hide Sensitive Data (3)
            </span>
            <span className="px-3 py-2 rounded-xl border border-indigo-200 dark:border-indigo-400/30 bg-indigo-50/70 dark:bg-indigo-500/10 text-[#4f46e5] dark:text-[#c7d2fe] text-xs font-semibold">
              Remove Empty Space (2)
            </span>
            <span className="px-3 py-2 rounded-xl border border-amber-200 dark:border-amber-400/30 bg-amber-50/70 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs font-semibold">
              Delete Blank Pages (1)
            </span>
            <span className="px-3 py-2 rounded-xl border border-violet-200 dark:border-violet-400/30 bg-violet-50/70 dark:bg-violet-500/10 text-violet-700 dark:text-violet-300 text-xs font-semibold">
              Replace DRAFT → FINAL
            </span>
          </div>
        </div>
      </section>

      {/* 7. How Your Privacy Works + Why Paperline */}
      <section className="mt-14 space-y-6">
        <div className="flex items-end justify-between gap-4 flex-wrap">
          <div>
            <p className="text-xs font-bold text-[#4f46e5] dark:text-[#a5b4fc] mb-1">
              Privacy-First Architecture
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Why people switch to Paperline
            </h2>
          </div>
          <button
            onClick={() => onNavigate('/pricing')}
            className="text-sm font-semibold text-[#4f46e5] dark:text-[#a5b4fc] hover:underline underline-offset-4"
          >
            Compare vs paid tools →
          </button>
        </div>

        <PrivacyFlowIllustration />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: Lock, title: 'Private by default', desc: 'All 33 core PDF & file tools run inside your own browser memory.' },
            { icon: ShieldCheck, title: 'No signup, no watermark', desc: 'Open, edit, clean, and export production files immediately.' },
            { icon: Zap, title: 'Zero upload waiting', desc: 'Instant processing using your own CPU and canvas rendering.' },
            { icon: Sparkles, title: 'Fast optional AI', desc: 'Smart local suggestions plus ultra-fast Flash Lite AI when needed.' },
          ].map((c) => {
            const Icon = c.icon;
            return (
              <div
                key={c.title}
                className="p-5 rounded-[14px] bg-white dark:bg-[#171a42] border border-[#e2e8f0] dark:border-indigo-400/20 space-y-2.5"
              >
                <div className="w-10 h-10 rounded-xl bg-[#eef2ff] dark:bg-indigo-500/15 text-[#4f46e5] dark:text-[#a5b4fc] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-display font-bold text-[15px]">{c.title}</h3>
                <p className="text-xs text-[#566175] dark:text-[#c7d2fe]/75 leading-relaxed">{c.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 8. Final High-Impact CTA Banner */}
      <section className="mt-16 rounded-[28px] bg-gradient-to-br from-[#101230] via-[#1d1f54] to-[#2d1a5e] text-white p-8 sm:p-12 text-center relative overflow-hidden">
        <div
          className="cop-blob w-[280px] h-[280px] bg-[#4f46e5] opacity-35 -top-16 -left-10"
          aria-hidden="true"
        />
        <div
          className="cop-blob w-[260px] h-[260px] bg-[#db2777] opacity-25 -bottom-16 -right-10"
          style={{ animationDelay: '-4s' }}
          aria-hidden="true"
        />
        <div className="relative z-10 max-w-2xl mx-auto space-y-5">
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
            Ready to edit smarter without paying or signing up?
          </h2>
          <p className="text-sm sm:text-base text-indigo-100/80 leading-relaxed">
            Jump straight into the PDF editor, automate multi-step workflows with AI, or explore all 35 free tools in the directory.
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
            <label className="cursor-pointer cop-btn-primary inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full text-sm font-bold whitespace-nowrap">
              <Upload className="w-4 h-4" />
              Open Your PDF
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onOpenFileInEditor(f);
                }}
              />
            </label>
            <button
              onClick={() => onNavigate('/tools')}
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/25 text-sm font-semibold transition-colors whitespace-nowrap"
            >
              Go to All 35 Tools
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
