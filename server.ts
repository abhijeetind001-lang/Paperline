import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { TOOL_SEO_CONTENT } from './src/lib/toolSeoContent';
import type { ToolId } from './src/lib/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Fast bounded in-memory cache so repeated document questions respond instantly
const aiCache = new Map<string, string>();
function getCached(key: string): string | undefined {
  return aiCache.get(key);
}
function setCached(key: string, val: string) {
  if (aiCache.size >= 40) {
    const oldest = aiCache.keys().next().value;
    if (oldest) aiCache.delete(oldest);
  }
  aiCache.set(key, val);
}

const ALLOWED_STEP_TYPES = [
  'merge',
  'remove_blank_pages',
  'trim_margins',
  'collapse_gaps',
  'rotate',
  'grayscale',
  'compress',
  'watermark',
  'page_numbers',
  'header_footer',
  'find_replace',
  'flatten',
  'strip_metadata',
  'set_metadata',
  'extract_range',
  'reverse_pages',
] as const;

const BuildWorkflowRequestSchema = z.object({
  prompt: z.string().min(3).max(1500),
  context: z
    .object({
      fileCount: z.number().int().min(0).max(500).optional(),
      totalPages: z.number().int().min(0).max(5000).optional(),
      fileNames: z.array(z.string().max(180)).max(20).optional(),
      sampleText: z.string().max(3000).optional(),
    })
    .optional(),
});

