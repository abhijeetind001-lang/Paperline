import { TOOLS_CATALOG } from './toolsCatalog';
import { TOOL_SEO_CONTENT } from './toolSeoContent';
import type { ToolId } from './types';

interface RouteSeoMeta {
  title: string;
  description: string;
  keywords?: string;
  canonicalPath?: string;
  breadcrumbName: string;
}

const BASE_TITLE = 'Paperline — Free PDF Editor, AI Workflows & File Tools';
const BASE_DESC =
  'Edit PDF text in place, remove empty space, redact sensitive data, merge, compress, and run AI document workflows free in your browser. Zero signup.';
const OG_IMAGE_PATH = '/src/assets/images/paperline_og_card_1798541453374.jpg';

const STATIC_ROUTE_SEO: Record<string, RouteSeoMeta> = {
  '/': {
    title: BASE_TITLE,
    description: BASE_DESC,
    keywords:
      'free pdf editor, edit pdf text, remove empty space pdf, ai pdf workflow builder, merge pdf, split pdf, compress pdf, redact pdf, sign pdf, no signup pdf tools',
    breadcrumbName: 'Home',
  },
  '/editor': {
    title: TOOL_SEO_CONTENT['edit-pdf'].title,
    description: TOOL_SEO_CONTENT['edit-pdf'].description,
    keywords: TOOL_SEO_CONTENT['edit-pdf'].keywords,
    breadcrumbName: 'Edit PDF Studio',
  },
  '/workflows': {
    title: TOOL_SEO_CONTENT['ai-workflow'].title,
    description: TOOL_SEO_CONTENT['ai-workflow'].description,
    keywords: TOOL_SEO_CONTENT['ai-workflow'].keywords,
    breadcrumbName: 'AI Workflow Builder',
  },
  '/tools': {
    title: 'All 35 Free PDF & File Tools | Paperline',
    description:
      'Browse all 35 free browser-first PDF and file utilities: merge, split, compress, convert, OCR text extraction, redact, batch rename, QR studio, ZIP archive, and AI tools.',
    keywords: 'all pdf tools free, tidy file utilities, pdf converter, batch rename files, online pdf suite',
    breadcrumbName: 'All Tools',
  },
  '/features': {
    title: 'Features — Edit Text, Space & AI | Paperline',
    description:
      'Explore Paperline capabilities including live background-matched PDF text editing, 4-mode empty space removal, WYSIWYG previews, redaction, and AI automation.',
    keywords: 'pdf editor features, remove empty space pdf, wysiwyg pdf export, smart redaction suggestions',
    breadcrumbName: 'Features',
  },
  '/pricing': {
    title: 'Pricing — Free Forever, Zero Signup | Paperline',
    description:
      'Paperline is 100% free with no account, no subscription paywalls, no daily file limits, and zero export watermarks.',
    keywords: 'free pdf editor forever, no signup pdf tools, no watermark pdf',
    breadcrumbName: 'Pricing',
  },
  '/faq': {
    title: 'FAQ & Help Center — PDF & AI Tools | Paperline',
    description:
      'Find clear answers about Paperline privacy, local browser processing, editing existing PDF text, removing blank space, smart suggestions, and AI tools.',
    keywords: 'paperline faq, pdf editor help, local pdf processing privacy',
    breadcrumbName: 'FAQ',
  },
  '/about': {
    title: 'About Paperline — Private PDF Workspace',
    description:
      'Learn how Paperline combines an in-place PDF editor, 35 file utilities, and fast optional AI into a clean, free, browser-first workspace.',
    breadcrumbName: 'About',
  },
  '/security': {
    title: 'Security & Local-First Privacy | Paperline',
    description:
      'Understand how Paperline processes PDFs locally inside browser memory, permanently rasterizes redactions, and keeps optional AI requests strictly on demand.',
    breadcrumbName: 'Security',
  },
  '/changelog': {
    title: 'Changelog & Product Updates | Paperline',
    description:
      'Read the latest updates, speed improvements, new smart suggestions, exact WYSIWYG export parity, mobile editor upgrades, and PDF utility enhancements.',
    breadcrumbName: 'Changelog',
  },
  '/privacy': {
    title: 'Privacy Policy — Local Processing | Paperline',
    description:
      'Paperline processes core PDF and file operations locally in your browser with no user accounts, no tracking ad networks, and transparent cookie choices.',
    breadcrumbName: 'Privacy Policy',
  },
  '/terms': {
    title: 'Terms of Service | Paperline',
    description:
      'Review Paperline terms of service covering free browser-based PDF editing, file utilities, user-owned document outputs, and acceptable use.',
    breadcrumbName: 'Terms of Service',
  },
  '/cookies': {
    title: 'Cookie Policy & Preferences | Paperline',
    description:
      'See how Paperline uses lightweight optional browser cookies strictly for theme preference, saved workflows, and recent tool shortcuts on your device.',
    breadcrumbName: 'Cookie Policy',
  },
};

function upsertMeta(selector: string, attrs: Record<string, string>) {
  let el = document.head.querySelector(selector) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    document.head.appendChild(el);
  }
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, v);
  }
}

function upsertLink(rel: string, href: string, extraAttrs?: Record<string, string>) {
  const selector = extraAttrs?.hreflang
    ? `link[rel="${rel}"][hreflang="${extraAttrs.hreflang}"]`
    : `link[rel="${rel}"]`;
  let el = document.head.querySelector(selector) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
  if (extraAttrs) {
    for (const [k, v] of Object.entries(extraAttrs)) {
      el.setAttribute(k, v);
    }
  }
}

