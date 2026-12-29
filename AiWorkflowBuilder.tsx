import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  FilePlus2,
  FolderOpen,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { readSavedWorkflows, writeSavedWorkflows } from '../lib/cookies';
import {
  buildSamplePdf,
  downloadBytes,
  executeWorkflowPipeline,
  extractAllTextFromPdf,
  formatBytes,
} from '../lib/pdfEngine';
import { STARTER_WORKFLOWS, STEP_META } from '../lib/toolsCatalog';
import type {
  WorkflowBlueprint,
  WorkflowStep,
  WorkflowStepLog,
  WorkflowStepType,
} from '../lib/types';

interface AiWorkflowBuilderProps {
  onOpenInEditor: (file: { name: string; bytes: Uint8Array }) => void;
}

const PROMPT_EXAMPLES = [
  'Merge these files, delete blank pages, collapse empty vertical space, trim margins, add bottom-right page numbers, and compress for email.',
  'Replace DRAFT with FINAL, stamp a subtle diagonal CONFIDENTIAL watermark, strip hidden metadata, and flatten the PDF.',
  'Convert to crisp ink-saving grayscale, remove blank pages, trim white borders, and add a footer saying Archive Copy.',
  'Reverse page order, extract pages 1-2, add title "Q4 Board Deck" metadata, and optimize file size.',
];

