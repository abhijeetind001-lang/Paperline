import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowRight,
  CheckSquare,
  Combine,
  Crop,
  FileCode2,
  FileImage,
  FileSearch,
  FileSpreadsheet,
  FileText,
  GitCompare,
  Layers,
  Menu,
  Moon,
  PenTool,
  QrCode,
  Receipt,
  RotateCcw,
  RotateCw,
  ScanText,
  Scissors,
  Search,
  ShieldAlert,
  Sparkles,
  Stamp,
  Sun,
  Tag,
  TextCursorInput,
  Trash2,
  Upload,
  Wand2,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { AiWorkflowBuilder } from './components/AiWorkflowBuilder';
import { CookieBanner } from './components/CookieBanner';
import { HomePage } from './components/HomePage';
import {
  AboutPage,
  ChangelogPage,
  CookiePolicyPage,
  FaqPage,
  FeaturesPage,
  PricingPage,
  PrivacyPolicyPage,
  SecurityPage,
  TermsOfServicePage,
} from './components/LegalAndInfoPages';
import { OpeningCurtain } from './components/OpeningCurtain';
import { PaperlineLogo } from './components/PaperlineLogo';
import { PdfEditorStudio } from './components/PdfEditorStudio';
import { ToolRunner } from './components/ToolRunner';
import {
  fetchIpConsentStatus,
  readCookieConsent,
  readRecentTools,
  readSavedTheme,
  recordRecentTool,
  writeSavedTheme,
} from './lib/cookies';
import { buildSamplePdf } from './lib/pdfEngine';
import { applyRouteSeo } from './lib/seo';
import { TOOL_CATEGORIES, TOOLS_CATALOG } from './lib/toolsCatalog';
import type { EditorToolMode, ToolCategory, ToolId } from './lib/types';

