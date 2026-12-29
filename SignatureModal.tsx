import React, { useEffect, useRef, useState } from 'react';
import { PenTool, Trash2, Type, Upload, X } from 'lucide-react';
import { deleteSavedSignature, readSavedSignatures, saveSignatureDataUrl } from '../lib/cookies';
import { ensureFontLoaded, getFontCssFamily } from '../lib/fontCatalog';
import { FontPicker } from './FontPicker';

interface SignatureModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (dataUrl: string) => void;
}

export function SignatureModal({ open, onClose, onSelect }: SignatureModalProps) {
  const [tab, setTab] = useState<'draw' | 'type' | 'upload'>('draw');
  const [inkColor, setInkColor] = useState('#0f172a');
  const [typedText, setTypedText] = useState('');
  const [typedFontId, setTypedFontId] = useState('dancing-script');
  const [saved, setSaved] = useState<string[]>([]);
  const [saveLocally, setSaveLocally] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    if (open) {
      setSaved(readSavedSignatures());
    }
  }, [open]);

  useEffect(() => {
    if (!open || tab !== 'draw') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = inkColor;
  }, [open, tab, inkColor]);

  if (!open) return null;

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    drawingRef.current = true;
    const p = getPos(e);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const p = getPos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const commitDataUrl = (url: string) => {
    if (saveLocally) {
      setSaved(saveSignatureDataUrl(url));
    }
    onSelect(url);
    onClose();
  };

  const handleApplyDraw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    commitDataUrl(canvas.toDataURL('image/png'));
  };

  const handleApplyTyped = async () => {
    const text = typedText.trim();
    if (!text) return;
    await ensureFontLoaded(typedFontId, true, false);
    const c = document.createElement('canvas');
    c.width = 560;
    c.height = 170;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = inkColor;
    const fontCss = getFontCssFamily(typedFontId);
    const size = text.length > 20 ? 44 : text.length > 14 ? 54 : 66;
    ctx.font = `400 ${size}px ${fontCss}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(text, c.width / 2, c.height / 2);
    commitDataUrl(c.toDataURL('image/png'));
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        commitDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/55 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl bg-white dark:bg-[#171a42] border border-[#e2e8f0] dark:border-indigo-400/25 rounded-2xl overflow-hidden shadow-2xl shadow-black/30">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#e2e8f0] dark:border-indigo-400/20">
          <h3 className="font-display text-lg font-semibold text-[#0f172a] dark:text-[#EEF2FF]">Add Signature</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#566175] hover:text-[#0f172a] dark:text-[#94A3B8] dark:hover:text-white hover:bg-[#EEF2FF] dark:hover:bg-white/10 transition-colors"
            aria-label="Close signature dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-1 p-1 bg-[#EEF2FF] dark:bg-[#101230] rounded-xl">
              {[
                { id: 'draw' as const, label: 'Draw', icon: PenTool },
                { id: 'type' as const, label: 'Type', icon: Type },
                { id: 'upload' as const, label: 'Upload', icon: Upload },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() => setTab(t.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
                      tab === t.id
                        ? 'bg-white dark:bg-[#1d2152] text-[#4f46e5] dark:text-[#EEF2FF] shadow-sm'
                        : 'text-[#566175] dark:text-[#94A3B8] hover:text-[#0f172a] dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              {['#0f172a', '#4f46e5', '#1D4ED8', '#0F766E'].map((col) => (
                <button
                  key={col}
                  onClick={() => setInkColor(col)}
                  className={`w-6 h-6 rounded-full border-2 transition-transform ${
                    inkColor === col ? 'scale-110 border-[#4f46e5] ring-2 ring-[#4f46e5]/25' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: col }}
                  aria-label={`Select ink color ${col}`}
                />
              ))}
            </div>
          </div>

          {tab === 'draw' && (
            <div className="space-y-3">
              <div className="relative rounded-xl border-2 border-dashed border-[#cbd5e1] dark:border-indigo-400/30 bg-[#f4f6fb] overflow-hidden">
                <canvas
                  ref={canvasRef}
                  width={560}
                  height={190}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="w-full h-44 cursor-crosshair touch-none"
                />
                <div className="pointer-events-none absolute inset-x-8 bottom-7 border-b border-slate-300" />
              </div>
              <div className="flex items-center justify-between">
                <button
                  onClick={clearCanvas}
                  className="text-xs font-medium text-[#566175] dark:text-[#94A3B8] hover:text-[#4f46e5] transition-colors"
                >
                  Clear Pad
                </button>
                <button
                  onClick={handleApplyDraw}
                  className="cop-btn-primary px-5 py-2 text-xs font-semibold rounded-lg"
                >
                  Place Signature
                </button>
              </div>
            </div>
          )}

          {tab === 'type' && (
            <div className="space-y-3">
              <input
                type="text"
                value={typedText}
                onChange={(e) => setTypedText(e.target.value)}
                placeholder="Type your full name"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#e2e8f0] dark:border-indigo-400/25 bg-transparent focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/15"
              />
              <FontPicker
                label="Signature Font (65+ Styles)"
                value={typedFontId}
                onChange={setTypedFontId}
                defaultCategory="script"
              />
              <div className="rounded-xl border border-[#e2e8f0] dark:border-indigo-400/20 bg-[#f4f6fb] px-4 py-6 text-center overflow-hidden">
                <div
                  className="text-4xl truncate"
                  style={{ color: inkColor, fontFamily: getFontCssFamily(typedFontId) }}
                >
                  {typedText.trim() || 'A. Sharma'}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'dancing-script', label: 'Dancing' },
                  { id: 'great-vibes', label: 'Great Vibes' },
                  { id: 'pacifico', label: 'Pacifico' },
                  { id: 'satisfy', label: 'Satisfy' },
                  { id: 'caveat', label: 'Caveat' },
                  { id: 'allura', label: 'Allura' },
                  { id: 'playfair-display', label: 'Playfair' },
                ].map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      void ensureFontLoaded(preset.id);
                      setTypedFontId(preset.id);
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-xs transition-colors ${
                      typedFontId === preset.id
                        ? 'border-[#4f46e5] bg-[#EEF2FF] text-[#4f46e5] dark:bg-indigo-500/25 dark:text-white'
                        : 'border-[#e2e8f0] dark:border-indigo-400/20 hover:border-[#4f46e5]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="flex justify-end">
                <button
                  onClick={() => { void handleApplyTyped(); }}
                  disabled={!typedText.trim()}
                  className="cop-btn-primary px-5 py-2 text-xs font-semibold rounded-lg disabled:opacity-40"
                >
                  Place Signature
                </button>
              </div>
            </div>
          )}

          {tab === 'upload' && (
            <label className="block cursor-pointer rounded-xl border-2 border-dashed border-[#cbd5e1] dark:border-indigo-400/30 p-8 text-center hover:border-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#818cf8]/10 transition-colors">
              <Upload className="w-6 h-6 mx-auto text-[#4f46e5] dark:text-[#818cf8] mb-2" />
              <div className="text-sm font-medium text-[#0f172a] dark:text-[#EEF2FF]">Upload transparent PNG or JPG signature</div>
              <div className="text-xs text-[#566175] dark:text-[#94A3B8] mt-1">Stays 100% locally in your browser</div>
              <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleUpload} />
            </label>
          )}

          <label className="flex items-center gap-2 text-xs text-[#566175] dark:text-[#94A3B8] pt-1">
            <input
              type="checkbox"
              checked={saveLocally}
              onChange={(e) => setSaveLocally(e.target.checked)}
              className="accent-[#4f46e5]"
            />
            Remember this signature locally in my browser for quick reuse
          </label>

          {saved.length > 0 && (
            <div className="pt-3 border-t border-[#e2e8f0] dark:border-indigo-400/20">
              <div className="text-xs font-medium text-[#566175] dark:text-[#94A3B8] mb-2">Saved Signatures</div>
              <div className="grid grid-cols-3 gap-2">
                {saved.map((url, idx) => (
                  <div
                    key={`${idx}-${url.slice(-12)}`}
                    className="group relative h-14 rounded-xl border border-[#e2e8f0] dark:border-indigo-400/20 bg-[#f4f6fb] p-1.5 flex items-center justify-center"
                  >
                    <button
                      onClick={() => {
                        onSelect(url);
                        onClose();
                      }}
                      className="w-full h-full flex items-center justify-center"
                    >
                      <img src={url} alt="Saved signature" className="max-h-full max-w-full object-contain" />
                    </button>
                    <button
                      onClick={() => setSaved(deleteSavedSignature(url))}
                      className="absolute -top-1.5 -right-1.5 p-1 rounded-full bg-[#0f172a] text-white opacity-0 group-hover:opacity-100 transition-opacity"
                      aria-label="Delete saved signature"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