export function resolveRouteSeo(route: string): RouteSeoMeta {
  const staticHit = STATIC_ROUTE_SEO[route];
  if (staticHit) return staticHit;

  if (route.startsWith('/tools/')) {
    const slug = route.replace('/tools/', '').trim() as ToolId;
    const rich = TOOL_SEO_CONTENT[slug];
    if (rich) {
      return {
        title: rich.title,
        description: rich.description,
        keywords: rich.keywords,
        breadcrumbName: rich.headline,
      };
    }
    const tool = TOOLS_CATALOG.find((t) => t.id === slug);
    if (tool) {
      const candidateTitle = `${tool.name} Free Online | Paperline`;
      const desc = `${tool.shortDesc} Runs privately inside your browser with zero signup and no watermarks.`.slice(0, 160);
      return {
        title: candidateTitle.length <= 60 ? candidateTitle : `${tool.name} | Paperline`,
        description: desc,
        keywords: `${tool.name.toLowerCase()}, ${slug.replace(/-/g, ' ')}, free online pdf tool, no signup`,
        breadcrumbName: tool.name,
      };
    }
  }

  return STATIC_ROUTE_SEO['/'];
}

export function applyRouteSeo(route: string) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const meta = resolveRouteSeo(route);
  const origin = window.location.origin;
  const fullUrl = route === '/' ? `${origin}/` : `${origin}${route}`;
  const ogImageAbs = `${origin}${OG_IMAGE_PATH}`;

  document.title = meta.title;

  upsertMeta('meta[name="description"]', { name: 'description', content: meta.description });
  if (meta.keywords) {
    upsertMeta('meta[name="keywords"]', { name: 'keywords', content: meta.keywords });
  }
  upsertMeta('meta[property="og:title"]', { property: 'og:title', content: meta.title });
  upsertMeta('meta[property="og:description"]', { property: 'og:description', content: meta.description });
  upsertMeta('meta[property="og:url"]', { property: 'og:url', content: fullUrl });
  upsertMeta('meta[property="og:image"]', { property: 'og:image', content: ogImageAbs });
  upsertMeta('meta[property="og:image:secure_url"]', { property: 'og:image:secure_url', content: ogImageAbs });
  upsertMeta('meta[property="og:image:alt"]', { property: 'og:image:alt', content: meta.title });
  upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: meta.title });
  upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description', content: meta.description });
  upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image', content: ogImageAbs });
  upsertMeta('meta[name="twitter:image:alt"]', { name: 'twitter:image:alt', content: meta.title });

  const isKnownRoute =
    Boolean(STATIC_ROUTE_SEO[route]) ||
    (route.startsWith('/tools/') && TOOLS_CATALOG.some((t) => t.id === route.replace('/tools/', '')));

  upsertMeta('meta[name="robots"]', {
    name: 'robots',
    content: isKnownRoute
      ? 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
      : 'noindex, follow',
  });

  upsertLink('canonical', fullUrl);
  upsertLink('alternate', fullUrl, { hreflang: 'en' });
  upsertLink('alternate', fullUrl, { hreflang: 'x-default' });

  // Dynamic route-level Schema.org JSON-LD (BreadcrumbList + SoftwareApplication + HowTo + FAQPage / CollectionPage)
  const ldId = 'paperline-route-ld';
  let script = document.getElementById(ldId) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = ldId;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }

  const breadcrumbItems: Array<{ '@type': string; position: number; name: string; item: string }> = [
    { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
  ];

  if (route.startsWith('/tools/')) {
    breadcrumbItems.push({ '@type': 'ListItem', position: 2, name: 'All Tools', item: `${origin}/tools` });
    breadcrumbItems.push({ '@type': 'ListItem', position: 3, name: meta.breadcrumbName, item: fullUrl });
  } else if (route !== '/') {
    breadcrumbItems.push({ '@type': 'ListItem', position: 2, name: meta.breadcrumbName, item: fullUrl });
  }

  const graph: Array<Record<string, unknown>> = [
    {
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbItems,
    },
  ];

  const activeRichId: ToolId | null =
    route === '/editor'
      ? 'edit-pdf'
      : route === '/workflows'
        ? 'ai-workflow'
        : route.startsWith('/tools/')
          ? (route.replace('/tools/', '') as ToolId)
          : null;
  const activeRich = activeRichId ? TOOL_SEO_CONTENT[activeRichId] : undefined;

  if (route === '/tools') {
    graph.push({
      '@type': 'CollectionPage',
      name: 'All 35 Free PDF & File Tools — Paperline',
      url: fullUrl,
      description: meta.description,
    });
    graph.push({
      '@type': 'ItemList',
      name: 'All 35 Free PDF & File Tools on Paperline',
      numberOfItems: TOOLS_CATALOG.length,
      itemListElement: TOOLS_CATALOG.map((tool, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: tool.name,
        description: tool.shortDesc,
        url:
          tool.id === 'edit-pdf'
            ? `${origin}/editor`
            : tool.id === 'ai-workflow'
              ? `${origin}/workflows`
              : `${origin}/tools/${tool.id}`,
      })),
    });
  } else if (activeRich) {
    graph.push({
      '@type': 'SoftwareApplication',
      name: activeRich.headline,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'All',
      isAccessibleForFree: true,
      url: fullUrl,
      description: activeRich.description,
      featureList: activeRich.highlights,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
    });
    graph.push({
      '@type': 'HowTo',
      name: `How to use ${activeRich.headline} online free`,
      description: activeRich.description,
      totalTime: 'PT1M',
      step: activeRich.howTo.map((st, idx) => ({
        '@type': 'HowToStep',
        position: idx + 1,
        name: st.name,
        text: st.text,
      })),
    });
    graph.push({
      '@type': 'FAQPage',
      mainEntity: activeRich.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.a,
        },
      })),
    });
  }

  script.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  });
}
