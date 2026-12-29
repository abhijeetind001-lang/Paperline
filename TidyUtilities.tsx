import React, { useEffect, useState } from 'react';
import JSZip from 'jszip';
import QRCode from 'qrcode';
import {
  Archive,
  Check,
  Copy,
  Download,
  FileSearch,
  ImageDown,
  Loader2,
  QrCode,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { downloadBlob, extractAllTextFromPdf, formatBytes } from '../lib/pdfEngine';
import type { ToolId } from '../lib/types';

interface TidyUtilityProps {
  toolId: ToolId;
}

export function TidyUtilities({ toolId }: TidyUtilityProps) {
  if (toolId === 'batch-renamer') return <BatchRenamer />;
  if (toolId === 'image-optimizer') return <ImageOptimizer />;
  if (toolId === 'qr-generator') return <QrGenerator />;
  if (toolId === 'zip-studio') return <ZipStudio />;
  if (toolId === 'file-inspector') return <FileInspector />;
  if (toolId === 'ai-assistant') return <AiDocumentAssistant />;
  return null;
}

function BatchRenamer() {
  const [files, setFiles] = useState<File[]>([]);
  const [prefix, setPrefix] = useState('doc_');
  const [suffix, setSuffix] = useState('');
  const [findStr, setFindStr] = useState('');
  const [replaceStr, setReplaceStr] = useState('');
  const [caseMode, setCaseMode] = useState<'keep' | 'lower' | 'upper'>('keep');
  const [addNumber, setAddNumber] = useState(true);
  const [addDate, setAddDate] = useState(false);
  const [zipping, setZipping] = useState(false);

  const computeName = (orig: string, idx: number) => {
    const dot = orig.lastIndexOf('.');
    const base = dot > 0 ? orig.slice(0, dot) : orig;
    const ext = dot > 0 ? orig.slice(dot) : '';
    let out = base;
    if (findStr) out = out.split(findStr).join(replaceStr);
    if (caseMode === 'lower') out = out.toLowerCase();
    if (caseMode === 'upper') out = out.toUpperCase();
    const datePart = addDate ? `_${new Date().toISOString().slice(0, 10)}` : '';
    const numPart = addNumber ? `_${String(idx + 1).padStart(3, '0')}` : '';
    return `${prefix}${out}${datePart}${numPart}${suffix}${ext}`.replace(/[<>:"/\\|?*]/g, '_');
  };

  const handleDownload = async () => {
    if (!files.length) return;
    setZipping(true);
    try {
      const zip = new JSZip();
      for (let i = 0; i < files.length; i++) {
        zip.file(computeName(files[i].name, i), await files[i].arrayBuffer());
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(blob, 'renamed_files.zip');
    } finally {
      setZipping(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <label className="space-y-1">
          <span className="text-[#566175] dark:text-[#94A3B8]">Prefix</span>
          <input value={prefix} onChange={(e) => setPrefix(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent font-mono" />
        </label>
        <label className="space-y-1">
          <span className="text-[#566175] dark:text-[#94A3B8]">Suffix</span>
          <input value={suffix} onChange={(e) => setSuffix(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent font-mono" />
        </label>
        <label className="space-y-1">
          <span className="text-[#566175] dark:text-[#94A3B8]">Find</span>
          <input value={findStr} onChange={(e) => setFindStr(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent font-mono" />
        </label>
        <label className="space-y-1">
          <span className="text-[#566175] dark:text-[#94A3B8]">Replace</span>
          <input value={replaceStr} onChange={(e) => setReplaceStr(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent font-mono" />
        </label>
      </div>
      <div className="flex items-center gap-5 flex-wrap text-xs">
        <select value={caseMode} onChange={(e) => setCaseMode(e.target.value as typeof caseMode)} className="px-3 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-white dark:bg-[#171a42]">
          <option value="keep">Keep Original Case</option>
          <option value="lower">lowercase</option>
          <option value="upper">UPPERCASE</option>
        </select>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={addNumber} onChange={(e) => setAddNumber(e.target.checked)} className="accent-[#4f46e5]" />
          Sequential numbering
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={addDate} onChange={(e) => setAddDate(e.target.checked)} className="accent-[#4f46e5]" />
          Append ISO date
        </label>
      </div>

      <label className="block cursor-pointer rounded-xl border border-dashed border-[#cbd5e1] dark:border-indigo-400/30 p-8 text-center hover:bg-black/[0.02] dark:hover:bg-white/[0.03]">
        <Upload className="w-5 h-5 mx-auto text-[#566175] mb-2" />
        <div className="text-sm font-medium">Select multiple files to rename</div>
        <input type="file" multiple className="hidden" onChange={(e) => setFiles(Array.from(e.target.files || []))} />
      </label>

      {files.length > 0 && (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-[#e2e8f0] dark:border-indigo-400/20">
            <table className="w-full text-xs">
              <thead className="bg-[#EEF2FF] dark:bg-[#1d2152] text-left">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Original Name</th>
                  <th className="px-4 py-2.5 font-semibold">New Name</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Size</th>
                </tr>
              </thead>
              <tbody>
                {files.map((f, i) => (
                  <tr key={i} className="border-t border-black/5 dark:border-white/5">
                    <td className="px-4 py-2 text-[#566175] dark:text-[#94A3B8] font-mono">{f.name}</td>
                    <td className="px-4 py-2 font-mono font-semibold text-[#4f46e5] dark:text-[#818cf8]">{computeName(f.name, i)}</td>
                    <td className="px-4 py-2 font-mono text-right">{formatBytes(f.size)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            onClick={handleDownload}
            disabled={zipping}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg cop-btn-primary text-sm font-semibold "
          >
            {zipping ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            Download Renamed ZIP ({files.length} files)
          </button>
        </div>
      )}
    </div>
  );
}

function ImageOptimizer() {
  const [files, setFiles] = useState<File[]>([]);
  const [maxWidth, setMaxWidth] = useState(1600);
  const [quality, setQuality] = useState(0.78);
  const [format, setFormat] = useState<'image/webp' | 'image/jpeg' | 'image/png'>('image/webp');
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<Array<{ name: string; before: number; after: number; blob: Blob }>>([]);

  const runOptimize = async () => {
    setBusy(true);
    try {
      const next: typeof results = [];
      const ext = format === 'image/webp' ? 'webp' : format === 'image/jpeg' ? 'jpg' : 'png';
      for (const file of files) {
        const bmp = await createImageBitmap(file);
        const ratio = bmp.width > maxWidth ? maxWidth / bmp.width : 1;
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(bmp.width * ratio));
        c.height = Math.max(1, Math.round(bmp.height * ratio));
        c.getContext('2d')?.drawImage(bmp, 0, 0, c.width, c.height);
        const blob: Blob = await new Promise((resolve) =>
          c.toBlob((b) => resolve(b || file), format, quality)
        );
        const base = file.name.replace(/\.[^.]+$/, '');
        next.push({ name: `${base}_opt.${ext}`, before: file.size, after: blob.size, blob });
      }
      setResults(next);
    } finally {
      setBusy(false);
    }
  };

  const downloadAll = async () => {
    if (results.length === 1) {
      downloadBlob(results[0].blob, results[0].name);
      return;
    }
    const zip = new JSZip();
    results.forEach((r) => zip.file(r.name, r.blob));
    downloadBlob(await zip.generateAsync({ type: 'blob' }), 'optimized_images.zip');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
        <label className="space-y-1">
          <span className="text-[#566175] dark:text-[#94A3B8]">Output Format</span>
          <select value={format} onChange={(e) => setFormat(e.target.value as typeof format)} className="w-full px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-white dark:bg-[#171a42]">
            <option value="image/webp">WebP (Smallest)</option>
            <option value="image/jpeg">JPEG</option>
            <option value="image/png">PNG (Lossless)</option>
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-[#566175] dark:text-[#94A3B8]">Max Width ({maxWidth}px)</span>
          <input type="range" min={400} max={3200} step={100} value={maxWidth} onChange={(e) => setMaxWidth(Number(e.target.value))} className="w-full accent-[#4f46e5] mt-2" />
        </label>
        <label className="space-y-1">
          <span className="text-[#566175] dark:text-[#94A3B8]">Quality ({Math.round(quality * 100)}%)</span>
          <input type="range" min={0.3} max={0.98} step={0.02} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="w-full accent-[#4f46e5] mt-2" />
        </label>
      </div>

      <label className="block cursor-pointer rounded-xl border border-dashed border-[#cbd5e1] dark:border-indigo-400/30 p-8 text-center hover:bg-black/[0.02] dark:hover:bg-white/[0.03]">
        <ImageDown className="w-5 h-5 mx-auto text-[#566175] mb-2" />
        <div className="text-sm font-medium">Choose images (JPG, PNG, WebP)</div>
        <input type="file" multiple accept="image/*" className="hidden" onChange={(e) => { setFiles(Array.from(e.target.files || [])); setResults([]); }} />
      </label>

      {files.length > 0 && (
        <div className="flex items-center gap-3">
          <button onClick={runOptimize} disabled={busy} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0f172a] text-white dark:bg-white dark:text-[#0f172a] text-sm font-semibold">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Optimize {files.length} Image{files.length === 1 ? '' : 's'}
          </button>
          {results.length > 0 && (
            <button onClick={downloadAll} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg cop-btn-primary text-sm font-semibold">
              <Download className="w-4 h-4" />
              Download {results.length === 1 ? 'Image' : 'ZIP'}
            </button>
          )}
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-1.5 text-xs">
          {results.map((r, i) => {
            const pct = Math.round(((r.before - r.after) / Math.max(1, r.before)) * 100);
            return (
              <div key={i} className="flex items-center justify-between px-4 py-2.5 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/20">
                <span className="font-mono truncate">{r.name}</span>
                <span className="font-mono shrink-0">
                  {formatBytes(r.before)} → <strong>{formatBytes(r.after)}</strong>{' '}
                  <span className={pct > 0 ? 'text-emerald-600' : 'text-[#566175]'}>
                    ({pct > 0 ? `-${pct}%` : `${pct}%`})
                  </span>
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function QrGenerator() {
  const [text, setText] = useState('https://paperline.local');
  const [fg, setFg] = useState('#0f172a');
  const [bg, setBg] = useState('#FFFFFF');
  const [dataUrl, setDataUrl] = useState('');
  const [svgStr, setSvgStr] = useState('');

  useEffect(() => {
    const val = text.trim() || 'https://example.com';
    QRCode.toDataURL(val, { width: 512, margin: 2, color: { dark: fg, light: bg } }).then(setDataUrl).catch(() => {});
    QRCode.toString(val, { type: 'svg', margin: 2, color: { dark: fg, light: bg } }).then(setSvgStr).catch(() => {});
  }, [text, fg, bg]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
      <div className="space-y-4">
        <label className="block space-y-1.5 text-xs">
          <span className="font-semibold">URL, Text, Email, or Wi-Fi String</span>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} className="w-full px-3.5 py-2.5 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent text-sm font-mono focus:outline-none focus:border-[#4f46e5]" />
        </label>
        <div className="flex items-center gap-6 text-xs">
          <label className="flex items-center gap-2">
            Foreground
            <input type="color" value={fg} onChange={(e) => setFg(e.target.value)} className="w-7 h-7 rounded border-0 cursor-pointer" />
          </label>
          <label className="flex items-center gap-2">
            Background
            <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="w-7 h-7 rounded border-0 cursor-pointer" />
          </label>
        </div>
        <div className="flex gap-2.5 pt-2">
          <button
            onClick={() => dataUrl && fetch(dataUrl).then((r) => r.blob()).then((b) => downloadBlob(b, 'paperline_qr.png'))}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg cop-btn-primary text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            Download PNG
          </button>
          <button
            onClick={() => downloadBlob(new Blob([svgStr], { type: 'image/svg+xml' }), 'paperline_qr.svg')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 text-xs font-semibold"
          >
            <QrCode className="w-3.5 h-3.5" />
            Download SVG
          </button>
        </div>
      </div>
      <div className="flex items-center justify-center p-8 rounded-xl border border-[#e2e8f0] dark:border-indigo-400/20 bg-white">
        {dataUrl && <img src={dataUrl} alt="Generated QR code" className="w-56 h-56 object-contain" />}
      </div>
    </div>
  );
}

function ZipStudio() {
  const [mode, setMode] = useState<'create' | 'extract'>('create');
  const [files, setFiles] = useState<File[]>([]);
  const [entries, setEntries] = useState<Array<{ name: string; size: number; zipEntry: JSZip.JSZipObject }>>([]);

  const handleCreateZip = async () => {
    const zip = new JSZip();
    for (const f of files) {
      zip.file(f.name, await f.arrayBuffer());
    }
    downloadBlob(await zip.generateAsync({ type: 'blob' }), 'paperline_archive.zip');
  };

  const handleOpenZip = async (file?: File) => {
    if (!file) return;
    const loaded = await JSZip.loadAsync(await file.arrayBuffer());
    const list: typeof entries = [];
    loaded.forEach((rel, entry) => {
      if (!entry.dir) list.push({ name: rel, size: 0, zipEntry: entry });
    });
    setEntries(list);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-1 p-1 bg-[#eef2ff] dark:bg-[#1d2152] rounded-lg w-fit">
        <button onClick={() => setMode('create')} className={`px-4 py-1.5 text-xs font-semibold rounded-md ${mode === 'create' ? 'bg-white dark:bg-[#0f172a] shadow-sm' : 'text-[#566175]'}`}>Create ZIP</button>
        <button onClick={() => setMode('extract')} className={`px-4 py-1.5 text-xs font-semibold rounded-md ${mode === 'extract' ? 'bg-white dark:bg-[#0f172a] shadow-sm' : 'text-[#566175]'}`}>Inspect & Extract ZIP</button>
      </div>

      {mode === 'create' ? (
        <div className="space-y-4">
          <label className="block cursor-pointer rounded-xl border border-dashed border-[#cbd5e1] dark:border-indigo-400/30 p-8 text-center">
            <Archive className="w-5 h-5 mx-auto text-[#566175] mb-2" />
            <div className="text-sm font-medium">Add any files to compress into a ZIP</div>
            <input type="file" multiple className="hidden" onChange={(e) => setFiles((p) => [...p, ...Array.from(e.target.files || [])])} />
          </label>
          {files.length > 0 && (
            <div className="space-y-2">
              {files.map((f, i) => (
                <div key={i} className="flex items-center justify-between text-xs px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/20">
                  <span className="font-mono truncate">{f.name}</span>
                  <span className="flex items-center gap-2 font-mono">
                    {formatBytes(f.size)}
                    <button onClick={() => setFiles((p) => p.filter((_, idx) => idx !== i))}><Trash2 className="w-3.5 h-3.5 text-[#566175] hover:text-red-600" /></button>
                  </span>
                </div>
              ))}
              <button onClick={handleCreateZip} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg cop-btn-primary text-sm font-semibold">
                <Download className="w-4 h-4" />
                Download ZIP Archive
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <label className="block cursor-pointer rounded-xl border border-dashed border-[#cbd5e1] dark:border-indigo-400/30 p-8 text-center">
            <Upload className="w-5 h-5 mx-auto text-[#566175] mb-2" />
            <div className="text-sm font-medium">Select a .zip archive to browse & extract</div>
            <input type="file" accept=".zip,application/zip" className="hidden" onChange={(e) => handleOpenZip(e.target.files?.[0])} />
          </label>
          {entries.length > 0 && (
            <div className="space-y-1.5">
              {entries.map((en) => (
                <div key={en.name} className="flex items-center justify-between px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/20 text-xs">
                  <span className="font-mono truncate">{en.name}</span>
                  <button
                    onClick={async () => {
                      const b = await en.zipEntry.async('blob');
                      downloadBlob(b, en.name.split('/').pop() || 'file');
                    }}
                    className="text-[#4f46e5] dark:text-[#818cf8] font-semibold hover:underline"
                  >
                    Extract
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function FileInspector() {
  const [rows, setRows] = useState<Array<{ name: string; size: number; type: string; sha256: string; dup: boolean }>>([]);

  const handleFiles = async (list: FileList | null) => {
    if (!list?.length) return;
    const seen = new Map<string, number>();
    const out: typeof rows = [];
    for (const file of Array.from(list)) {
      const buf = await file.arrayBuffer();
      const digest = await crypto.subtle.digest('SHA-256', buf);
      const hex = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
      seen.set(hex, (seen.get(hex) || 0) + 1);
      out.push({ name: file.name, size: file.size, type: file.type || 'unknown', sha256: hex, dup: false });
    }
    setRows(out.map((r) => ({ ...r, dup: (seen.get(r.sha256) || 0) > 1 })));
  };

  return (
    <div className="space-y-5">
      <label className="block cursor-pointer rounded-xl border border-dashed border-[#cbd5e1] dark:border-indigo-400/30 p-8 text-center">
        <FileSearch className="w-5 h-5 mx-auto text-[#566175] mb-2" />
        <div className="text-sm font-medium">Drop files to compute SHA-256 hashes & find exact duplicates</div>
        <input type="file" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
      </label>
      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-[#e2e8f0] dark:border-indigo-400/20">
          <table className="w-full text-xs">
            <thead className="bg-[#EEF2FF] dark:bg-[#1d2152] text-left">
              <tr>
                <th className="px-4 py-2.5">File</th>
                <th className="px-4 py-2.5">MIME Type</th>
                <th className="px-4 py-2.5">SHA-256</th>
                <th className="px-4 py-2.5 text-right">Size</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-t border-black/5 dark:border-white/5">
                  <td className="px-4 py-2 font-medium">{r.name}</td>
                  <td className="px-4 py-2 font-mono text-[#566175]">{r.type}</td>
                  <td className="px-4 py-2 font-mono text-[11px]">{r.sha256.slice(0, 16)}…</td>
                  <td className="px-4 py-2 font-mono text-right">{formatBytes(r.size)}</td>
                  <td className={`px-4 py-2 font-semibold ${r.dup ? 'text-[#4f46e5] dark:text-[#818cf8]' : 'text-emerald-600'}`}>
                    {r.dup ? 'Duplicate' : 'Unique'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function AiDocumentAssistant() {
  const [fileName, setFileName] = useState('');
  const [text, setText] = useState('');
  const [action, setAction] = useState<'summarize' | 'rename' | 'extract_entities' | 'suggest_edits' | 'translate' | 'qa'>('summarize');
  const [question, setQuestion] = useState('');
  const [targetLang, setTargetLang] = useState('Hindi');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState('');
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);

  const handleFile = async (file?: File) => {
    if (!file) return;
    setFileName(file.name);
    if (file.type === 'application/pdf') {
      const arr = new Uint8Array(await file.arrayBuffer());
      const pages = await extractAllTextFromPdf(arr);
      setText(pages.map((p) => `[Page ${p.page}]\n${p.text}`).join('\n\n'));
    } else {
      setText(await file.text());
    }
  };

  const run = async () => {
    if (!text.trim()) return;
    setBusy(true);
    setErr('');
    setResult('');
    try {
      const res = await fetch('/api/ai/analyze-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, text, fileName, question, targetLanguage: targetLang }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI request failed.');
      setResult(data.result || '');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Request failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <label className="block cursor-pointer rounded-xl border border-dashed border-[#cbd5e1] dark:border-indigo-400/30 p-6 text-center">
          <Upload className="w-5 h-5 mx-auto text-[#566175] mb-2" />
          <div className="text-sm font-medium">{fileName || 'Upload PDF or Text File'}</div>
          <input type="file" accept="application/pdf,.txt,.md" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
        </label>
        <div className="space-y-2.5 text-xs">
          <select value={action} onChange={(e) => setAction(e.target.value as typeof action)} className="w-full px-3 py-2.5 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-white dark:bg-[#171a42]">
            <option value="summarize">Executive Summary & Key Takeaways</option>
            <option value="rename">Suggest Smart Filenames</option>
            <option value="extract_entities">Extract Dates, People, Amounts & IDs</option>
            <option value="suggest_edits">Proofread & Suggest Find/Replace Edits</option>
            <option value="translate">Translate Document</option>
            <option value="qa">Ask a Question</option>
          </select>
          {action === 'translate' && (
            <input value={targetLang} onChange={(e) => setTargetLang(e.target.value)} placeholder="Target language" className="w-full px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent" />
          )}
          {action === 'qa' && (
            <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="What do you want to know?" className="w-full px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent" />
          )}
          <button onClick={run} disabled={busy || !text.trim()} className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg cop-btn-primary font-semibold disabled:opacity-40">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Run AI Analysis
          </button>
        </div>
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={5}
        placeholder="…or paste document text directly here"
        className="w-full px-3.5 py-2.5 text-xs rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent font-mono"
      />
      {err && <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-200">{err}</div>}
      {result && (
        <div className="rounded-xl border border-[#e2e8f0] dark:border-indigo-400/20 bg-[#f4f6fb] dark:bg-[#171a42] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">AI Result</span>
            <button
              onClick={() => {
                navigator.clipboard.writeText(result);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#4f46e5] dark:text-[#818cf8]"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <div className="text-sm whitespace-pre-wrap leading-relaxed">{result}</div>
        </div>
      )}
    </div>
  );
}
