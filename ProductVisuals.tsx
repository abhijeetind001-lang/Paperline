import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  FileText,
  HardDrive,
  Lock,
  Scissors,
  Sparkles,
  TextCursorInput,
  Upload,
} from 'lucide-react';

interface HeroWorkspacePreviewProps {
  onOpenFile: (file: File) => void;
  onOpenSampleEditor: () => void;
}

export function HeroWorkspacePreview({
  onOpenFile,
  onOpenSampleEditor,
}: HeroWorkspacePreviewProps) {
  const [dragging, setDragging] = useState(false);
  const [activeDocPage, setActiveDocPage] = useState<1 | 2>(1);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'))) {
      onOpenFile(file);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`relative w-full rounded-2xl bg-white dark:bg-[#171a42] border transition-all overflow-hidden shadow-[0_24px_64px_-20px_rgba(15,23,42,0.12)] dark:shadow-[0_24px_64px_-20px_rgba(0,0,0,0.6)] ${
        dragging
          ? 'border-[#4f46e5] ring-4 ring-[#4f46e5]/12'
          : 'border-[#e2e8f0] dark:border-indigo-400/30/60'
      }`}
    >
      {/* Drag overlay */}
      {dragging && (
        <div className="absolute inset-0 z-30 bg-[#EEF2FF]/95 dark:bg-[#101230]/95 backdrop-blur-sm flex flex-col items-center justify-center gap-2 text-center p-6">
          <div className="w-12 h-12 rounded-xl bg-[#4f46e5] text-white flex items-center justify-center">
            <Upload className="w-5 h-5" />
          </div>
          <p className="font-display font-semibold text-base text-[#0F172A] dark:text-white">
            Drop your PDF to open it in Paperline Editor
          </p>
          <p className="text-xs text-[#566175] dark:text-[#a5b4fc]">
            Processed locally in your browser · No upload
          </p>
        </div>
      )}

      {/* Window Chrome */}
      <div className="flex items-center justify-between gap-4 px-4 h-11 border-b border-[#e2e8f0] dark:border-indigo-400/20 bg-[#f4f6fb] dark:bg-[#0d0f28]">
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="w-3.5 h-3.5 text-[#4f46e5] dark:text-[#818cf8] shrink-0" />
          <span className="font-mono text-xs text-[#475569] dark:text-[#c7d2fe] truncate">
            quarterly-proposal-2026.pdf
          </span>
          <span className="text-xs text-[#94A3B8] hidden sm:inline">·</span>
          <span className="text-xs text-[#566175] dark:text-[#a5b4fc] hidden sm:inline tabular-nums">
            2 pages
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#0F172A] text-white dark:bg-white dark:text-[#101230] hover:opacity-90 transition-opacity whitespace-nowrap">
            <Upload className="w-3 h-3" />
            Upload PDF
            <input
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onOpenFile(file);
              }}
            />
          </label>
        </div>
      </div>

      {/* Studio Body Preview */}
      <div className="grid grid-cols-1 md:grid-cols-12 min-h-[340px]">
        {/* Left Thumbnail Rail */}
        <div className="hidden md:flex md:col-span-3 flex-col gap-3 p-4 border-r border-[#e2e8f0] dark:border-indigo-400/20 bg-[#f4f6fb] dark:bg-[#0d0f28]">
          <div className="text-[11px] font-medium text-[#566175] dark:text-[#a5b4fc]">
            Pages
          </div>
          {[1, 2].map((num) => (
            <button
              key={num}
              onClick={() => setActiveDocPage(num as 1 | 2)}
              className={`w-full text-left p-2 rounded-lg border transition-all ${
                activeDocPage === num
                  ? 'border-[#4f46e5] bg-white dark:bg-[#171a42] shadow-xs'
                  : 'border-[#e2e8f0] dark:border-indigo-400/20 bg-white/60 dark:bg-[#171a42]/50 hover:border-[#CBD5E1]'
              }`}
            >
              <div className="aspect-[8.5/10] w-full rounded bg-[#F8FAFC] dark:bg-[#1d2152] border border-[#e2e8f0] dark:border-indigo-400/30/60 p-2 flex flex-col gap-1.5">
                <div className="h-1.5 w-10 rounded bg-[#0F172A]/75 dark:bg-slate-200/75" />
                <div className="h-1 w-full rounded bg-[#CBD5E1] dark:bg-slate-600" />
                <div className="h-1 w-4/5 rounded bg-[#CBD5E1] dark:bg-slate-600" />
                {num === 1 ? (
                  <div className="mt-1 p-1.5 rounded bg-[#EEF2FF] dark:bg-[#4f46e5]/20 border border-[#c7d2fe] dark:border-[#818cf8]/30">
                    <div className="h-1 w-8 rounded bg-[#4f46e5]/70 dark:bg-[#818cf8]" />
                  </div>
                ) : (
                  <div className="mt-auto grid grid-cols-3 gap-1">
                    <div className="h-3 rounded bg-[#e2e8f0] dark:bg-slate-700" />
                    <div className="h-3 rounded bg-[#e2e8f0] dark:bg-slate-700" />
                    <div className="h-3 rounded bg-[#e2e8f0] dark:bg-slate-700" />
                  </div>
                )}
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono text-[#566175] dark:text-[#a5b4fc]">
                <span>0{num}</span>
                <span>{num === 1 ? 'Brief' : 'Fees'}</span>
              </div>
            </button>
          ))}
        </div>

        {/* Center Document Sheet Canvas */}
        <div className="md:col-span-6 p-5 sm:p-7 drafting-grid bg-[#eef2ff]/75 dark:bg-[#101230] flex items-center justify-center">
          <div className="w-full max-w-[360px] bg-white rounded-lg border border-[#E2E8F0] shadow-[0_8px_30px_rgba(15,23,42,0.08)] p-5 sm:p-6 space-y-4 text-left animate-float-subtle">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <div className="font-mono text-[10px] text-[#566175]">
                  {activeDocPage === 1 ? 'EXECUTIVE BRIEF' : 'PROJECT ESTIMATE'}
                </div>
                <div className="font-display font-bold text-sm text-[#0F172A] mt-0.5">
                  {activeDocPage === 1 ? 'Website Redesign Scope' : 'Deliverables & Schedule'}
                </div>
              </div>
              <span className="font-mono text-[10px] text-[#566175] tabular-nums">
                2026-04
              </span>
            </div>

            {activeDocPage === 1 ? (
              <div className="space-y-3">
                <div className="p-2.5 rounded-md border border-[#4f46e5]/45 bg-[#EEF2FF]/70 relative">
                  <div className="text-[11px] text-[#0F172A] font-medium leading-snug">
                    Updated terms effective May 1, 2026 across all regional offices.
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono text-[#4f46e5]">
                    <span className="inline-flex items-center gap-1">
                      <TextCursorInput className="w-3 h-3" />
                      Editable text block
                    </span>
                    <span>10.5pt</span>
                  </div>
                </div>

                <div className="space-y-1.5 pt-1">
                  <div className="h-1.5 w-full rounded bg-slate-200" />
                  <div className="h-1.5 w-11/12 rounded bg-slate-200" />
                  <div className="h-1.5 w-3/4 rounded bg-slate-200" />
                </div>

                <div className="h-9 rounded-md border border-dashed border-[#4f46e5]/45 gap-hatch flex items-center justify-between px-2.5 text-[10px] font-mono text-[#4f46e5]">
                  <span className="inline-flex items-center gap-1">
                    <Scissors className="w-3 h-3" />
                    Empty band detected
                  </span>
                  <span>-48pt</span>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 text-[11px] text-slate-700">
                <div className="grid grid-cols-3 font-semibold text-[#0F172A] border-b border-slate-100 pb-1.5">
                  <span>Item</span>
                  <span className="text-right">Days</span>
                  <span className="text-right">Total</span>
                </div>
                <div className="grid grid-cols-3 font-mono tabular-nums">
                  <span className="font-sans">UI System</span>
                  <span className="text-right text-slate-500">06</span>
                  <span className="text-right">$3,200</span>
                </div>
                <div className="grid grid-cols-3 font-mono tabular-nums">
                  <span className="font-sans">Workflows</span>
                  <span className="text-right text-slate-500">04</span>
                  <span className="text-right">$2,100</span>
                </div>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between font-semibold text-[#0F172A]">
                  <span>Total Due</span>
                  <span className="font-mono tabular-nums text-[#4f46e5]">$5,300</span>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-mono text-slate-400">
              <span>Paperline Studio</span>
              <span className="tabular-nums">Page {activeDocPage} of 2</span>
            </div>
          </div>
        </div>

        {/* Right Quick Action Rail */}
        <div className="md:col-span-3 p-4 border-t md:border-t-0 md:border-l border-[#e2e8f0] dark:border-indigo-400/20 bg-white dark:bg-[#171a42] flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="text-[11px] font-medium text-[#566175] dark:text-[#a5b4fc] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#4f46e5] dark:text-[#818cf8]" />
              Quick actions
            </div>
            <div className="space-y-2 text-xs">
              {[
                { label: 'Edit existing text', done: true },
                { label: 'Remove empty space', done: true },
                { label: 'Summarize with AI', done: false },
                { label: 'Compress & download', done: false },
              ].map((step) => (
                <div
                  key={step.label}
                  className="flex items-center gap-2 text-[#475569] dark:text-[#c7d2fe]"
                >
                  <span
                    className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                      step.done
                        ? 'bg-[#EEF2FF] text-[#4f46e5] dark:bg-[#818cf8]/20 dark:text-[#93AEFF]'
                        : 'border border-[#CBD5E1] dark:border-indigo-400/30'
                    }`}
                  >
                    {step.done && <Check className="w-2.5 h-2.5" />}
                  </span>
                  <span className="truncate">{step.label}</span>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={onOpenSampleEditor}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/30 text-xs font-semibold text-[#0F172A] dark:text-white hover:border-[#4f46e5] hover:bg-[#EEF2FF]/60 dark:hover:bg-[#818cf8]/10 transition-colors"
          >
            Try live sample
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function AboutDocumentIllustration() {
  return (
    <div className="w-full h-full min-h-[300px] rounded-2xl bg-[#eef2ff] dark:bg-[#171a42] border border-[#e2e8f0] dark:border-indigo-400/20 drafting-grid flex items-center justify-center p-8 relative overflow-hidden">
      <div className="relative w-full max-w-[320px] aspect-[4/3]">
        {/* Back Layer */}
        <div
          className="absolute inset-x-4 top-6 bottom-0 rounded-xl bg-white dark:bg-[#1d2152] border border-[#e2e8f0] dark:border-indigo-400/25 shadow-sm"
          style={{ transform: 'rotate(-5deg) translate(-12px, 6px)' }}
        />
        {/* Middle Layer */}
        <div
          className="absolute inset-x-3 top-3 bottom-2 rounded-xl bg-white dark:bg-[#1A2136] border border-[#CBD5E1] dark:border-slate-600/70 shadow-md"
          style={{ transform: 'rotate(3deg) translate(10px, 2px)' }}
        />
        {/* Front Crisp PDF Document */}
        <div className="absolute inset-x-2 top-0 bottom-4 rounded-xl bg-white dark:bg-[#1E2640] border border-[#CBD5E1] dark:border-slate-600 shadow-lg p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-[#0F172A] dark:bg-white text-white dark:text-[#101230] flex items-center justify-center font-display font-bold text-xs">
                P
              </div>
              <div className="space-y-1">
                <div className="h-2 w-20 rounded bg-[#0F172A]/85 dark:bg-white/85" />
                <div className="h-1.5 w-12 rounded bg-[#94A3B8]/50" />
              </div>
            </div>
            <span className="font-mono text-[10px] text-[#4f46e5] dark:text-[#818cf8]">
              PDF/A
            </span>
          </div>

          <div className="space-y-2.5">
            <div className="h-2 w-full rounded bg-[#e2e8f0] dark:bg-slate-600/60" />
            <div className="h-2 w-11/12 rounded bg-[#e2e8f0] dark:bg-slate-600/60" />
            <div className="h-8 w-full rounded-md border border-[#c7d2fe] dark:border-[#818cf8]/40 bg-[#EEF2FF]/70 dark:bg-[#4f46e5]/15 flex items-center px-3 gap-2">
              <TextCursorInput className="w-3.5 h-3.5 text-[#4f46e5] dark:text-[#818cf8] shrink-0" />
              <div className="h-1.5 w-2/3 rounded bg-[#4f46e5]/50 dark:bg-[#818cf8]/60" />
            </div>
            <div className="h-2 w-4/5 rounded bg-[#e2e8f0] dark:bg-slate-600/60" />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[#e2e8f0] dark:border-indigo-400/25">
            <div className="h-1.5 w-16 rounded bg-[#94A3B8]/50" />
            <Lock className="w-3.5 h-3.5 text-[#566175] dark:text-[#a5b4fc]" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function PrivacyFlowIllustration() {
  const nodes = [
    {
      icon: FileText,
      title: 'Your Document',
      sub: 'Stays inside tab memory',
    },
    {
      icon: HardDrive,
      title: 'Local Browser Engine',
      sub: 'pdfjs-dist + pdf-lib + Web Crypto',
    },
    {
      icon: Lock,
      title: 'Instant Clean Export',
      sub: 'Zero server storage or tracking',
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
      {nodes.map((node, idx) => {
        const Icon = node.icon;
        return (
          <div
            key={node.title}
            className="relative p-5 rounded-xl bg-white dark:bg-[#171a42] border border-[#e2e8f0] dark:border-indigo-400/20 flex items-center gap-4"
          >
            <div className="w-10 h-10 rounded-lg bg-[#eef2ff] dark:bg-[#1d2152] border border-[#e2e8f0] dark:border-indigo-400/30/60 text-[#0F172A] dark:text-[#F1F5F9] flex items-center justify-center shrink-0">
              <Icon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="font-mono text-[11px] text-[#566175] dark:text-[#a5b4fc] tabular-nums">
                Step 0{idx + 1}
              </div>
              <div className="font-display font-semibold text-sm text-[#0F172A] dark:text-white truncate">
                {node.title}
              </div>
              <div className="text-xs text-[#566175] dark:text-[#a5b4fc] mt-0.5">
                {node.sub}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
