import { useState } from 'react';
import { Cookie, X } from 'lucide-react';
import { clearAllLocalPreferences, saveIpConsent } from '../lib/cookies';
import type { CookiePreferences } from '../lib/types';

interface CookieBannerProps {
  open: boolean;
  onDecide: (prefs: CookiePreferences) => void;
  onClose: () => void;
}

export function CookieBanner({ open, onDecide, onClose }: CookieBannerProps) {
  const [customize, setCustomize] = useState(false);
  const [allowPrefs, setAllowPrefs] = useState(true);
  const [allowHistory, setAllowHistory] = useState(true);

  if (!open) return null;

  const commit = (preferences: boolean, workspaceHistory: boolean) => {
    const decision: CookiePreferences = {
      necessary: true,
      preferences,
      workspaceHistory,
      decidedAt: new Date().toISOString(),
    };
    void saveIpConsent(decision);
    onDecide(decision);
  };

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 sm:w-[400px] z-50 bg-white dark:bg-[#171a42] border border-[#e2e8f0] dark:border-indigo-400/25 rounded-2xl shadow-[0_20px_50px_-14px_rgba(79,70,229,0.22)] p-5 space-y-3.5 animate-reveal">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
          <Cookie className="w-4 h-4 text-[#4f46e5] dark:text-[#818cf8] shrink-0" />
          Cookies & Local Privacy
        </div>
        <button
          onClick={onClose}
          className="text-[#566175] hover:text-[#0F172A] dark:text-[#a5b4fc] dark:hover:text-white p-1 rounded-full hover:bg-[#eef2ff] dark:hover:bg-[#1d2152] transition-colors"
          aria-label="Close cookie preferences"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-xs text-[#566175] dark:text-[#a5b4fc] leading-relaxed">
        No accounts or tracking ads. Paperline uses lightweight browser cookies strictly to remember your theme, saved workflows, and recent tools locally on this device.
      </p>

      {customize && (
        <div className="space-y-2.5 pt-2.5 border-t border-[#e2e8f0] dark:border-indigo-400/20 text-xs">
          <label className="flex items-center justify-between gap-3">
            <span>
              <strong className="block font-medium text-[#0F172A] dark:text-white">Essential Cookies</strong>
              <span className="text-[#566175] dark:text-[#a5b4fc]">Stores your cookie choice</span>
            </span>
            <input type="checkbox" checked disabled className="accent-[#4f46e5]" />
          </label>
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span>
              <strong className="block font-medium text-[#0F172A] dark:text-white">Theme & Editor Preferences</strong>
              <span className="text-[#566175] dark:text-[#a5b4fc]">Remembers light/dark mode</span>
            </span>
            <input
              type="checkbox"
              checked={allowPrefs}
              onChange={(e) => setAllowPrefs(e.target.checked)}
              className="accent-[#4f46e5]"
            />
          </label>
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span>
              <strong className="block font-medium text-[#0F172A] dark:text-white">Saved Workflows & Recent Tools</strong>
              <span className="text-[#566175] dark:text-[#a5b4fc]">Local browser history only</span>
            </span>
            <input
              type="checkbox"
              checked={allowHistory}
              onChange={(e) => setAllowHistory(e.target.checked)}
              className="accent-[#4f46e5]"
            />
          </label>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
        <div className="flex items-center gap-3 text-xs">
          <button
            onClick={() => setCustomize((v) => !v)}
            className="font-medium text-[#475569] dark:text-[#a5b4fc] hover:text-[#0F172A] dark:hover:text-white underline-offset-2 hover:underline"
          >
            {customize ? 'Hide Options' : 'Customize'}
          </button>
          <button
            onClick={() => {
              clearAllLocalPreferences();
              commit(false, false);
            }}
            className="font-medium text-[#475569] dark:text-[#a5b4fc] hover:text-rose-600"
          >
            Essential Only
          </button>
        </div>
        <button
          onClick={() => commit(customize ? allowPrefs : true, customize ? allowHistory : true)}
          className="cop-btn-primary px-5 py-2 rounded-full text-xs font-semibold whitespace-nowrap"
        >
          {customize ? 'Save Choices' : 'Accept Cookies'}
        </button>
      </div>
    </div>
  );
}
