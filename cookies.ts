import type { CookiePreferences, WorkflowBlueprint } from './types';

const COOKIE_CONSENT_KEY = 'paperline_cookie_consent';
const COOKIE_THEME_KEY = 'paperline_theme';
const STORAGE_WORKFLOWS_KEY = 'paperline_saved_workflows';
const STORAGE_SIGNATURES_KEY = 'paperline_saved_signatures';
const STORAGE_RECENT_TOOLS_KEY = 'paperline_recent_tools';

export function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export function setCookie(name: string, value: string, days = 365): void {
  if (typeof document === 'undefined') return;
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
}

export function deleteCookie(name: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax`;
}

export function readCookieConsent(): CookiePreferences | null {
  const raw = getCookie(COOKIE_CONSENT_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as CookiePreferences;
  } catch {
    return null;
  }
}

export function writeCookieConsent(prefs: CookiePreferences): void {
  setCookie(COOKIE_CONSENT_KEY, JSON.stringify(prefs), 365);
}

export interface IpConsentStatus {
  hasConsented: boolean;
  prefs: CookiePreferences | null;
  networkId?: string;
}

export async function fetchIpConsentStatus(): Promise<IpConsentStatus | null> {
  try {
    const res = await fetch('/api/consent/status', {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as IpConsentStatus;
    if (data.hasConsented && data.prefs) {
      writeCookieConsent(data.prefs);
    }
    return data;
  } catch {
    return null;
  }
}

export async function saveIpConsent(prefs: CookiePreferences): Promise<boolean> {
  writeCookieConsent(prefs);
  try {
    const res = await fetch('/api/consent/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(prefs),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function resetIpConsent(): Promise<void> {
  clearAllLocalPreferences();
  try {
    await fetch('/api/consent/reset', {
      method: 'DELETE',
    });
  } catch {
    // ignore offline errors
  }
}

export function readSavedTheme(): 'light' | 'dark' {
  const fromCookie = getCookie(COOKIE_THEME_KEY);
  if (fromCookie === 'dark' || fromCookie === 'light') return fromCookie;
  try {
    const ls = localStorage.getItem(COOKIE_THEME_KEY);
    if (ls === 'dark' || ls === 'light') return ls;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

export function writeSavedTheme(theme: 'light' | 'dark'): void {
  const consent = readCookieConsent();
  if (!consent || consent.preferences) {
    setCookie(COOKIE_THEME_KEY, theme, 365);
  }
  try {
    localStorage.setItem(COOKIE_THEME_KEY, theme);
  } catch {
    // ignore storage errors
  }
}

export function readSavedWorkflows(): WorkflowBlueprint[] {
  try {
    const raw = localStorage.getItem(STORAGE_WORKFLOWS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeSavedWorkflows(workflows: WorkflowBlueprint[]): void {
  try {
    localStorage.setItem(STORAGE_WORKFLOWS_KEY, JSON.stringify(workflows.slice(0, 24)));
  } catch {
    // ignore quota errors
  }
}

export function readSavedSignatures(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_SIGNATURES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSignatureDataUrl(dataUrl: string): string[] {
  const current = readSavedSignatures().filter((s) => s !== dataUrl);
  const next = [dataUrl, ...current].slice(0, 6);
  try {
    localStorage.setItem(STORAGE_SIGNATURES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function deleteSavedSignature(dataUrl: string): string[] {
  const next = readSavedSignatures().filter((s) => s !== dataUrl);
  try {
    localStorage.setItem(STORAGE_SIGNATURES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function recordRecentTool(toolId: string): void {
  const consent = readCookieConsent();
  if (consent && !consent.workspaceHistory) return;
  try {
    const raw = localStorage.getItem(STORAGE_RECENT_TOOLS_KEY);
    const prev: string[] = raw ? JSON.parse(raw) : [];
    const next = [toolId, ...prev.filter((t) => t !== toolId)].slice(0, 8);
    localStorage.setItem(STORAGE_RECENT_TOOLS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function readRecentTools(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_RECENT_TOOLS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function clearAllLocalPreferences(): void {
  deleteCookie(COOKIE_CONSENT_KEY);
  deleteCookie(COOKIE_THEME_KEY);
  try {
    localStorage.removeItem(STORAGE_WORKFLOWS_KEY);
    localStorage.removeItem(STORAGE_SIGNATURES_KEY);
    localStorage.removeItem(STORAGE_RECENT_TOOLS_KEY);
    localStorage.removeItem(COOKIE_THEME_KEY);
  } catch {
    // ignore
  }
}