export function AiWorkflowBuilder({ onOpenInEditor }: AiWorkflowBuilderProps) {
  const [prompt, setPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [running, setRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [workflow, setWorkflow] = useState<WorkflowBlueprint>(STARTER_WORKFLOWS[0]);
  const [savedWorkflows, setSavedWorkflows] = useState<WorkflowBlueprint[]>([]);
  const [expandedStepId, setExpandedStepId] = useState<string | null>(null);
  const [showAddMenu, setShowAddMenu] = useState(false);

  const [inputFiles, setInputFiles] = useState<
    Array<{ id: string; name: string; bytes: Uint8Array; isImage?: boolean; mime?: string; size: number }>
  >([]);
  const [logs, setLogs] = useState<WorkflowStepLog[]>([]);
  const [outputBytes, setOutputBytes] = useState<Uint8Array | null>(null);

  useEffect(() => {
    setSavedWorkflows(readSavedWorkflows());
  }, []);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList?.length) return;
    const next: typeof inputFiles = [];
    for (const file of Array.from(fileList)) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const isImage = file.type.startsWith('image/');
      next.push({
        id: `f-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        bytes,
        isImage,
        mime: file.type,
        size: file.size,
      });
    }
    setInputFiles((prev) => [...prev, ...next]);
    setOutputBytes(null);
    setLogs([]);
  };

  const handleLoadSample = async () => {
    const sample = await buildSamplePdf();
    setInputFiles([
      {
        id: `sample-${Date.now()}`,
        name: 'paperline_works_guide.pdf',
        bytes: sample,
        size: sample.byteLength,
      },
    ]);
    setOutputBytes(null);
    setLogs([]);
    flash('Loaded Paperline Works sample PDF ready for automation.');
  };

  const handleGenerateWithAI = async () => {
    const trimmed = prompt.trim();
    if (trimmed.length < 3) return;
    setGenerating(true);
    setErrorMsg(null);
    try {
      let sampleText = '';
      if (inputFiles.length > 0 && !inputFiles[0].isImage) {
        try {
          const pages = await extractAllTextFromPdf(inputFiles[0].bytes);
          sampleText = pages.slice(0, 2).map((p) => p.text).join('\n').slice(0, 1500);
        } catch {
          // skip text preview if unreadable
        }
      }

      const res = await fetch('/api/ai/build-workflow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          context: {
            fileCount: inputFiles.length,
            fileNames: inputFiles.map((f) => f.name).slice(0, 12),
            sampleText,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate workflow.');

      const generated = data.workflow as {
        name: string;
        description: string;
        outputFilename: string;
        rationale: string;
        steps: Array<{
          type: WorkflowStepType;
          label: string;
          reason?: string;
          config?: WorkflowStep['config'];
        }>;
      };

      const built: WorkflowBlueprint = {
        id: `ai-${Date.now()}`,
        name: generated.name || 'Custom AI Pipeline',
        description: generated.description || trimmed,
        outputFilename: generated.outputFilename?.endsWith('.pdf')
          ? generated.outputFilename
          : 'paperline_output.pdf',
        rationale: generated.rationale,
        steps: (generated.steps || []).map((s, idx) => ({
          id: `step-${Date.now()}-${idx}`,
          type: s.type,
          label: s.label || STEP_META[s.type]?.label || s.type,
          reason: s.reason,
          enabled: true,
          config: s.config || {},
        })),
        createdAt: new Date().toISOString(),
      };
      setWorkflow(built);
      setLogs([]);
      setOutputBytes(null);
      flash(`Built "${built.name}" with ${built.steps.length} automated steps.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI workflow builder failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleRunWorkflow = async () => {
    if (!inputFiles.length) {
      setErrorMsg('Add at least one PDF or image file first (or click Try Sample PDF).');
      return;
    }
    if (!workflow.steps.some((s) => s.enabled)) {
      setErrorMsg('Enable at least one step before running the workflow.');
      return;
    }
    setRunning(true);
    setErrorMsg(null);
    setOutputBytes(null);
    try {
      const result = await executeWorkflowPipeline(inputFiles, workflow.steps, setLogs);
      setOutputBytes(result.outputBytes);
      flash(`Workflow complete — output ready (${formatBytes(result.outputBytes.byteLength)}).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Workflow execution failed.');
    } finally {
      setRunning(false);
    }
  };

  const addStep = (type: WorkflowStepType) => {
    const defaultConfigs: Partial<Record<WorkflowStepType, WorkflowStep['config']>> = {
      remove_blank_pages: { threshold: 0.992 },
      trim_margins: { paddingPt: 18, sensitivity: 245 },
      collapse_gaps: { minGapPx: 38, keepGapPx: 14, sensitivity: 246 },
      rotate: { degrees: 90 },
      compress: { quality: 0.74, scale: 1.35 },
      watermark: { text: 'CONFIDENTIAL', opacity: 0.14, fontSize: 52, angle: -42, color: '#4f46e5', tiled: false },
      page_numbers: { position: 'bottom-right', format: 'Page {page} of {total}', startAt: 1, fontSize: 9 },
      header_footer: { headerLeft: '', headerRight: '', footerLeft: 'Paperline', footerRight: '{date}' },
      find_replace: { find: 'DRAFT', replace: 'FINAL', caseSensitive: false },
      extract_range: { range: '1-2' },
    };
    const newStep: WorkflowStep = {
      id: `step-${Date.now()}`,
      type,
      label: STEP_META[type].label,
      enabled: true,
      config: defaultConfigs[type] || {},
    };
    setWorkflow((w) => ({ ...w, steps: [...w.steps, newStep] }));
    setExpandedStepId(newStep.id);
    setShowAddMenu(false);
  };

  const moveStep = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= workflow.steps.length) return;
    setWorkflow((w) => {
      const next = [...w.steps];
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...w, steps: next };
    });
  };

  const updateStepConfig = (id: string, patch: Partial<WorkflowStep['config']>) => {
    setWorkflow((w) => ({
      ...w,
      steps: w.steps.map((s) => (s.id === id ? { ...s, config: { ...s.config, ...patch } } : s)),
    }));
  };

  const handleSaveWorkflow = () => {
    const entry: WorkflowBlueprint = {
      ...workflow,
      id: `saved-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    const next = [entry, ...savedWorkflows.filter((w) => w.name !== entry.name)];
    setSavedWorkflows(next);
    writeSavedWorkflows(next);
    flash('Saved workflow locally in your browser.');
  };

  const handleExportJson = () => {
    const blob = new TextEncoder().encode(JSON.stringify(workflow, null, 2));
    downloadBytes(blob, `${workflow.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_workflow.json`, 'application/json');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as WorkflowBlueprint;
        if (parsed && Array.isArray(parsed.steps)) {
          setWorkflow({ ...parsed, id: `imp-${Date.now()}` });
          flash(`Imported "${parsed.name}".`);
        }
      } catch {
        setErrorMsg('Invalid workflow JSON file.');
      }
    };
    reader.readAsText(file);
  };

  const totalInputBytes = inputFiles.reduce((a, f) => a + f.size, 0);

  return (
    <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-10 space-y-8">
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-lg bg-[#0f172a] text-white dark:bg-white dark:text-[#0f172a] text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}

      {/* Header & AI Prompt Composer */}
      <div className="cop-band rounded-3xl p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/80 dark:bg-indigo-500/20 text-xs font-semibold text-[#4f46e5] dark:text-[#94A3B8] border border-[#c7d2fe] dark:border-indigo-400/25">
            <Wand2 className="w-3.5 h-3.5" />
            Automated Pipeline Studio
          </div>
          <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight leading-[1.08] text-balance text-[#0f172a] dark:text-[#EEF2FF]">
            AI-powered <span className="cop-grad-text">automated workflow</span> builder
          </h1>
          <p className="text-sm text-[#566175] dark:text-[#94A3B8] leading-relaxed">
            Describe the exact document cleanup, editing, conversion, and security sequence you want. Paperline compiles a live step-by-step pipeline and executes every operation directly inside your browser.
          </p>

          <div className="pt-2 space-y-2">
            <div className="text-xs font-semibold text-[#566175] dark:text-[#94A3B8]">Try a prompt</div>
            <div className="space-y-1.5">
              {PROMPT_EXAMPLES.map((ex, i) => (
                <button
                  key={i}
                  onClick={() => setPrompt(ex)}
                  className="w-full text-left text-xs px-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-[#171a42]/80 border border-[#e2e8f0] dark:border-indigo-400/20 hover:border-[#4f46e5] hover:bg-white dark:hover:bg-[#1d2152] transition-all text-[#334155] dark:text-[#CBD5E1] shadow-xs"
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white dark:bg-[#171a42] border border-[#e2e8f0] dark:border-indigo-400/25 rounded-2xl p-6 space-y-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#0f172a] dark:text-[#EEF2FF]">
                <span className="w-7 h-7 rounded-lg bg-[#EEF2FF] dark:bg-indigo-500/20 text-[#4f46e5] dark:text-[#818cf8] flex items-center justify-center">
                  <Wand2 className="w-4 h-4" />
                </span>
                Describe Your Workflow
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-[#EEF2FF] dark:bg-indigo-500/20 text-[11px] font-semibold text-[#4f46e5] dark:text-[#94A3B8]">
                No signup required
              </span>
            </div>

            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              placeholder="Example: Merge these invoices, delete blank pages, collapse empty vertical space, replace DRAFT with FINAL, stamp CONFIDENTIAL watermark, add page numbers, and compress…"
              className="w-full px-4 py-3 text-sm rounded-xl border border-[#e2e8f0] dark:border-indigo-400/25 bg-[#f4f6fb] dark:bg-[#101230] focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/15 resize-none"
            />

            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2 text-xs text-[#566175] dark:text-[#94A3B8]">
                <button
                  onClick={handleSaveWorkflow}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#e2e8f0] dark:border-indigo-400/20 hover:bg-black/5 dark:hover:bg-white/5"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  Save Blueprint
                </button>
                <button
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#e2e8f0] dark:border-indigo-400/20 hover:bg-black/5 dark:hover:bg-white/5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export JSON
                </button>
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#e2e8f0] dark:border-indigo-400/20 hover:bg-black/5 dark:hover:bg-white/5">
                  <FolderOpen className="w-3.5 h-3.5" />
                  Import
                  <input type="file" accept="application/json" className="hidden" onChange={handleImportJson} />
                </label>
              </div>
              <button
                onClick={handleGenerateWithAI}
                disabled={generating || prompt.trim().length < 3}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg cop-btn-primary text-sm font-semibold  disabled:opacity-50 transition-colors"
              >
                {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {generating ? 'Building Pipeline…' : 'Generate Workflow'}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="px-4 py-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-200">
              {errorMsg}
            </div>
          )}

          {/* Starter & Saved Blueprints */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#566175] dark:text-[#94A3B8]">Starter Blueprints</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[...STARTER_WORKFLOWS, ...savedWorkflows].slice(0, 6).map((bp) => (
                <button
                  key={bp.id}
                  onClick={() => {
                    setWorkflow({ ...bp, steps: bp.steps.map((s) => ({ ...s })) });
                    setLogs([]);
                    setOutputBytes(null);
                  }}
                  className={`text-left p-3.5 rounded-lg border transition-colors ${
                    workflow.id === bp.id
                      ? 'border-[#4f46e5] bg-white dark:bg-[#171a42]'
                      : 'border-[#e2e8f0] dark:border-indigo-400/20 hover:bg-white dark:hover:bg-[#171a42]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold truncate">{bp.name}</span>
                    <span className="text-[11px] font-mono text-[#566175] dark:text-[#94A3B8] shrink-0">
                      {bp.steps.length} steps
                    </span>
                  </div>
                  <p className="text-xs text-[#566175] dark:text-[#94A3B8] mt-1 line-clamp-2">{bp.description}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Split: Pipeline Builder + Input/Run Console */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-6 border-t border-[#e2e8f0] dark:border-indigo-400/20">
        {/* Left: Interactive Visual Node Pipeline */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <input
                value={workflow.name}
                onChange={(e) => setWorkflow((w) => ({ ...w, name: e.target.value }))}
                className="font-display text-xl font-semibold bg-transparent border-b border-transparent focus:border-[#4f46e5] focus:outline-none"
              />
              {workflow.rationale && (
                <p className="text-xs text-[#566175] dark:text-[#94A3B8] mt-1">{workflow.rationale}</p>
              )}
            </div>

            <div className="relative">
              <button
                onClick={() => setShowAddMenu((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#e2e8f0] dark:border-indigo-400/25 bg-white dark:bg-[#171a42] hover:border-[#4f46e5]"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Step
              </button>
              {showAddMenu && (
                <div className="absolute right-0 mt-2 w-64 max-h-80 overflow-y-auto z-30 rounded-xl bg-white dark:bg-[#171a42] border border-black/10 dark:border-white/15 shadow-xl p-1.5">
                  {(Object.keys(STEP_META) as WorkflowStepType[]).map((type) => (
                    <button
                      key={type}
                      onClick={() => addStep(type)}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-medium">{STEP_META[type].label}</div>
                        <div className="text-[11px] text-[#566175] dark:text-[#94A3B8]">{STEP_META[type].summary}</div>
                      </div>
                      <span className="text-[10px] font-mono text-[#566175]">{STEP_META[type].category}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-0">
            {workflow.steps.map((step, idx) => {
              const log = logs.find((l) => l.stepId === step.id);
              const expanded = expandedStepId === step.id;
              return (
                <div key={step.id} className="relative">
                  {idx > 0 && (
                    <div className="h-4 w-px bg-black/20 dark:bg-white/20 ml-7" aria-hidden="true" />
                  )}
                  <div
                    className={`rounded-xl border transition-colors bg-white dark:bg-[#171a42] ${
                      !step.enabled
                        ? 'opacity-55 border-[#e2e8f0] dark:border-indigo-400/20'
                        : log?.status === 'running'
                          ? 'border-[#4f46e5]'
                          : log?.status === 'done'
                            ? 'border-emerald-600/40'
                            : log?.status === 'error'
                              ? 'border-red-500'
                              : 'border-[#e2e8f0] dark:border-indigo-400/20'
                    }`}
                  >
                    <div className="px-4 py-3 flex items-center gap-3">
                      <span className="w-6 h-6 rounded-md bg-[#EEF2FF] dark:bg-[#1d2152] flex items-center justify-center text-[11px] font-mono font-semibold shrink-0">
                        {log?.status === 'running' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4f46e5] dark:text-[#818cf8]" />
                        ) : log?.status === 'done' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          String(idx + 1).padStart(2, '0')
                        )}
                      </span>

                      <button
                        onClick={() => setExpandedStepId(expanded ? null : step.id)}
                        className="flex-1 min-w-0 text-left flex items-center gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{step.label}</div>
                          <div className="text-xs text-[#566175] dark:text-[#94A3B8] truncate">
                            {log ? log.detail : step.reason || STEP_META[step.type]?.summary}
                          </div>
                        </div>
                      </button>

                      {log?.afterBytes !== undefined && (
                        <span className="hidden sm:inline text-[11px] font-mono text-[#566175] dark:text-[#94A3B8] whitespace-nowrap">
                          {formatBytes(log.afterBytes)} · {log.durationMs}ms
                        </span>
                      )}

                      <div className="flex items-center gap-1 shrink-0">
                        <input
                          type="checkbox"
                          checked={step.enabled}
                          onChange={() =>
                            setWorkflow((w) => ({
                              ...w,
                              steps: w.steps.map((s) =>
                                s.id === step.id ? { ...s, enabled: !s.enabled } : s
                              ),
                            }))
                          }
                          className="accent-[#4f46e5] mr-1"
                          title="Enable or skip step"
                        />
                        <button
                          onClick={() => moveStep(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-25"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => moveStep(idx, 1)}
                          disabled={idx === workflow.steps.length - 1}
                          className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-25"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setExpandedStepId(expanded ? null : step.id)}
                          className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
                        >
                          {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          onClick={() =>
                            setWorkflow((w) => ({
                              ...w,
                              steps: w.steps.filter((s) => s.id !== step.id),
                            }))
                          }
                          className="p-1 rounded hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {expanded && (
                      <div className="px-4 pb-4 pt-3 border-t border-[#e2e8f0] dark:border-indigo-400/20 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        {step.type === 'find_replace' && (
                          <>
                            <label className="space-y-1">
                              <span className="text-[#566175] dark:text-[#94A3B8]">Find text</span>
                              <input
                                value={step.config.find || ''}
                                onChange={(e) => updateStepConfig(step.id, { find: e.target.value })}
                                className="w-full px-2.5 py-1.5 rounded border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent"
                              />
                            </label>
                            <label className="space-y-1">
                              <span className="text-[#566175] dark:text-[#94A3B8]">Replace with</span>
                              <input
                                value={step.config.replace || ''}
                                onChange={(e) => updateStepConfig(step.id, { replace: e.target.value })}
                                className="w-full px-2.5 py-1.5 rounded border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent"
                              />
                            </label>
                          </>
                        )}
                        {step.type === 'watermark' && (
                          <>
                            <label className="space-y-1">
                              <span className="text-[#566175] dark:text-[#94A3B8]">Text</span>
                              <input
                                value={step.config.text || ''}
                                onChange={(e) => updateStepConfig(step.id, { text: e.target.value })}
                                className="w-full px-2.5 py-1.5 rounded border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent"
                              />
                            </label>
                            <label className="space-y-1">
                              <span className="text-[#566175] dark:text-[#94A3B8]">Opacity ({Math.round((step.config.opacity ?? 0.14) * 100)}%)</span>
                              <input
                                type="range"
                                min={0.05}
                                max={0.5}
                                step={0.02}
                                value={step.config.opacity ?? 0.14}
                                onChange={(e) => updateStepConfig(step.id, { opacity: Number(e.target.value) })}
                                className="w-full accent-[#4f46e5]"
                              />
                            </label>
                          </>
                        )}
                        {step.type === 'trim_margins' && (
                          <>
                            <label className="space-y-1">
                              <span className="text-[#566175] dark:text-[#94A3B8]">Keep padding (pt)</span>
                              <input
                                type="number"
                                value={step.config.paddingPt ?? 18}
                                onChange={(e) => updateStepConfig(step.id, { paddingPt: Number(e.target.value) })}
                                className="w-full px-2.5 py-1.5 rounded border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent font-mono"
                              />
                            </label>
                            <label className="space-y-1">
                              <span className="text-[#566175] dark:text-[#94A3B8]">White sensitivity ({step.config.sensitivity ?? 245})</span>
                              <input
                                type="range"
                                min={210}
                                max={252}
                                value={step.config.sensitivity ?? 245}
                                onChange={(e) => updateStepConfig(step.id, { sensitivity: Number(e.target.value) })}
                                className="w-full accent-[#4f46e5]"
                              />
                            </label>
                          </>
                        )}
                        {step.type === 'collapse_gaps' && (
                          <>
                            <label className="space-y-1">
                              <span className="text-[#566175] dark:text-[#94A3B8]">Min gap to remove (px)</span>
                              <input
                                type="number"
                                value={step.config.minGapPx ?? 38}
                                onChange={(e) => updateStepConfig(step.id, { minGapPx: Number(e.target.value) })}
                                className="w-full px-2.5 py-1.5 rounded border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent font-mono"
                              />
                            </label>
                            <label className="space-y-1">
                              <span className="text-[#566175] dark:text-[#94A3B8]">Keep gap (pt)</span>
                              <input
                                type="number"
                                value={step.config.keepGapPx ?? 14}
                                onChange={(e) => updateStepConfig(step.id, { keepGapPx: Number(e.target.value) })}
                                className="w-full px-2.5 py-1.5 rounded border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent font-mono"
                              />
                            </label>
                          </>
                        )}
                        {step.type === 'page_numbers' && (
                          <>
                            <label className="space-y-1">
                              <span className="text-[#566175] dark:text-[#94A3B8]">Position</span>
                              <select
                                value={step.config.position || 'bottom-right'}
                                onChange={(e) =>
                                  updateStepConfig(step.id, { position: e.target.value as WorkflowStep['config']['position'] })
                                }
                                className="w-full px-2.5 py-1.5 rounded border border-[#e2e8f0] dark:border-indigo-400/25 bg-white dark:bg-[#171a42]"
                              >
                                <option value="bottom-right">Bottom Right</option>
                                <option value="bottom-center">Bottom Center</option>
                                <option value="bottom-left">Bottom Left</option>
                                <option value="top-right">Top Right</option>
                              </select>
                            </label>
                            <label className="space-y-1">
                              <span className="text-[#566175] dark:text-[#94A3B8]">Format</span>
                              <input
                                value={step.config.format || 'Page {page} of {total}'}
                                onChange={(e) => updateStepConfig(step.id, { format: e.target.value })}
                                className="w-full px-2.5 py-1.5 rounded border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent font-mono"
                              />
                            </label>
                          </>
                        )}
                        {step.type === 'compress' && (
                          <label className="space-y-1 sm:col-span-2">
                            <span className="text-[#566175] dark:text-[#94A3B8]">Quality ({Math.round((step.config.quality ?? 0.72) * 100)}%)</span>
                            <input
                              type="range"
                              min={0.35}
                              max={0.92}
                              step={0.03}
                              value={step.config.quality ?? 0.72}
                              onChange={(e) => updateStepConfig(step.id, { quality: Number(e.target.value) })}
                              className="w-full accent-[#4f46e5]"
                            />
                          </label>
                        )}
                        {step.type === 'rotate' && (
                          <label className="space-y-1">
                            <span className="text-[#566175] dark:text-[#94A3B8]">Degrees</span>
                            <select
                              value={step.config.degrees ?? 90}
                              onChange={(e) => updateStepConfig(step.id, { degrees: Number(e.target.value) })}
                              className="w-full px-2.5 py-1.5 rounded border border-[#e2e8f0] dark:border-indigo-400/25 bg-white dark:bg-[#171a42]"
                            >
                              <option value={90}>90° Clockwise</option>
                              <option value={180}>180° Flip</option>
                              <option value={270}>270° Counter-clockwise</option>
                            </select>
                          </label>
                        )}
                        {step.type === 'extract_range' && (
                          <label className="space-y-1 sm:col-span-2">
                            <span className="text-[#566175] dark:text-[#94A3B8]">Page range (e.g. 1-3, 5)</span>
                            <input
                              value={step.config.range || '1'}
                              onChange={(e) => updateStepConfig(step.id, { range: e.target.value })}
                              className="w-full px-2.5 py-1.5 rounded border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent font-mono"
                            />
                          </label>
                        )}
                        {step.type === 'header_footer' && (
                          <>
                            <input
                              placeholder="Footer Left"
                              value={step.config.footerLeft || ''}
                              onChange={(e) => updateStepConfig(step.id, { footerLeft: e.target.value })}
                              className="px-2.5 py-1.5 rounded border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent"
                            />
                            <input
                              placeholder="Footer Right ({page}/{total})"
                              value={step.config.footerRight || ''}
                              onChange={(e) => updateStepConfig(step.id, { footerRight: e.target.value })}
                              className="px-2.5 py-1.5 rounded border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent"
                            />
                          </>
                        )}
                        {step.type === 'set_metadata' && (
                          <>
                            <input
                              placeholder="Document Title"
                              value={step.config.title || ''}
                              onChange={(e) => updateStepConfig(step.id, { title: e.target.value })}
                              className="px-2.5 py-1.5 rounded border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent"
                            />
                            <input
                              placeholder="Author"
                              value={step.config.author || ''}
                              onChange={(e) => updateStepConfig(step.id, { author: e.target.value })}
                              className="px-2.5 py-1.5 rounded border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent"
                            />
                          </>
                        )}
                        {['merge', 'remove_blank_pages', 'grayscale', 'flatten', 'strip_metadata', 'reverse_pages'].includes(step.type) && (
                          <div className="sm:col-span-2 text-[#566175] dark:text-[#94A3B8]">
                            Automatic local step — ready to execute with zero manual setup.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Input Files & Execute Console */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white dark:bg-[#171a42] border border-[#e2e8f0] dark:border-indigo-400/20 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold">Input Documents</div>
              <button
                onClick={handleLoadSample}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#4f46e5] dark:text-[#818cf8] hover:underline"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                Try Sample PDF
              </button>
            </div>

            <label className="block cursor-pointer rounded-lg border border-dashed border-[#cbd5e1] dark:border-indigo-400/30 p-6 text-center hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors">
              <Upload className="w-5 h-5 mx-auto text-[#566175] dark:text-[#94A3B8] mb-2" />
              <div className="text-sm font-medium">Drop or select PDF & image files</div>
              <div className="text-xs text-[#566175] dark:text-[#94A3B8] mt-1">
                Processed locally in browser memory
              </div>
              <input
                type="file"
                multiple
                accept="application/pdf,image/png,image/jpeg"
                className="hidden"
                onChange={(e) => handleFilesSelected(e.target.files)}
              />
            </label>

            {inputFiles.length > 0 && (
              <div className="space-y-1.5">
                {inputFiles.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#f4f6fb] dark:bg-[#1d2152] text-xs"
                  >
                    <span className="truncate font-medium">{f.name}</span>
                    <span className="flex items-center gap-2 shrink-0 font-mono text-[#566175] dark:text-[#94A3B8]">
                      {formatBytes(f.size)}
                      <button
                        onClick={() => setInputFiles((prev) => prev.filter((x) => x.id !== f.id))}
                        className="hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2 pt-2">
              <label className="block text-xs text-[#566175] dark:text-[#94A3B8]">Output Filename</label>
              <input
                value={workflow.outputFilename}
                onChange={(e) => setWorkflow((w) => ({ ...w, outputFilename: e.target.value }))}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent focus:outline-none focus:border-[#4f46e5]"
              />
            </div>

            <button
              onClick={handleRunWorkflow}
              disabled={running || !inputFiles.length}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-[#0f172a] text-white dark:bg-white dark:text-[#0f172a] text-sm font-semibold hover:opacity-90 disabled:opacity-40 transition-opacity"
            >
              {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              {running ? 'Running Pipeline…' : `Run ${workflow.steps.filter((s) => s.enabled).length}-Step Workflow`}
            </button>

            {outputBytes && (
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                  <span>Output PDF Ready</span>
                  <span className="font-mono">
                    {formatBytes(totalInputBytes)} → {formatBytes(outputBytes.byteLength)}
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => downloadBytes(outputBytes, workflow.outputFilename || 'output.pdf')}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg cop-btn-primary text-xs font-semibold "
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download PDF
                  </button>
                  <button
                    onClick={() =>
                      onOpenInEditor({ name: workflow.outputFilename || 'output.pdf', bytes: outputBytes })
                    }
                    className="px-3 py-2 rounded-lg text-xs font-semibold border border-emerald-700/30 text-emerald-900 dark:text-emerald-100 hover:bg-emerald-100 dark:hover:bg-emerald-900/40"
                  >
                    Open in Editor
                  </button>
                </div>
                <button
                  onClick={() => {
                    setLogs([]);
                    setOutputBytes(null);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-[#566175] hover:underline"
                >
                  <RotateCcw className="w-3 h-3" />
                  Clear Run Results
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