const AnalyzePdfRequestSchema = z.object({
  action: z.enum([
    'summarize',
    'rename',
    'extract_entities',
    'rewrite',
    'qa',
    'suggest_edits',
    'translate',
  ]),
  text: z.string().min(1).max(30000),
  fileName: z.string().max(240).optional(),
  question: z.string().max(1000).optional(),
  targetLanguage: z.string().max(80).optional(),
  tone: z.string().max(80).optional(),
});

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return {
      status: 403,
      message: 'API key rejected. Please check GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'AI rate limit reached. Please wait a moment and try again.',
    };
  }
  return {
    status: 500,
    message: raw || 'Failed to reach the AI service.',
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '14mb' }));
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(getAiClient()) });
  });

  // Persistent IP-hashed cookie consent memory (never stores raw IP addresses)
  interface StoredConsentRecord {
    necessary: true;
    preferences: boolean;
    workspaceHistory: boolean;
    decidedAt: string;
  }

  const CONSENT_DATA_DIR = path.resolve(__dirname, '.paperline-data');
  const CONSENT_STORE_PATH = path.resolve(CONSENT_DATA_DIR, 'cookie-consent-ips.json');
  const CONSENT_MAX_ENTRIES = 10000;
  const CONSENT_PEPPER = process.env.CONSENT_HASH_SALT || 'paperline-consent-ip-v1';

  const ConsentSaveSchema = z.object({
    necessary: z.literal(true),
    preferences: z.boolean(),
    workspaceHistory: z.boolean(),
    decidedAt: z.string().max(40).optional(),
  });

  const isSafeConsentPath = (target: string) =>
    target.startsWith(CONSENT_DATA_DIR + path.sep);

  const loadConsentStore = (): Map<string, StoredConsentRecord> => {
    const map = new Map<string, StoredConsentRecord>();
    try {
      if (!isSafeConsentPath(CONSENT_STORE_PATH) || !fs.existsSync(CONSENT_STORE_PATH)) {
        return map;
      }
      const raw = JSON.parse(fs.readFileSync(CONSENT_STORE_PATH, 'utf-8'));
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        for (const [hash, rec] of Object.entries(raw)) {
          if (
            /^[0-9a-f]{64}$/.test(hash) &&
            rec &&
            typeof rec === 'object' &&
            'necessary' in rec &&
            'preferences' in rec &&
            'workspaceHistory' in rec
          ) {
            const r = rec as Record<string, unknown>;
            map.set(hash, {
              necessary: true,
              preferences: Boolean(r.preferences),
              workspaceHistory: Boolean(r.workspaceHistory),
              decidedAt: typeof r.decidedAt === 'string' ? r.decidedAt.slice(0, 40) : new Date().toISOString(),
            });
          }
        }
      }
    } catch {
      // ignore corrupted store and start fresh
    }
    return map;
  };

  const consentStore = loadConsentStore();

  const persistConsentStore = () => {
    try {
      if (!isSafeConsentPath(CONSENT_STORE_PATH)) return;
      fs.mkdirSync(CONSENT_DATA_DIR, { recursive: true });
      while (consentStore.size > CONSENT_MAX_ENTRIES) {
        const oldestKey = consentStore.keys().next().value;
        if (!oldestKey) break;
        consentStore.delete(oldestKey);
      }
      const obj: Record<string, StoredConsentRecord> = {};
      for (const [k, v] of consentStore.entries()) {
        obj[k] = v;
      }
      const tmpPath = `${CONSENT_STORE_PATH}.tmp`;
      if (!isSafeConsentPath(tmpPath)) return;
      fs.writeFileSync(tmpPath, JSON.stringify(obj), 'utf-8');
      fs.renameSync(tmpPath, CONSENT_STORE_PATH);
    } catch {
      // ignore transient disk errors while keeping in-memory map active
    }
  };

  const getHashedClientIp = (req: express.Request): string => {
    const xff = req.headers['x-forwarded-for'];
    const rawForwarded = Array.isArray(xff) ? xff[0] : xff?.split(',')[0];
    const realIp = req.headers['x-real-ip'];
    const candidate = (
      rawForwarded ||
      (Array.isArray(realIp) ? realIp[0] : realIp) ||
      req.ip ||
      req.socket.remoteAddress ||
      'local'
    )
      .trim()
      .replace(/^::ffff:/i, '');
    const normalized = /^[0-9a-fA-F.:]+$/.test(candidate) ? candidate.toLowerCase() : 'unknown';
    return crypto
      .createHash('sha256')
      .update(`${CONSENT_PEPPER}:${normalized}`)
      .digest('hex');
  };

  app.get('/api/consent/status', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const ipHash = getHashedClientIp(req);
    const record = consentStore.get(ipHash) ?? null;
    res.json({
      hasConsented: Boolean(record),
      prefs: record,
      networkId: ipHash.slice(0, 8),
    });
  });

  app.post('/api/consent/save', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const parsed = ConsentSaveSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid cookie preference payload.' });
      return;
    }
    const ipHash = getHashedClientIp(req);
    const record: StoredConsentRecord = {
      necessary: true,
      preferences: parsed.data.preferences,
      workspaceHistory: parsed.data.workspaceHistory,
      decidedAt: parsed.data.decidedAt || new Date().toISOString(),
    };
    // Refresh insertion order for LRU bounding
    consentStore.delete(ipHash);
    consentStore.set(ipHash, record);
    persistConsentStore();
    res.json({
      ok: true,
      hasConsented: true,
      prefs: record,
      networkId: ipHash.slice(0, 8),
    });
  });

  app.delete('/api/consent/reset', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const ipHash = getHashedClientIp(req);
    consentStore.delete(ipHash);
    persistConsentStore();
    res.json({ ok: true, hasConsented: false });
  });

  // Clean, crawlable SEO routes (matching client router + exact metadata)
  const SEO_META_MAP: Record<string, { title: string; description: string; priority: string; changefreq: string }> = {
    '/': {
      title: 'Paperline — Free PDF Editor, AI Workflows & File Tools',
      description: 'Edit PDF text in place, remove empty space, redact sensitive data, merge, compress, and run AI document workflows free in your browser. Zero signup.',
      priority: '1.0',
      changefreq: 'weekly',
    },
    '/editor': {
      title: 'Edit PDF Studio — Text, Redact & Space | Paperline',
      description: 'Edit existing PDF text directly in place, remove blank gaps, auto-hide sensitive phone numbers and emails, sign, annotate, and export locally for free.',
      priority: '0.95',
      changefreq: 'weekly',
    },
    '/workflows': {
      title: 'AI PDF Workflow Builder — Automate Tasks | Paperline',
      description: 'Describe any multi-step PDF workflow in plain English and let AI build and execute merge, clean whitespace, find-replace, numbering, and compression locally.',
      priority: '0.95',
      changefreq: 'weekly',
    },
    '/tools': {
      title: 'All 35 Free PDF & File Tools | Paperline',
      description: 'Browse all 35 free browser-first PDF and file utilities: merge, split, compress, OCR image to text, convert, redact, batch rename, QR studio, and AI tools.',
      priority: '0.9',
      changefreq: 'weekly',
    },
    '/features': {
      title: 'Features — Edit Text, Space & AI | Paperline',
      description: 'Explore Paperline capabilities including live background-matched PDF text editing, 4-mode empty space removal, permanent redaction, and AI automation.',
      priority: '0.8',
      changefreq: 'monthly',
    },
    '/pricing': {
      title: 'Pricing — Free Forever, Zero Signup | Paperline',
      description: 'Paperline is 100% free with no account, no subscription paywalls, no daily file limits, and zero export watermarks.',
      priority: '0.8',
      changefreq: 'monthly',
    },
    '/faq': {
      title: 'FAQ & Help Center — PDF & AI Tools | Paperline',
      description: 'Find clear answers about Paperline privacy, local browser processing, editing existing PDF text, removing blank space, smart suggestions, and AI tools.',
      priority: '0.75',
      changefreq: 'monthly',
    },
    '/about': {
      title: 'About Paperline — Private PDF Workspace',
      description: 'Learn how Paperline combines an in-place PDF editor, 35 file utilities, and fast optional AI into a clean, free, browser-first workspace.',
      priority: '0.6',
      changefreq: 'monthly',
    },
    '/security': {
      title: 'Security & Local-First Privacy | Paperline',
      description: 'Understand how Paperline processes PDFs locally inside browser memory, permanently rasterizes redactions, and keeps optional AI requests strictly on demand.',
      priority: '0.65',
      changefreq: 'monthly',
    },
    '/changelog': {
      title: 'Changelog & Product Updates | Paperline',
      description: 'Read the latest updates, speed improvements, new smart suggestions, mobile editor upgrades, and PDF utility enhancements in Paperline.',
      priority: '0.6',
      changefreq: 'weekly',
    },
    '/privacy': {
      title: 'Privacy Policy — Local Processing | Paperline',
      description: 'Paperline processes core PDF and file operations locally in your browser with no user accounts, no tracking ad networks, and transparent cookie choices.',
      priority: '0.5',
      changefreq: 'yearly',
    },
    '/terms': {
      title: 'Terms of Service | Paperline',
      description: 'Review Paperline terms of service covering free browser-based PDF editing, file utilities, user-owned document outputs, and acceptable use.',
      priority: '0.5',
      changefreq: 'yearly',
    },
    '/cookies': {
      title: 'Cookie Policy & Preferences | Paperline',
      description: 'See how Paperline uses lightweight optional browser cookies strictly for theme preference, saved workflows, and recent tool shortcuts on your device.',
      priority: '0.5',
      changefreq: 'yearly',
    },
  };

  const TOOL_SLUGS = [
    ['merge-pdf', 'Merge PDF', 'Combine multiple PDFs and reorder files before merging into a single clean document.'],
    ['split-pdf', 'Split PDF', 'Split by custom page ranges or burst every single page into a downloadable ZIP.'],
    ['remove-pages', 'Remove Pages', 'Visually pick unwanted pages from the thumbnail grid and delete them cleanly.'],
    ['extract-pages', 'Extract Pages', 'Select specific pages or ranges and save them as a brand-new PDF document.'],
    ['reorder-rotate', 'Reorder & Rotate', 'Drag pages into any order, reverse stacks, or rotate individual sheets 90 degrees.'],
    ['compress-pdf', 'Compress PDF', 'Reduce PDF file size with light, balanced, strong, or grayscale optimization presets.'],
    ['remove-blank-pages', 'Delete Blank Pages', 'Automatically detect empty or near-blank scanned pages and remove them in one click.'],
    ['crop-whitespace', 'Trim Empty Space', 'Auto-crop empty white margins and collapse oversized blank vertical gaps inside pages.'],
    ['images-to-pdf', 'Images to PDF', 'Turn JPG, PNG, and WebP photos into a properly sized A4, Letter, or fit-to-image PDF.'],
    ['text-to-pdf', 'Markdown / Text to PDF', 'Write or paste formatted text and Markdown and export a crisp paginated vector PDF.'],
    ['csv-to-pdf', 'CSV / JSON to PDF Table', 'Convert spreadsheet CSV or JSON arrays into styled, readable PDF report tables.'],
    ['invoice-generator', 'Invoice Generator', 'Build clean itemized invoices with taxes, discounts, and bank notes exported as PDF.'],
    ['pdf-to-images', 'PDF to Images', 'Render every page as crisp PNG, JPG, or WebP at up to 3x resolution and download as ZIP.'],
    ['pdf-to-text', 'PDF to Text / Markdown', 'Extract selectable text page-by-page with instant copy and .txt or .md download.'],
    ['image-to-text', 'PDF / Image to Text (OCR)', 'Extract text from images, scans, and PDFs preserving exact font sizes, spacing, columns, and gaps.'],
    ['pdf-to-html', 'PDF to HTML', 'Export structured semantic HTML markup from extracted document headings and paragraphs.'],
    ['contact-sheet', 'Page Contact Sheet', 'Combine multiple PDF pages onto one printable 2×2 or 3×3 overview sheet PDF.'],
    ['watermark-pdf', 'Watermark PDF', 'Stamp single or tiled diagonal watermarks with custom angle, color, size, and opacity.'],
    ['page-numbers', 'Page Numbers & Bates', 'Add custom numbering, prefixes, start index, and placement across selected pages.'],
    ['header-footer', 'Header & Footer', 'Stamp dynamic running titles, dates, and page counts at the top or bottom margins.'],
    ['sign-pdf', 'Sign PDF', 'Draw, type, or upload reusable signatures and place them precisely on any page.'],
    ['redact-pdf', 'Redact PDF', 'Permanently black out sensitive content and flatten output so text cannot be copied.'],
    ['metadata-editor', 'Metadata Editor', 'Inspect, update, or completely strip hidden author, title, keywords, and creator tags.'],
    ['flatten-pdf', 'Flatten PDF', 'Lock interactive form fields and annotations permanently into static document pages.'],
    ['compare-pdfs', 'Compare PDFs', 'Compare two PDF versions side by side with exact line-level text addition and removal diffs.'],
    ['grayscale-pdf', 'Grayscale PDF', 'Convert color documents into sharp black-and-white print-ready ink-saver PDFs.'],
    ['repair-pdf', 'Repair / Rewrite PDF', 'Re-parse object tables and rebuild a clean, normalized PDF structure.'],
    ['batch-renamer', 'Batch File Renamer', 'Rename dozens of files using prefix, suffix, numbering, find/replace, case, or date rules.'],
    ['image-optimizer', 'Image Compressor & Resizer', 'Batch resize, convert between PNG/JPG/WebP, compress quality, and export as ZIP.'],
    ['qr-generator', 'QR Code Studio', 'Generate crisp high-resolution QR codes as SVG or PNG ready for PDFs and print.'],
    ['zip-studio', 'ZIP Archive Studio', 'Bundle multiple files into a ZIP archive or open and extract files inside any ZIP.'],
    ['file-inspector', 'File & Duplicate Inspector', 'Compute SHA-256 hashes, detect exact duplicate files, and inspect size and MIME details.'],
    ['ai-assistant', 'AI Summarize & Rename', 'Summarize documents, extract dates and totals, proofread edits, translate, and suggest filenames.'],
  ] as const;

  for (const [slug, name, shortDesc] of TOOL_SLUGS) {
    const rich = TOOL_SEO_CONTENT[slug as ToolId];
    if (rich) {
      SEO_META_MAP[`/tools/${slug}`] = {
        title: rich.title,
        description: rich.description,
        priority: '0.85',
        changefreq: 'monthly',
      };
    } else {
      const candidate = `${name} Free Online | Paperline`;
      SEO_META_MAP[`/tools/${slug}`] = {
        title: candidate.length <= 60 ? candidate : `${name} | Paperline`,
        description: `${shortDesc} Runs privately in your browser with zero signup.`.slice(0, 160),
        priority: '0.85',
        changefreq: 'monthly',
      };
    }
  }

  const escapeAttr = (val: string) =>
    val.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const resolveOrigin = (req: express.Request) => {
    const envUrl = process.env.APP_URL;
    if (envUrl && envUrl !== 'MY_APP_URL') {
      return envUrl.replace(/\/+$/, '');
    }
    const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
    return `${proto}://${req.get('host')}`;
  };

  const injectRouteSeoHtml = (html: string, reqPath: string, origin: string) => {
    const normalized = reqPath.length > 1 ? reqPath.replace(/\/+$/, '') : '/';
    const isKnown = Boolean(SEO_META_MAP[normalized]);
    const meta = SEO_META_MAP[normalized] ?? SEO_META_MAP['/'];
    const fullUrl = normalized === '/' ? `${origin}/` : `${origin}${normalized}`;
    const ogImg = `${origin}/src/assets/images/paperline_og_card_1798541453374.jpg`;
    const safeTitle = escapeAttr(meta.title);
    const safeDesc = escapeAttr(meta.description);
    const safeUrl = escapeAttr(fullUrl);
    const safeImg = escapeAttr(ogImg);

    const activeToolId: ToolId | null =
      normalized === '/editor'
        ? 'edit-pdf'
        : normalized === '/workflows'
          ? 'ai-workflow'
          : normalized.startsWith('/tools/')
            ? (normalized.replace('/tools/', '') as ToolId)
            : null;
    const rich = activeToolId ? TOOL_SEO_CONTENT[activeToolId] : undefined;
    const safeKeywords = rich ? escapeAttr(rich.keywords) : null;

    let out = html
      .replace(/<title>[\s\S]*?<\/title>/, `<title>${safeTitle}</title>`)
      .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/, `<meta name="description" content="${safeDesc}" />`)
      .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/, `<meta property="og:title" content="${safeTitle}" />`)
      .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/, `<meta property="og:description" content="${safeDesc}" />`)
      .replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/, `<meta property="og:image" content="${safeImg}" />`)
      .replace(/<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/, `<meta property="og:image:alt" content="${safeTitle}" />`)
      .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/, `<meta name="twitter:title" content="${safeTitle}" />`)
      .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/, `<meta name="twitter:description" content="${safeDesc}" />`)
      .replace(/<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/, `<meta name="twitter:image" content="${safeImg}" />`)
      .replace(/<meta\s+name="twitter:image:alt"\s+content="[^"]*"\s*\/?>/, `<meta name="twitter:image:alt" content="${safeTitle}" />`);

    if (safeKeywords) {
      out = out.replace(/<meta\s+name="keywords"\s+content="[^"]*"\s*\/?>/, `<meta name="keywords" content="${safeKeywords}" />`);
    }

    if (!isKnown) {
      out = out.replace(
        /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/,
        `<meta name="robots" content="noindex, follow" />`
      );
      out = out.replace(
        /<meta\s+name="googlebot"\s+content="[^"]*"\s*\/?>/,
        `<meta name="googlebot" content="noindex, follow" />`
      );
    }

    // Build route-specific Schema.org JSON-LD for non-JS crawlers & AI answer engines
    const extraGraph: Array<Record<string, unknown>> = [];
    const breadcrumbs: Array<{ '@type': string; position: number; name: string; item: string }> = [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
    ];
    if (normalized.startsWith('/tools/') && rich) {
      breadcrumbs.push({ '@type': 'ListItem', position: 2, name: 'All Tools', item: `${origin}/tools` });
      breadcrumbs.push({ '@type': 'ListItem', position: 3, name: rich.headline, item: fullUrl });
    } else if (normalized !== '/' && isKnown) {
      breadcrumbs.push({ '@type': 'ListItem', position: 2, name: meta.title.split('—')[0].split('|')[0].trim(), item: fullUrl });
    }
    extraGraph.push({ '@type': 'BreadcrumbList', itemListElement: breadcrumbs });

    if (normalized === '/tools') {
      extraGraph.push({
        '@type': 'CollectionPage',
        name: 'All 35 Free PDF & File Tools — Paperline',
        url: fullUrl,
        description: meta.description,
      });
      extraGraph.push({
        '@type': 'ItemList',
        name: 'All 35 Free PDF & File Tools on Paperline',
        numberOfItems: 35,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Edit PDF Studio', url: `${origin}/editor` },
          { '@type': 'ListItem', position: 2, name: 'AI Workflow Builder', url: `${origin}/workflows` },
          ...TOOL_SLUGS.map(([slug, name], idx) => ({
            '@type': 'ListItem',
            position: idx + 3,
            name,
            url: `${origin}/tools/${slug}`,
          })),
        ],
      });
    } else if (rich) {
      extraGraph.push({
        '@type': 'SoftwareApplication',
        name: rich.headline,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'All',
        isAccessibleForFree: true,
        url: fullUrl,
        description: rich.description,
        featureList: rich.highlights,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      });
      extraGraph.push({
        '@type': 'HowTo',
        name: `How to use ${rich.headline} online free`,
        description: rich.description,
        totalTime: 'PT1M',
        step: rich.howTo.map((st, idx) => ({
          '@type': 'HowToStep',
          position: idx + 1,
          name: st.name,
          text: st.text,
        })),
      });
      extraGraph.push({
        '@type': 'FAQPage',
        mainEntity: rich.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.q,
          acceptedAnswer: { '@type': 'Answer', text: faq.a },
        })),
      });
    }

    const headExtras = [
      `<link rel="canonical" href="${safeUrl}" />`,
      `<link rel="alternate" hreflang="en" href="${safeUrl}" />`,
      `<link rel="alternate" hreflang="x-default" href="${safeUrl}" />`,
      `<meta property="og:url" content="${safeUrl}" />`,
      `<meta property="og:image:secure_url" content="${safeImg}" />`,
      `<script id="paperline-route-ld" type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': extraGraph }).replace(/<\/script>/gi, '<\\/script>')}</script>`,
    ].join('\n    ');

    out = out.replace('</head>', `    ${headExtras}\n  </head>`);

    // Inject route-specific crawlable <noscript> HTML for tool pages
    if (rich) {
      const stepsHtml = rich.howTo.map((st) => `<li><strong>${escapeAttr(st.name)}:</strong> ${escapeAttr(st.text)}</li>`).join('');
      const faqsHtml = rich.faqs.map((f) => `<dt><strong>${escapeAttr(f.q)}</strong></dt><dd>${escapeAttr(f.a)}</dd>`).join('');
      const relHtml = rich.related
        .map((rid) => {
          const href = rid === 'edit-pdf' ? '/editor' : rid === 'ai-workflow' ? '/workflows' : `/tools/${rid}`;
          const label = TOOL_SEO_CONTENT[rid]?.headline || rid;
          return `<li><a href="${href}">${escapeAttr(label)}</a></li>`;
        })
        .join('');
      const noscriptHtml = `<noscript><main style="max-width:780px;margin:40px auto;padding:20px;font-family:sans-serif;line-height:1.6;"><nav><a href="/">Home</a> / <a href="/tools">All Tools</a> / ${escapeAttr(rich.headline)}</nav><h1>${escapeAttr(rich.headline)}</h1><p>${safeDesc}</p><h2>How it works</h2><ol>${stepsHtml}</ol><h2>Frequently Asked Questions</h2><dl>${faqsHtml}</dl><h2>Related Free Tools</h2><ul>${relHtml}</ul></main></noscript>`;
      out = out.replace(/<noscript>[\s\S]*?<\/noscript>/, noscriptHtml);
    }

    return out;
  };

  app.get('/robots.txt', (req, res) => {
    const origin = resolveOrigin(req);
    res
      .type('text/plain')
      .set('Cache-Control', 'public, max-age=86400')
      .send(
        [
          'User-agent: *',
          'Allow: /',
          'Disallow: /api/',
          '',
          'User-agent: Googlebot',
          'Allow: /',
          '',
          'User-agent: Bingbot',
          'Allow: /',
          '',
          'User-agent: OAI-SearchBot',
          'Allow: /',
          '',
          'User-agent: GPTBot',
          'Allow: /',
          '',
          'User-agent: PerplexityBot',
          'Allow: /',
          '',
          'User-agent: ClaudeBot',
          'Allow: /',
          '',
          `Sitemap: ${origin}/sitemap.xml`,
          '',
        ].join('\n')
      );
  });

  app.get('/sitemap.xml', (req, res) => {
    const origin = resolveOrigin(req);
    const today = new Date().toISOString().split('T')[0];
    const ogImg = `${origin}/src/assets/images/paperline_og_card_1798541453374.jpg`;
    const urls = Object.entries(SEO_META_MAP)
      .map(([routePath, info]) => {
        const imgTag =
          routePath === '/' || routePath === '/editor' || routePath === '/workflows' || routePath === '/tools'
            ? `\n    <image:image>\n      <image:loc>${ogImg}</image:loc>\n      <image:title>${escapeAttr(info.title)}</image:title>\n    </image:image>`
            : '';
        return `  <url>\n    <loc>${origin}${routePath}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${info.changefreq}</changefreq>\n    <priority>${info.priority}</priority>${imgTag}\n  </url>`;
      })
      .join('\n');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls}\n</urlset>\n`;
    res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(xml);
  });

  app.post('/api/ai/build-workflow', async (req, res) => {
    const parsed = BuildWorkflowRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please describe the workflow you want to build (3–1500 characters).' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'AI workflow generation requires GEMINI_API_KEY to be configured in Settings > Secrets.',
      });
      return;
    }

    const { prompt, context } = parsed.data;
    const contextLines = [
      context?.fileCount ? `Uploaded file count: ${context.fileCount}` : '',
      context?.totalPages ? `Total pages: ${context.totalPages}` : '',
      context?.fileNames?.length ? `File names: ${context.fileNames.join(', ')}` : '',
      context?.sampleText ? `Sample document text excerpt:\n${context.sampleText.slice(0, 1500)}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        store: false,
        system_instruction: `Convert the user's request into a fast ordered PDF pipeline using ONLY: merge, remove_blank_pages ({threshold}), trim_margins ({paddingPt,sensitivity}), collapse_gaps ({minGapPx,keepGapPx,sensitivity}), rotate ({degrees}), grayscale ({contrast}), compress ({quality,scale}), watermark ({text,opacity,fontSize,angle,color,tiled}), page_numbers ({position,format,startAt,fontSize}), header_footer ({headerLeft,headerRight,footerLeft,footerRight}), find_replace ({find,replace,caseSensitive}), flatten, strip_metadata, set_metadata ({title,author,subject,keywords}), extract_range ({range}), reverse_pages. Include only requested steps in logical order.`,
        input: `Goal: "${prompt}"\n${contextLines}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'Short workflow title (3–6 words).' },
              description: { type: 'string', description: 'Concise 1-sentence summary of what the pipeline accomplishes.' },
              outputFilename: { type: 'string', description: 'Clean suggested output PDF filename ending in .pdf.' },
              rationale: { type: 'string', description: 'Brief explanation of why these steps were selected in this order.' },
              steps: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    type: { type: 'string', enum: [...ALLOWED_STEP_TYPES] },
                    label: { type: 'string' },
                    reason: { type: 'string' },
                    config: {
                      type: 'object',
                      properties: {
                        threshold: { type: 'number' },
                        paddingPt: { type: 'number' },
                        sensitivity: { type: 'number' },
                        minGapPx: { type: 'number' },
                        keepGapPx: { type: 'number' },
                        degrees: { type: 'number' },
                        contrast: { type: 'number' },
                        quality: { type: 'number' },
                        scale: { type: 'number' },
                        text: { type: 'string' },
                        opacity: { type: 'number' },
                        fontSize: { type: 'number' },
                        angle: { type: 'number' },
                        color: { type: 'string' },
                        tiled: { type: 'boolean' },
                        position: { type: 'string' },
                        format: { type: 'string' },
                        startAt: { type: 'number' },
                        headerLeft: { type: 'string' },
                        headerRight: { type: 'string' },
                        footerLeft: { type: 'string' },
                        footerRight: { type: 'string' },
                        find: { type: 'string' },
                        replace: { type: 'string' },
                        caseSensitive: { type: 'boolean' },
                        title: { type: 'string' },
                        author: { type: 'string' },
                        subject: { type: 'string' },
                        keywords: { type: 'string' },
                        range: { type: 'string' },
                      },
                    },
                  },
                  required: ['type', 'label', 'reason'],
                },
              },
            },
            required: ['name', 'description', 'outputFilename', 'rationale', 'steps'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'AI returned an empty workflow response. Please retry.' });
        return;
      }

      const workflow = JSON.parse(raw);
      res.json({ workflow });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/analyze-pdf', async (req, res) => {
    const parsed = AnalyzePdfRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request payload for PDF analysis.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'AI document tools require GEMINI_API_KEY to be configured in Settings > Secrets.',
      });
      return;
    }

    const { action, text, fileName, question, targetLanguage, tone } = parsed.data;
    const truncated = text.slice(0, 10000);
    const cacheKey = `${action}|${fileName || ''}|${question || ''}|${targetLanguage || ''}|${tone || ''}|${truncated.slice(0, 200)}|${truncated.length}`;
    const hit = getCached(cacheKey);
    if (hit) {
      res.json({ result: hit, cached: true });
      return;
    }

    let prompt = '';
    if (action === 'summarize') {
      prompt = `Summarize concisely (Executive Overview, 3-5 bullet Key Takeaways, short Next Steps):\n${truncated}`;
    } else if (action === 'rename') {
      prompt = `Suggest 4 crisp .pdf filenames (snake_case, max 48 chars) with a short reason each. Current: ${fileName || 'document.pdf'}\n${truncated.slice(0, 3500)}`;
    } else if (action === 'extract_entities') {
      prompt = `Extract only present items under: People & Orgs, Dates & Deadlines, Amounts, Emails/URLs/IDs:\n${truncated}`;
    } else if (action === 'rewrite') {
      prompt = `Rewrite in a ${tone || 'clear executive'} tone keeping facts intact. Output only the rewritten text:\n${truncated.slice(0, 4000)}`;
    } else if (action === 'translate') {
      prompt = `Translate cleanly to ${targetLanguage || 'English'} preserving layout & numbers:\n${truncated.slice(0, 6000)}`;
    } else if (action === 'suggest_edits') {
      prompt = `Proofread quickly and list exact "Find" -> "Replace" corrections for typos, outdated dates, or wording:\n${truncated}`;
    } else {
      prompt = `Answer concisely from the text only. If absent, say so.\nQuestion: ${question || 'What is this document about?'}\n\n${truncated}`;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        store: false,
        system_instruction:
          'Be fast, crisp, factual, and direct. No filler intro or outro.',
        input: prompt,
      });

      const output = interaction.output_text?.trim();
      if (!output) {
        res.status(502).json({ error: 'AI returned an empty response. Please retry.' });
        return;
      }

      setCached(cacheKey, output);
      res.json({ result: output });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const OcrLayoutSchema = z.object({
    imageBase64: z.string().min(20).max(12_000_000),
    mimeType: z.enum(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp']),
  });

  app.post('/api/ai/ocr-layout', async (req, res) => {
    const parsed = OcrLayoutSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide a valid PNG, JPEG, WebP, GIF, or BMP image (under 9 MB).' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'AI layout OCR requires GEMINI_API_KEY to be configured in Settings > Secrets.',
      });
      return;
    }

    const { imageBase64, mimeType } = parsed.data;
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        store: false,
        system_instruction:
          'You are a precision document layout OCR engine. Extract EVERY visible piece of text from the image while faithfully preserving its exact spatial positions (xPct, yPct, wPct as 0-100 percentages of image dimensions), relative font sizes (fontSizeRatio = text cap height in % of image height; e.g., body ~1.5-2.0, subheading ~2.3-3.0, huge headline ~3.5-7.0), bold/italic style, text alignment, sans/serif/mono font style, and exact dark/colored hex tint. Also output exactPlainText using spaces and blank lines so every gap, column, indentation, and blank vertical space matches the original visually when viewed in a monospace font, plus clean markdown.',
        input: [
          {
            type: 'image',
            mime_type: mimeType,
            data: imageBase64,
          },
          {
            type: 'text',
            text: 'Extract every single word, number, symbol, heading, table cell, and footer with exact position, relative font size, gaps, and spacing.',
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              blocks: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    text: { type: 'string' },
                    xPct: { type: 'number', description: 'Left X edge as 0-100% of image width' },
                    yPct: { type: 'number', description: 'Top Y edge as 0-100% of image height' },
                    wPct: { type: 'number', description: 'Estimated block width as 0-100% of image width' },
                    fontSizeRatio: { type: 'number', description: 'Font size as % of image height (body ~1.6, heading ~3.0, giant title ~5.0)' },
                    bold: { type: 'boolean' },
                    italic: { type: 'boolean' },
                    align: { type: 'string', enum: ['left', 'center', 'right'] },
                    fontFamily: { type: 'string', enum: ['sans', 'serif', 'mono'] },
                    color: { type: 'string', description: 'Hex color like #0f172a or #4f46e5' },
                  },
                  required: ['text', 'xPct', 'yPct', 'wPct', 'fontSizeRatio', 'bold', 'italic', 'align', 'fontFamily'],
                },
              },
              exactPlainText: {
                type: 'string',
                description: 'Plain text preserving exact horizontal spacing, column alignment, indentation, and blank vertical lines using spaces and newlines.',
              },
              markdown: {
                type: 'string',
                description: 'Clean structured Markdown preserving headings, bold emphasis, lists, and tables.',
              },
            },
            required: ['blocks', 'exactPlainText', 'markdown'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'OCR returned an empty response. Please try again.' });
        return;
      }

      const result = JSON.parse(raw);
      res.json(result);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);
    app.use('*', async (req, res, next) => {
      const url = req.originalUrl.split('?')[0];
      if (url.startsWith('/api/') || url.includes('.')) {
        return next();
      }
      try {
        const raw = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, raw);
        const hydrated = injectRouteSeoHtml(transformed, url, resolveOrigin(req));
        res.status(200).set({ 'Content-Type': 'text/html' }).end(hydrated);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir, { index: false }));
      app.get('*', (req, res) => {
        const htmlPath = path.join(distDir, 'index.html');
        const raw = fs.readFileSync(htmlPath, 'utf-8');
        const hydrated = injectRouteSeoHtml(raw, req.path, resolveOrigin(req));
        res.status(200).set({ 'Content-Type': 'text/html' }).end(hydrated);
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Paperline server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Paperline server:', err);
  process.exit(1);
});