function readRouteFromLocation(): string {
  const hashRaw = window.location.hash.replace(/^#/, '');
  if (hashRaw && hashRaw.startsWith('/')) {
    return hashRaw.length > 1 ? hashRaw.replace(/\/+$/, '') : '/';
  }
  const pathRaw = window.location.pathname || '/';
  return pathRaw.length > 1 ? pathRaw.replace(/\/+$/, '') : '/';
}

const TOOL_ICON_MAP: Record<ToolId, typeof FileText> = {
  'edit-pdf': TextCursorInput,
  'ai-workflow': Wand2,
  'merge-pdf': Combine,
  'split-pdf': Scissors,
  'remove-pages': Trash2,
  'extract-pages': Layers,
  'reorder-rotate': RotateCw,
  'compress-pdf': Zap,
  'remove-blank-pages': Trash2,
  'crop-whitespace': Crop,
  'images-to-pdf': FileImage,
  'text-to-pdf': FileText,
  'csv-to-pdf': FileSpreadsheet,
  'invoice-generator': Receipt,
  'pdf-to-images': FileImage,
  'pdf-to-text': FileText,
  'image-to-text': ScanText,
  'pdf-to-html': FileCode2,
  'contact-sheet': Layers,
  'watermark-pdf': Stamp,
  'page-numbers': CheckSquare,
  'header-footer': FileText,
  'sign-pdf': PenTool,
  'redact-pdf': ShieldAlert,
  'metadata-editor': Tag,
  'flatten-pdf': Layers,
  'compare-pdfs': GitCompare,
  'grayscale-pdf': FileImage,
  'repair-pdf': Wrench,
  'batch-renamer': Tag,
  'image-optimizer': FileImage,
  'qr-generator': QrCode,
  'zip-studio': Archive,
  'file-inspector': FileSearch,
  'ai-assistant': Sparkles,
};

const NAV_ITEMS = [
  { path: '/features', label: 'Features' },
  { path: '/editor', label: 'Edit PDF' },
  { path: '/workflows', label: 'AI Workflows' },
  { path: '/tools', label: 'All Tools' },
  { path: '/pricing', label: 'Pricing' },
];

export function App() {
  const [route, setRoute] = useState<string>(() => readRouteFromLocation());
  const [editorFile, setEditorFile] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [editorMode, setEditorMode] = useState<EditorToolMode>('edit-text');
  const [editorOpenAi, setEditorOpenAi] = useState(false);

  const [showIntro, setShowIntro] = useState(() => {
    try {
      return !sessionStorage.getItem('paperline_intro_seen');
    } catch {
      return true;
    }
  });
  const [showCookies, setShowCookies] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => readSavedTheme());

  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState<ToolCategory>('all');
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const syncRoute = () => {
      setRoute(readRouteFromLocation());
      setMobileMenuOpen(false);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    writeSavedTheme(theme);
  }, [theme]);

  useEffect(() => {
    setRecentIds(readRecentTools());
    applyRouteSeo(route);
  }, [route]);

  const navigate = useCallback((target: string) => {
    const normalized = target.startsWith('/') ? target : `/${target}`;
    if (window.location.pathname !== normalized || window.location.hash) {
      try {
        window.history.pushState({}, '', normalized);
      } catch {
        window.location.hash = normalized;
      }
    }
    setRoute(normalized);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const ipConsentRef = useRef<{ checked: boolean; needsPrompt: boolean }>({
    checked: false,
    needsPrompt: false,
  });
  const introDoneRef = useRef(!showIntro);

  useEffect(() => {
    let active = true;
    fetchIpConsentStatus().then((status) => {
      if (!active) return;
      const needsPrompt = status ? !status.hasConsented : !readCookieConsent();
      ipConsentRef.current = { checked: true, needsPrompt };
      if (needsPrompt && introDoneRef.current) {
        setTimeout(() => {
          if (active) setShowCookies(true);
        }, 450);
      } else if (!needsPrompt) {
        setShowCookies(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleIntroComplete = useCallback(() => {
    setShowIntro(false);
    introDoneRef.current = true;
    try {
      sessionStorage.setItem('paperline_intro_seen', '1');
    } catch {
      // ignore storage errors
    }
    if (ipConsentRef.current.checked && ipConsentRef.current.needsPrompt) {
      setTimeout(() => setShowCookies(true), 450);
    }
  }, []);

  const launchTool = useCallback(
    (id: ToolId) => {
      recordRecentTool(id);
      setRecentIds(readRecentTools());
      if (id === 'edit-pdf') {
        setEditorMode('edit-text');
        setEditorOpenAi(false);
        navigate('/editor');
      } else if (id === 'sign-pdf') {
        setEditorMode('signature');
        setEditorOpenAi(false);
        navigate('/editor');
      } else if (id === 'redact-pdf') {
        setEditorMode('redact');
        setEditorOpenAi(false);
        navigate('/editor');
      } else if (id === 'ai-workflow') {
        navigate('/workflows');
      } else {
        navigate(`/tools/${id}`);
      }
    },
    [navigate]
  );

  const handleQuickOpenPdf = useCallback(
    async (file?: File) => {
      if (!file) return;
      const bytes = new Uint8Array(await file.arrayBuffer());
      setEditorFile({ name: file.name, bytes });
      setEditorMode('edit-text');
      setEditorOpenAi(false);
      navigate('/editor');
    },
    [navigate]
  );

  const handleOpenSampleEditor = useCallback(
    async (mode: EditorToolMode = 'edit-text', openAi = false) => {
      const sample = await buildSamplePdf();
      setEditorFile({ name: 'paperline_works_guide.pdf', bytes: sample });
      setEditorMode(mode);
      setEditorOpenAi(openAi);
      navigate('/editor');
    },
    [navigate]
  );

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return TOOLS_CATALOG.filter((t) => {
      if (category !== 'all' && t.category !== category) return false;
      if (!q) return true;
      return t.name.toLowerCase().includes(q) || t.shortDesc.toLowerCase().includes(q);
    });
  }, [searchQuery, category]);

  const activeToolSlug = route.startsWith('/tools/') ? (route.replace('/tools/', '') as ToolId) : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6fb] text-[#0f172a] dark:bg-[#101230] dark:text-[#eef2ff] transition-colors">
      {showIntro && <OpeningCurtain onComplete={handleIntroComplete} />}

      {/* ComeOnPDF Frosted Glass Header */}
      <header className="sticky top-0 z-40 h-16 bg-white/85 dark:bg-[#101230]/85 backdrop-blur-md border-b border-[#e2e8f0] dark:border-indigo-400/15">
        <div className="max-w-[1280px] h-full mx-auto px-4 md:px-8 flex items-center justify-between gap-4">
          <button
            onClick={() => navigate('/')}
            className="whitespace-nowrap shrink-0"
            aria-label="Paperline home"
          >
            <PaperlineLogo size="md" />
          </button>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1 text-sm font-semibold text-[#566175] dark:text-[#c7d2fe]/80">
            {NAV_ITEMS.map((item) => {
              const active =
                route === item.path ||
                (item.path === '/tools' && route.startsWith('/tools/'));
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      if (item.path === '/editor') setEditorOpenAi(false);
                      navigate(item.path);
                    }
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`px-3.5 py-2 rounded-[10px] transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#eef2ff] text-[#4338ca] dark:bg-indigo-500/20 dark:text-[#c7d2fe]'
                      : 'hover:bg-[#eef2ff] hover:text-[#4338ca] dark:hover:bg-indigo-500/15 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              className="w-9 h-9 rounded-[10px] flex items-center justify-center text-[#566175] dark:text-[#c7d2fe] hover:bg-[#eef2ff] dark:hover:bg-indigo-500/15 transition-colors"
              aria-label="Toggle theme"
              title="Switch light/dark theme"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => handleQuickOpenPdf(e.target.files?.[0])}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-full cop-btn-primary whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              Open PDF
            </button>
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden w-9 h-9 rounded-[10px] flex items-center justify-center text-[#0f172a] dark:text-[#eef2ff] hover:bg-[#eef2ff] dark:hover:bg-indigo-500/15"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Full Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#e2e8f0] dark:border-indigo-400/20 bg-white/95 dark:bg-[#101230]/95 backdrop-blur-md px-4 py-4 space-y-1 shadow-2xl">
            {[
              { path: '/', label: 'Home' },
              ...NAV_ITEMS,
              { path: '/about', label: 'About' },
              { path: '/faq', label: 'FAQ' },
              { path: '/privacy', label: 'Privacy Policy' },
            ].map((item) => {
              const active = route === item.path;
              return (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-[#eef2ff] text-[#4338ca] dark:bg-indigo-500/20 dark:text-[#c7d2fe]'
                      : 'text-[#334155] dark:text-[#c7d2fe] hover:bg-[#eef2ff] dark:hover:bg-indigo-500/15'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <div className="pt-3 mt-2 border-t border-[#e2e8f0] dark:border-indigo-400/20">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  fileInputRef.current?.click();
                }}
                className="cop-btn-primary w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold rounded-full"
              >
                <Upload className="w-4 h-4" />
                Open PDF File
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Route Outlet */}
      <main className="flex-1">
        {route === '/' && (
          <HomePage
            onNavigate={navigate}
            onOpenFileInEditor={handleQuickOpenPdf}
            onOpenSampleEditor={handleOpenSampleEditor}
          />
        )}

        {route === '/editor' && (
          <PdfEditorStudio
            initialFile={editorFile}
            initialMode={editorMode}
            initialRightTab={editorOpenAi ? 'ai' : 'tool'}
            onBack={() => navigate('/')}
          />
        )}

        {route === '/workflows' && (
          <AiWorkflowBuilder
            onOpenInEditor={(f) => {
              setEditorFile(f);
              setEditorMode('edit-text');
              setEditorOpenAi(false);
              navigate('/editor');
            }}
          />
        )}

        {activeToolSlug && (
          <ToolRunner
            toolId={activeToolSlug}
            onBack={() => navigate('/tools')}
            onNavigate={navigate}
            onOpenInEditor={(f) => {
              setEditorFile(f);
              setEditorMode('edit-text');
              setEditorOpenAi(false);
              navigate('/editor');
            }}
          />
        )}

        {route === '/tools' && (
          <section className="max-w-[1140px] mx-auto px-4 sm:px-5 md:px-8 py-12 md:py-14 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
              <div>
                <p className="text-xs font-bold text-[#4f46e5] dark:text-[#a5b4fc] mb-2">
                  All Tools Directory
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                  35 PDF & file tools, free forever
                </h1>
              </div>
              <div className="relative w-full md:w-80">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#566175]" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search merge, remove space, rename…"
                  className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-[#cbd5e1] dark:border-indigo-400/25 bg-white dark:bg-[#171a42] focus:outline-none focus:border-[#4f46e5]"
                />
              </div>
            </div>

            <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#171a42] border border-[#e2e8f0] dark:border-indigo-400/20 rounded-xl overflow-x-auto w-fit max-w-full">
              {TOOL_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setCategory(cat.id)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    category === cat.id
                      ? 'cop-btn-primary'
                      : 'text-[#566175] dark:text-[#c7d2fe] hover:bg-[#eef2ff] dark:hover:bg-indigo-500/15'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {recentIds.length > 0 && !searchQuery && category === 'all' && (
              <div className="flex items-center gap-3 flex-wrap text-xs">
                <span className="text-[#566175] dark:text-[#a5b4fc]">Recently used:</span>
                {recentIds.slice(0, 5).map((rid) => {
                  const found = TOOLS_CATALOG.find((t) => t.id === rid);
                  if (!found) return null;
                  return (
                    <button
                      key={rid}
                      onClick={() => launchTool(found.id)}
                      className="font-semibold text-[#4f46e5] dark:text-[#c7d2fe] hover:underline underline-offset-4"
                    >
                      {found.name}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTools.map((tool) => {
                const Icon = TOOL_ICON_MAP[tool.id] || FileText;
                const toolHref =
                  tool.id === 'edit-pdf'
                    ? '/editor'
                    : tool.id === 'ai-workflow'
                      ? '/workflows'
                      : `/tools/${tool.id}`;
                return (
                  <a
                    key={tool.id}
                    href={toolHref}
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                        e.preventDefault();
                        launchTool(tool.id);
                      }
                    }}
                    className="cop-card text-left p-5 flex items-center gap-4 w-full"
                  >
                    <div className="cop-card-icon w-12 h-12 rounded-xl flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-display font-bold text-[15px] text-[#0f172a] dark:text-[#eef2ff] truncate">
                        {tool.name}
                      </div>
                      <p className="text-xs text-[#566175] dark:text-[#c7d2fe]/75 mt-0.5 leading-relaxed line-clamp-2">
                        {tool.shortDesc}
                      </p>
                    </div>
                    <ArrowRight className="cop-card-arrow w-4 h-4 shrink-0" />
                  </a>
                );
              })}
            </div>
          </section>
        )}

        {route === '/features' && <FeaturesPage onNavigate={navigate} />}
        {route === '/pricing' && <PricingPage onNavigate={navigate} />}
        {route === '/about' && <AboutPage onNavigate={navigate} />}
        {route === '/security' && <SecurityPage />}
        {route === '/privacy' && <PrivacyPolicyPage />}
        {route === '/terms' && <TermsOfServicePage />}
        {route === '/cookies' && <CookiePolicyPage onOpenCookieSettings={() => setShowCookies(true)} />}
        {route === '/faq' && <FaqPage />}
        {route === '/changelog' && <ChangelogPage />}
      </main>

      {/* Clean Multi-Column Footer */}
      {route !== '/editor' && (
        <footer className="border-t border-[#e2e8f0] dark:border-indigo-400/15 bg-white dark:bg-[#0d0f28]">
          <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-14 space-y-10">
            <div className="grid grid-cols-2 md:grid-cols-12 gap-8">
              <div className="col-span-2 md:col-span-4 space-y-3">
                <button
                  onClick={() => navigate('/')}
                  aria-label="Paperline home"
                >
                  <PaperlineLogo size="md" />
                </button>
                <p className="text-sm text-[#566175] dark:text-[#a5b4fc]/80 max-w-xs leading-relaxed">
                  Free browser-first PDF editor, AI workflow studio, and file utility suite. Your files stay on your device.
                </p>
              </div>

              <div className="md:col-span-2 space-y-2.5 text-sm">
                <div className="font-bold text-xs uppercase tracking-wider text-[#566175] dark:text-[#a5b4fc]">Popular Tools</div>
                <div className="flex flex-col gap-2 text-[#334155] dark:text-[#c7d2fe]">
                  {[
                    ['/editor', 'Edit PDF'],
                    ['/workflows', 'AI Workflow Builder'],
                    ['/tools/merge-pdf', 'Merge PDF'],
                    ['/tools/compress-pdf', 'Compress PDF'],
                    ['/tools/crop-whitespace', 'Trim Empty Space'],
                  ].map(([href, label]) => (
                    <a
                      key={href}
                      href={href}
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                          e.preventDefault();
                          navigate(href);
                        }
                      }}
                      className="text-left hover:text-[#4f46e5]"
                    >
                      {label}
                    </a>
                  ))}
                </div>
              </div>

              <div className="md:col-span-2 space-y-2.5 text-sm">
                <div className="font-bold text-xs uppercase tracking-wider text-[#566175] dark:text-[#a5b4fc]">Product</div>
                <div className="flex flex-col gap-2 text-[#334155] dark:text-[#c7d2fe]">
                  {[
                    ['/tools', 'All 35 Tools'],
                    ['/features', 'Deep Features'],
                    ['/pricing', 'Pricing ($0)'],
                    ['/faq', 'Help & FAQ'],
                    ['/changelog', 'Changelog'],
                  ].map(([href, label]) => (
                    <a
                      key={href}
                      href={href}
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                          e.preventDefault();
                          navigate(href);
                        }
                      }}
                      className="text-left hover:text-[#4f46e5]"
                    >
                      {label}
                    </a>
                  ))}
                </div>
              </div>

              <div className="md:col-span-2 space-y-2.5 text-sm">
                <div className="font-bold text-xs uppercase tracking-wider text-[#566175] dark:text-[#a5b4fc]">Company & Legal</div>
                <div className="flex flex-col gap-2 text-[#334155] dark:text-[#c7d2fe]">
                  {[
                    ['/about', 'About Paperline'],
                    ['/security', 'Security'],
                    ['/privacy', 'Privacy Policy'],
                    ['/terms', 'Terms of Service'],
                    ['/cookies', 'Cookie Policy'],
                  ].map(([href, label]) => (
                    <a
                      key={href}
                      href={href}
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                          e.preventDefault();
                          navigate(href);
                        }
                      }}
                      className="text-left hover:text-[#4f46e5]"
                    >
                      {label}
                    </a>
                  ))}
                </div>
              </div>

              <div className="md:col-span-2 space-y-2.5 text-sm">
                <div className="font-bold text-xs uppercase tracking-wider text-[#566175] dark:text-[#a5b4fc]">Preferences</div>
                <div className="flex flex-col gap-2 text-[#334155] dark:text-[#c7d2fe]">
                  <button onClick={() => setShowCookies(true)} className="text-left hover:text-[#4f46e5]">Cookie Settings</button>
                  <button onClick={() => setShowIntro(true)} className="text-left inline-flex items-center gap-1.5 hover:text-[#4f46e5]">
                    <RotateCcw className="w-3.5 h-3.5" />
                    Replay Intro
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-[#e2e8f0] dark:border-indigo-400/15 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#566175] dark:text-[#a5b4fc]/80">
              <span>© 2026 Paperline. Free browser-first PDF & file studio.</span>
              <span className="font-mono">No signup · No watermark · Local processing</span>
            </div>
          </div>
        </footer>
      )}

      <CookieBanner
        open={showCookies}
        onDecide={() => {
          ipConsentRef.current = { checked: true, needsPrompt: false };
          setShowCookies(false);
        }}
        onClose={() => {
          ipConsentRef.current = { checked: true, needsPrompt: false };
          setShowCookies(false);
        }}
      />
    </div>
  );
}

export default App;
