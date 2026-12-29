import { useCallback, useEffect, useRef, useState } from 'react';
import { PaperlineLogoMark } from './PaperlineLogo';

interface OpeningCurtainProps {
  onComplete: () => void;
}

const PARTICLES = [
  { left: '14%', top: '68%', size: 4, delay: '0.1s', color: '#818cf8' },
  { left: '24%', top: '76%', size: 3, delay: '0.55s', color: '#c4b5fd' },
  { left: '36%', top: '82%', size: 5, delay: '0.25s', color: '#ffce3c' },
  { left: '48%', top: '74%', size: 3, delay: '0.8s', color: '#a5b4fc' },
  { left: '62%', top: '80%', size: 4, delay: '0.35s', color: '#f472b6' },
  { left: '74%', top: '72%', size: 5, delay: '0.6s', color: '#818cf8' },
  { left: '84%', top: '78%', size: 3, delay: '0.2s', color: '#e9d5ff' },
  { left: '90%', top: '64%', size: 4, delay: '0.7s', color: '#ffce3c' },
];

export function OpeningCurtain({ onComplete }: OpeningCurtainProps) {
  // 1 = Paper stack assembly + laser scan + live signature ink draw
  // 2 = Brand emblem shockwave + masked Paperline light-sheen title reveal
  // 3 = Split cinema shutter unveil straight onto the live website
  const [act, setAct] = useState<1 | 2 | 3>(1);
  const doneRef = useRef(false);
  const exitStartedRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const triggerExit = useCallback(() => {
    if (exitStartedRef.current || doneRef.current) return;
    exitStartedRef.current = true;
    clearTimers();
    setAct(3);
    const finishId = window.setTimeout(() => {
      if (!doneRef.current) {
        doneRef.current = true;
        onComplete();
      }
    }, 600);
    timersRef.current.push(finishId);
  }, [clearTimers, onComplete]);

  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      doneRef.current = true;
      onComplete();
      return;
    }

    const tAct2 = window.setTimeout(() => setAct(2), 1120);
    const tExit = window.setTimeout(() => triggerExit(), 2480);
    timersRef.current.push(tAct2, tExit);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        triggerExit();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      clearTimers();
    };
  }, [clearTimers, onComplete, triggerExit]);

  const isExiting = act === 3;

  return (
    <div
      className={`fixed inset-0 z-[100] select-none overflow-hidden ${
        isExiting ? 'pointer-events-none' : 'cursor-pointer'
      }`}
      role="status"
      aria-label="Opening Paperline"
      onClick={triggerExit}
    >
      {/* Top & bottom matte cinema curtains that split apart on exit */}
      <div
        className={`absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-[#070817] via-[#0c0e28] to-[#101230] ${
          isExiting ? 'intro-shutter-top-exit' : ''
        }`}
      />
      <div
        className={`absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#070817] via-[#0c0e28] to-[#101230] ${
          isExiting ? 'intro-shutter-bottom-exit' : ''
        }`}
      />

      {/* Center cinematic stage */}
      <div
        className={`absolute inset-0 flex flex-col items-center justify-center px-6 ${
          isExiting ? 'intro-stage-exit' : ''
        }`}
      >
        {/* Perspective architectural blueprint grid */}
        <div
          className="intro-grid pointer-events-none absolute -inset-x-24 -bottom-24 h-[72vh]"
          aria-hidden="true"
        />

        {/* Atmospheric volumetric light shafts */}
        <div
          className="intro-orb pointer-events-none absolute -top-28 left-[18%] h-[420px] w-[420px] rounded-full bg-[#4f46e5]/30 blur-[130px]"
          aria-hidden="true"
        />
        <div
          className="intro-orb pointer-events-none absolute -bottom-28 right-[14%] h-[400px] w-[400px] rounded-full bg-[#7c3aed]/28 blur-[130px]"
          style={{ animationDelay: '-1.6s' }}
          aria-hidden="true"
        />
        <div
          className="intro-orb pointer-events-none absolute top-1/3 left-1/2 -translate-x-1/2 h-[220px] w-[520px] rounded-full bg-[#ffce3c]/10 blur-[120px]"
          style={{ animationDelay: '-0.8s' }}
          aria-hidden="true"
        />

        {/* Floating dust motes */}
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          {PARTICLES.map((p, idx) => (
            <span
              key={idx}
              className="intro-particle absolute rounded-full"
              style={{
                left: p.left,
                top: p.top,
                width: `${p.size}px`,
                height: `${p.size}px`,
                backgroundColor: p.color,
                animationDelay: p.delay,
                boxShadow: `0 0 12px ${p.color}`,
              }}
            />
          ))}
        </div>

        {/* Fine cinema vignette framing */}
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_38%,rgba(5,6,18,0.72)_100%)]"
          aria-hidden="true"
        />

        {/* Act 1 & 2 Visual Focal Anchor */}
        <div className="relative z-10 flex flex-col items-center">
          {/* 3D Layered PDF Stack with Laser Scan + Live Signature Stroke */}
          <div
            className={`relative w-[132px] h-[164px] flex items-center justify-center transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              act >= 2 ? 'scale-[0.84] -translate-y-3 opacity-95' : 'scale-100 translate-y-0 opacity-100'
            }`}
          >
            {/* Expanding hairline shockwave ring triggered at Act 2 */}
            {act >= 2 && (
              <div
                className="intro-ring-expand pointer-events-none absolute w-28 h-28 rounded-full border border-indigo-300/65"
                aria-hidden="true"
              />
            )}
            {act >= 2 && (
              <div
                className="intro-ring-expand pointer-events-none absolute w-28 h-28 rounded-full border border-amber-300/45"
                style={{ animationDelay: '0.14s' }}
                aria-hidden="true"
              />
            )}

            {/* Back indigo sheet */}
            <div className="intro-sheet-back absolute w-[108px] h-[142px] rounded-2xl bg-gradient-to-br from-[#4f46e5] via-[#6366f1] to-[#312e81] border border-indigo-200/35 shadow-[0_24px_60px_rgba(79,70,229,0.45)]" />

            {/* Mid violet translucent sheet */}
            <div className="intro-sheet-mid absolute w-[108px] h-[142px] rounded-2xl bg-gradient-to-br from-[#7c3aed]/90 to-[#4338ca]/90 border border-violet-200/35 shadow-[0_20px_50px_rgba(124,58,237,0.4)] backdrop-blur-sm" />

            {/* Front hero document sheet */}
            <div className="intro-sheet-front relative w-[112px] h-[148px] rounded-2xl bg-[#fbfcff] border border-white/95 shadow-[0_32px_90px_rgba(79,70,229,0.55)] p-3.5 flex flex-col justify-between overflow-hidden">
              {/* Laser scanner bar sweeping across page */}
              <div
                className="intro-laser-scan pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-transparent via-[#4f46e5] to-transparent shadow-[0_0_20px_4px_rgba(79,70,229,0.65)]"
                aria-hidden="true"
              />

              {/* Subtle header accent */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <PaperlineLogoMark size={18} />
                  <span className="h-[5px] w-10 rounded-full bg-gradient-to-r from-[#4f46e5] to-[#7c3aed]" />
                </div>
                <span className="h-2.5 w-2.5 rounded-sm bg-[#ffce3c] rotate-12" />
              </div>

              {/* Clean typographic wireframe lines */}
              <div className="space-y-2 my-1">
                <div className="h-[4px] w-11/12 rounded-full bg-[#101230]/85" />
                <div className="h-[3px] w-4/5 rounded-full bg-[#101230]/25" />
                <div className="h-[3px] w-full rounded-full bg-[#4f46e5]/30" />
                <div className="h-[3px] w-3/4 rounded-full bg-[#101230]/20" />
                <div className="rounded-md bg-[#eef2ff] border border-[#c7d2fe] px-2 py-1">
                  <div className="h-[2.5px] w-4/5 rounded-full bg-[#4f46e5]/75" />
                </div>
              </div>

              {/* Real self-drawing signature curve */}
              <div className="flex items-end justify-between pt-1">
                <svg viewBox="0 0 96 24" className="w-16 h-4 text-[#4f46e5]" fill="none" aria-hidden="true">
                  <path
                    d="M3 18 C 12 4, 18 22, 26 11 C 33 2, 36 20, 46 12 C 53 7, 56 17, 65 13 C 73 10, 78 14, 93 11"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="intro-ink-draw"
                  />
                </svg>
                <span className="font-mono text-[8px] font-semibold tracking-wider text-[#4f46e5]">PDF</span>
              </div>
            </div>
          </div>

          {/* Act 2: Masked Brand Wordmark + Specular Light Sweep */}
          <div className="mt-6 flex flex-col items-center min-h-[96px]">
            {act >= 2 && (
              <>
                <div className="intro-brand-mask relative overflow-hidden px-3 py-1">
                  <h1 className="font-display text-[clamp(2.6rem,6vw,4.5rem)] leading-none font-extrabold tracking-[-0.03em] bg-gradient-to-r from-white via-[#c7d2fe] to-[#e9d5ff] bg-clip-text text-transparent">
                    Paperline
                  </h1>
                  <span
                    className="intro-sheen-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent"
                    aria-hidden="true"
                  />
                </div>

                <p
                  className="intro-wordmark-enter mt-3 flex items-center gap-2.5 text-xs sm:text-sm font-medium text-indigo-200/80 tracking-[0.02em]"
                  style={{ animationDelay: '0.16s' }}
                >
                  <span>PDF Editor</span>
                  <span aria-hidden="true" className="text-indigo-300/50">·</span>
                  <span>35 Browser Tools</span>
                  <span aria-hidden="true" className="text-indigo-300/50">·</span>
                  <span>65+ Fonts</span>
                </p>
              </>
            )}
          </div>
        </div>

        {/* Minimal thin cinema progress bar + Skip action */}
        <div className="absolute bottom-8 inset-x-0 z-10 flex flex-col items-center gap-3 px-6">
          <div className="w-40 h-[2px] rounded-full bg-white/15 overflow-hidden">
            <div className="intro-progress-fill h-full w-full bg-gradient-to-r from-[#818cf8] via-[#c4b5fd] to-[#ffce3c]" />
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerExit();
            }}
            className="text-xs font-medium text-indigo-200/75 hover:text-white transition-colors px-3 py-1 rounded-full hover:bg-white/10"
          >
            Skip intro
          </button>
        </div>
      </div>
    </div>
  );
}
