import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Lock,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { readCookieConsent, resetIpConsent } from '../lib/cookies';
import { AboutDocumentIllustration } from './ProductVisuals';

interface PageNavProps {
  onNavigate: (route: string) => void;
  onOpenCookieSettings: () => void;
}

interface LegalSection {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

function LegalDocumentLayout({
  eyebrow,
  title,
  subtitle,
  updatedAt,
  sections,
  extraAfterTitle,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  updatedAt: string;
  sections: LegalSection[];
  extraAfterTitle?: React.ReactNode;
}) {
  return (
    <article className="max-w-[1280px] mx-auto px-5 md:px-8 py-14 md:py-20">
      <header className="max-w-3xl pb-12 border-b border-[#e2e8f0] dark:border-indigo-400/20 space-y-4">
        <div className="text-xs font-mono text-[#4f46e5] dark:text-[#818cf8]">{eyebrow}</div>
        <h1 className="font-display text-4xl md:text-6xl font-semibold tracking-tight leading-[1.04] text-balance">
          {title}
        </h1>
        <p className="text-base md:text-lg text-[#566175] dark:text-[#94A3B8] leading-relaxed">
          {subtitle}
        </p>
        <div className="flex items-center gap-3 text-xs font-mono text-[#566175] dark:text-[#94A3B8] pt-2">
          <span>Effective Date: {updatedAt}</span>
          <span aria-hidden="true">·</span>
          <span>Last Reviewed: December 29, 2026</span>
          <span aria-hidden="true">·</span>
          <span>Zero-Signup Edition</span>
        </div>
      </header>

      {extraAfterTitle && <div className="pt-10">{extraAfterTitle}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 pt-12 items-start">
        <aside className="hidden lg:block lg:col-span-3 sticky top-24 space-y-2 max-h-[calc(100vh-8rem)] overflow-y-auto pr-4">
          <div className="text-xs font-semibold text-[#0f172a] dark:text-white mb-3">On This Page</div>
          {sections.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              onClick={(e) => {
                e.preventDefault();
                document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="block py-1.5 text-xs text-[#566175] dark:text-[#94A3B8] hover:text-[#4f46e5] dark:hover:text-[#818cf8] transition-colors leading-snug"
            >
              {s.title}
            </a>
          ))}
        </aside>

        <div className="lg:col-span-9 space-y-14 max-w-[74ch]">
          {sections.map((s) => (
            <section key={s.id} id={s.id} className="scroll-mt-24 space-y-4 pb-10 border-b border-black/8 dark:border-white/8 last:border-b-0">
              <h2 className="font-display text-2xl font-semibold tracking-tight">{s.title}</h2>
              {s.paragraphs.map((p, idx) => (
                <p key={idx} className="text-[15px] text-[#334155] dark:text-[#CBD5E1] leading-[1.78]">
                  {p}
                </p>
              ))}
              {s.bullets && (
                <ul className="space-y-2.5 pl-5 list-disc marker:text-[#4f46e5] dark:marker:text-[#818cf8] text-[15px] text-[#334155] dark:text-[#CBD5E1] leading-[1.7]">
                  {s.bullets.map((b, idx) => (
                    <li key={idx}>{b}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </div>
    </article>
  );
}

export function PrivacyPolicyPage() {
  const sections: LegalSection[] = [
    {
      id: 'privacy-overview',
      title: '1. Overview & Local-First Commitment',
      paragraphs: [
        'Paperline (“we”, “us”, or “our”) is architected from the ground up as a privacy-first, zero-signup document editing, conversion, and workflow automation platform. Unlike conventional online PDF processors that silently transmit your contracts, invoices, tax returns, passports, medical forms, or academic manuscripts to remote storage buckets, Paperline performs core document parsing, rendering, text editing, whitespace removal, cropping, compression, merging, splitting, signing, redaction, hashing, renaming, and archive creation directly inside the JavaScript memory sandbox of your own web browser.',
        'This Privacy Policy describes in complete detail what information is processed locally on your device, what strictly limited data may transit our application server when you explicitly invoke optional AI-powered features, how lightweight browser cookies and localStorage keys function, how international privacy laws including the GDPR, UK GDPR, CCPA/CPRA, and India’s Digital Personal Data Protection Act apply to your usage, and how you maintain absolute control over your own records at all times.',
      ],
    },
    {
      id: 'no-account',
      title: '2. Zero Account & No Personal Profile Policy',
      paragraphs: [
        'Paperline does not require account registration, email verification, phone numbers, social sign-in, passwords, payment card details, or billing addresses. We do not maintain a centralized customer identity database, nor do we build behavioral profiles linking your document tasks across browsing sessions or devices.',
        'Because no user accounts exist, we never collect your legal name, home address, government identifier, employer, date of birth, or personal contact directory during ordinary operation of the application.',
      ],
    },
    {
      id: 'local-files',
      title: '3. Local Document & File Processing',
      paragraphs: [
        'Every PDF, PNG, JPEG, WebP, CSV, JSON, Markdown, text file, or ZIP archive you select or drag into Paperline is read directly via standard Web FileReader / ArrayBuffer APIs and processed client-side using in-browser libraries (pdf-lib, pdfjs-dist, JSZip, Canvas 2D, and Web Crypto SHA-256).',
        'For all non-AI tools—including Edit PDF, Edit Existing Text, Remove Empty Space, Delete Blank Pages, Merge, Split, Extract, Reorder, Rotate, Compress, Grayscale, Watermark, Page Numbers, Headers & Footers, Sign PDF, Redact PDF, Metadata Editor, Flatten, Compare PDFs, Repair, Images to PDF, PDF to Images, PDF to Text, PDF to HTML, Invoice Generator, Batch Renamer, Image Optimizer, QR Generator, ZIP Studio, and Duplicate Inspector—the contents of your files never leave your computer, tablet, or smartphone.',
      ],
      bullets: [
        'Files are held solely in ephemeral RAM inside your active browser tab.',
        'Closing or refreshing the browser tab immediately dereferences and purges active document byte buffers.',
        'We cannot view, inspect, recover, subpoena, or share documents processed locally because we never receive a copy of them.',
        'Downloaded output files are synthesized client-side using Blob object URLs that are revoked automatically seconds after download.',
      ],
    },
    {
      id: 'optional-ai',
      title: '4. Optional AI-Powered Features & Server Transit',
      paragraphs: [
        'Paperline provides optional AI capabilities: (a) the AI Automated Workflow Builder, which converts your natural-language prompt into an executable pipeline of local PDF steps; and (b) AI Document Assist tools (Summarize, Proofread & Find/Replace Suggestions, Smart Rename, Translate, Entity Extraction, and Document Q&A). These optional actions are ONLY invoked when you explicitly click an AI action button.',
        'When you intentionally press a button such as “Generate Workflow” or “Run AI Analysis”, only the specific prompt text, optional filenames, or extracted plain-text excerpt you choose to analyze is sent via an encrypted HTTPS POST request to our application backend proxy route (/api/ai/*), which forwards the request securely with server-side credentials to the Gemini Interactions API configured with stateless processing (store: false).',
      ],
      bullets: [
        'Raw binary PDF files, signatures, stamps, and images are never uploaded when running standard AI workflow prompt generation.',
        'Stateless mode (store: false) instructs the AI API not to retain your prompt or extracted text excerpt on server-side interaction storage after returning the response.',
        'Our backend does not write your document excerpts, prompts, or AI outputs to any permanent database, analytics warehouse, or marketing CRM.',
        'If you handle highly classified, privileged, or legally restricted materials, simply avoid clicking optional AI buttons and rely on our 100% offline local tool suite instead.',
      ],
    },
    {
      id: 'cookies-storage',
      title: '5. Cookies & Browser Local Storage',
      paragraphs: [
        'We do not deploy third-party advertising pixels, cross-site tracking cookies, social retargeting beacons, or session-replay video recorders. Paperline uses a minimal set of first-party browser cookies and localStorage entries strictly for functional convenience that stays on your device.',
      ],
      bullets: [
        'paperline_cookie_consent (cookie): Stores your explicit cookie consent choice and timestamp for up to 365 days.',
        'paperline_theme (cookie & localStorage): Remembers whether you prefer Light Mode or Dark Mode (only stored if Preference cookies are permitted).',
        'paperline_saved_workflows (localStorage): Saves custom workflow blueprints you deliberately press “Save Blueprint” to store for future reuse.',
        'paperline_saved_signatures (localStorage): Stores drawn/typed/uploaded signature PNGs solely when you keep “Remember this signature locally” checked inside the Signature pad.',
        'paperline_recent_tools (localStorage): Remembers up to 8 recently opened tools for faster workspace navigation (disabled automatically if you reject Workspace History cookies).',
      ],
    },
    {
      id: 'analytics-logs',
      title: '6. Server Logs, IP Addresses & Diagnostics',
      paragraphs: [
        'Like virtually all web applications hosted on modern cloud infrastructure, standard HTTP transport servers may transiently process technical connection metadata—such as request timestamps, HTTP method, response status code, TLS version, and truncated network IP address—solely to route traffic, prevent denial-of-service abuse, ensure uptime, and troubleshoot fatal server errors. These operational transport logs never include local PDF file contents and are automatically rotated and deleted on short operational schedules.',
      ],
    },
    {
      id: 'redaction-privacy',
      title: '7. Sensitive Data & Permanent Redaction Notice',
      paragraphs: [
        'When using Paperline’s Redact tool inside the PDF Editor Studio, please keep the “Permanently rasterize redacted pages so text cannot be copied” option enabled (enabled by default). Standard black overlay rectangles placed on top of vector PDF text can occasionally be lifted by specialized PDF inspectors, whereas rasterization converts the page into a flat pixel image where blacked-out underlying characters no longer exist in the file structure. Before distributing any redacted document externally, always verify the exported file yourself using search and text selection.',
      ],
    },
    {
      id: 'metadata-hygiene',
      title: '8. Embedded Document Metadata',
      paragraphs: [
        'Many PDF files produced by desktop word processors, scanners, or design suites quietly embed hidden properties such as author names, software versions, creation dates, GPS coordinates, or internal file paths. Paperline includes both a standalone Metadata Editor and an automated “Strip Metadata” workflow step so you can audit and wipe hidden tags prior to publishing or emailing documents.',
      ],
    },
    {
      id: 'third-parties',
      title: '9. Third-Party Services & Subprocessors',
      paragraphs: [
        'We keep external runtime dependencies intentionally tiny:',
      ],
      bullets: [
        'Google Fonts: Loads display, body, and monospace webfont stylesheets (Bricolage Grotesque, Plus Jakarta Sans, JetBrains Mono) directly over HTTPS.',
        'Gemini API (only when optional AI buttons are clicked): Processes user-submitted prompts or selected text excerpts statelessly to return workflow plans or document analysis.',
        'Hosting Infrastructure: Delivers static application assets and executes the stateless Express API proxy over encrypted HTTPS.',
      ],
    },
    {
      id: 'gdpr-rights',
      title: '10. Your Rights Under GDPR & UK GDPR',
      paragraphs: [
        'If you reside in the European Economic Area (EEA), Switzerland, or the United Kingdom, you possess rights regarding personal data including the right of access, rectification, erasure, restriction of processing, data portability, and objection. Because Paperline stores no personal account records or uploaded document archives on remote servers, you already exercise immediate self-service control over all client-side data: open the Cookie Policy page to inspect or wipe every cookie and localStorage entry in a single click.',
        'For any questions related to server-side transient processing or AI request transit, you may contact us using the legal inquiry details listed below.',
      ],
    },
    {
      id: 'ccpa-rights',
      title: '11. California Privacy Rights (CCPA / CPRA)',
      paragraphs: [
        'We do not “sell” or “share” personal information as defined under the California Consumer Privacy Act (CCPA) and California Privacy Rights Act (CPRA). We do not use sensitive personal information to infer characteristics, nor do we monetize browsing histories or document subjects through advertising networks. California residents enjoy equal, non-discriminatory access to all 35 tools and workflows free of charge regardless of cookie preferences.',
      ],
    },
    {
      id: 'dpdp-global',
      title: '12. India DPDP Act & Global Privacy Alignment',
      paragraphs: [
        'Paperline aligns with core data minimization principles recognized worldwide, including India’s Digital Personal Data Protection (DPDP) Act: collect only what is strictly necessary to fulfill an explicit user action, avoid unnecessary retention, obtain clear consent before optional cookies, and give users straightforward mechanisms to withdraw consent at any moment.',
      ],
    },
    {
      id: 'children',
      title: '13. Children’s Privacy',
      paragraphs: [
        'Paperline is a general-purpose productivity and document drafting studio designed for students, professionals, designers, engineers, and businesses. We do not knowingly solicit or collect personal information from children under the age of 13 (or the minimum applicable age in your jurisdiction). Because we operate without user accounts, minors are never asked to provide registration profiles or personal identifiers to utilize client-side tools.',
      ],
    },
    {
      id: 'policy-changes',
      title: '14. Policy Updates & Contact',
      paragraphs: [
        'We may revise this Privacy Policy periodically as we introduce new document utilities, security hardening upgrades, or AI workflow capabilities. Material updates will be reflected by updating the Effective Date and Last Reviewed stamp at the top of this page. Continued use of Paperline after an update indicates acknowledgment of the revised terms.',
        'Privacy inquiries and responsible security notices may be directed to privacy@paperline.local.',
      ],
    },
  ];

  return (
    <LegalDocumentLayout
      eyebrow="Legal & Governance"
      title="Privacy Policy"
      subtitle="A transparent, exhaustive explanation of how Paperline processes your PDFs locally inside your browser, handles minimal functional cookies, and protects optional AI interactions."
      updatedAt="December 29, 2026"
      sections={sections}
    />
  );
}

export function TermsOfServicePage() {
  const sections: LegalSection[] = [
    {
      id: 'terms-acceptance',
      title: '1. Acceptance of These Terms',
      paragraphs: [
        'By accessing, browsing, or utilizing any tool, editor, workflow builder, or utility hosted on Paperline (“the Service”), you agree to be legally bound by these Terms of Service, together with our Privacy Policy and Cookie Policy. If you do not agree with any provision of these Terms, please discontinue using the Service immediately.',
        'Paperline is provided as a free, zero-signup web workspace designed for everyday document editing, conversion, cleanup, organization, and optional AI-assisted automation. These Terms apply equally to casual visitors, individual professionals, students, educators, freelancers, and enterprise teams.',
      ],
    },
    {
      id: 'license-grant',
      title: '2. License to Use Paperline',
      paragraphs: [
        'Subject to your compliance with these Terms, we grant you a limited, non-exclusive, revocable, royalty-free, worldwide license to access and use Paperline for personal, academic, internal business, and commercial document workflows directly through a standard supported web browser.',
        'You may export, print, publish, email, archive, and commercially distribute the PDF documents, images, text files, HTML exports, invoices, QR codes, and ZIP archives you generate or modify using Paperline without owing us royalties, attribution, or watermark-removal fees.',
      ],
    },
    {
      id: 'ownership',
      title: '3. Ownership of Your Documents & Outputs',
      paragraphs: [
        'You retain 100% ownership, copyright, and intellectual property rights in all source files, images, text passages, signatures, logos, spreadsheets, and content you open inside Paperline, as well as all modified documents and archives you export.',
        'Paperline claims zero ownership, license, resale right, or training right over your documents. Because core processing happens inside your local browser, we never acquire a copy of your work product.',
      ],
    },
    {
      id: 'backup-responsibility',
      title: '4. User Responsibility & Maintaining Backups',
      paragraphs: [
        'Document modification tools—including Edit Existing Text, Find & Replace All, Remove Empty Space, Collapse Vertical Gaps, Delete Blank Pages, Redact PDF, Metadata Stripping, and automated multi-step pipelines—can substantially alter page dimensions, visual layouts, embedded fonts, or underlying document content.',
        'You are solely responsible for preserving unmodified original copies of your important files before running batch modifications, and for carefully inspecting every exported PDF before signing, filing with courts or government agencies, submitting tax documents, printing in bulk, or sharing externally.',
      ],
    },
    {
      id: 'legal-signatures',
      title: '5. Electronic Signatures & Legal Validity',
      paragraphs: [
        'Paperline’s Sign PDF feature allows you to draw, type, or upload a visual representation of your signature and place it onto a document page. Please note that a visual signature image is distinct from a PKI cryptographic digital certificate issued by a regulated Certificate Authority (CA).',
        'Whether an electronically placed visual signature constitutes a legally binding execution depends on applicable jurisdiction-specific laws (such as the US ESIGN Act, UETA, EU eIDAS Regulation, or India’s Information Technology Act), the intent of the signing parties, and the nature of the transaction. Consult qualified legal counsel for regulated deeds, wills, notarizations, or high-value statutory filings.',
      ],
    },
    {
      id: 'acceptable-use',
      title: '6. Acceptable Use & Prohibited Activities',
      paragraphs: [
        'You agree not to use Paperline for any unlawful, fraudulent, harmful, or abusive purpose. Specifically, you must not:',
      ],
      bullets: [
        'Alter official government IDs, academic transcripts, bank statements, medical records, court orders, or financial instruments for forgery, fraud, or deception.',
        'Process, generate, or transmit illegal content, malware payloads, ransomware artifacts, or phishing lures.',
        'Attempt to probe, reverse-engineer, overload, scrape at abusive rates, or disrupt our optional AI proxy endpoints or hosting infrastructure.',
        'Bypass API rate limits, spoof request origins, or inject malicious script payloads designed to exploit browser parsers or third-party systems.',
        'Infringe third-party copyrights, trademarks, trade secrets, privacy rights, or confidentiality obligations when editing documents.',
      ],
    },
    {
      id: 'ai-disclaimer',
      title: '7. AI Workflow Builder & AI Assist Disclaimers',
      paragraphs: [
        'Our AI-powered Automated Workflow Builder and AI Document Assist features utilize probabilistic large language models to interpret natural-language instructions, suggest pipeline configurations, summarize documents, propose proofreading edits, extract entities, translate text, and suggest filenames.',
        'AI-generated outputs may occasionally contain omissions, misinterpretations, imperfect formatting, or inaccurate phrasing. AI outputs do NOT constitute legal, financial, accounting, medical, tax, or compliance advice. You must independently review generated workflow steps before executing them on critical records and verify all AI-assisted text prior to publication or formal submission.',
      ],
    },
    {
      id: 'edit-text-notice',
      title: '8. Technical Notice on Edit Text & Remove Empty Space',
      paragraphs: [
        'In-place PDF text editing works by extracting PDF text coordinates, sampling the surrounding paper background color, masking the original character bounding box, and drawing selectable replacement text using standard embedded fonts (Helvetica, Times Roman, or Courier families). Complex non-Latin scripts, custom ligatures, tightly kerned graphic displays, rotated multi-column layouts, or heavily scanned raster PDFs without embedded text layers may display slight visual differences compared to original typesetting.',
        'The Collapse Vertical Gaps tool physically slices and stitches rendered page strips to eliminate selected blank bands. Users requiring selectable vector text in every line should use Auto-Trim Margins (which preserves pure vector CropBox coordinates) rather than vertical band stitching.',
      ],
    },
    {
      id: 'service-availability',
      title: '9. Service Availability & Feature Modifications',
      paragraphs: [
        'We strive to keep Paperline fast, reliable, and continuously accessible. However, we reserve the right to modify, upgrade, temporarily pause, limit, or discontinue any individual tool, AI feature, starter blueprint, or visual interface element at any time without prior notice.',
        'Optional AI endpoints may experience periodic rate limits, upstream latency, or maintenance downtime independent of our local offline browser utilities.',
      ],
    },
    {
      id: 'warranty-disclaimer',
      title: '10. Disclaimer of Warranties',
      paragraphs: [
        'TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, PAPERLINE IS PROVIDED ON AN “AS IS” AND “AS AVAILABLE” BASIS WITHOUT WARRANTIES OF ANY KIND, WHETHER EXPRESS, IMPLIED, OR STATUTORY, INCLUDING BUT NOT LIMITED TO IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, ACCURACY, RELIABILITY, NON-INFRINGEMENT, OR UNINTERRUPTED ERROR-FREE OPERATION.',
      ],
    },
    {
      id: 'liability-limit',
      title: '11. Limitation of Liability',
      paragraphs: [
        'TO THE FULLEST EXTENT PERMITTED BY LAW, IN NO EVENT SHALL PAPERLINE, ITS CREATORS, CONTRIBUTORS, OR HOSTING PROVIDERS BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, EXEMPLARY, OR PUNITIVE DAMAGES—INCLUDING LOST PROFITS, LOST REVENUE, CORRUPTED DOCUMENTS, MISSED FILING DEADLINES, UNINTENDED DATA DISCLOSURE, OR BUSINESS INTERRUPTION—ARISING OUT OF OR RELATING TO YOUR USE OF OR INABILITY TO USE THE SERVICE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGES.',
      ],
    },
    {
      id: 'indemnification',
      title: '12. Indemnification',
      paragraphs: [
        'You agree to defend, indemnify, and hold harmless Paperline and its operators from and against any claims, liabilities, damages, judgments, losses, costs, or reasonable legal expenses arising out of your violation of these Terms, unlawful modification of documents, infringement of third-party intellectual property rights, or misuse of optional AI endpoints.',
      ],
    },
    {
      id: 'governing-law',
      title: '13. Severability, Waiver & Entire Agreement',
      paragraphs: [
        'If any provision of these Terms is deemed invalid, unlawful, or unenforceable by a court of competent jurisdiction, the remaining provisions shall continue in full force and effect. Failure to enforce any right or provision shall not constitute a waiver of that right. These Terms, along with our Privacy Policy and Cookie Policy, constitute the entire agreement between you and Paperline concerning the Service.',
      ],
    },
    {
      id: 'terms-contact',
      title: '14. Contact & Legal Notices',
      paragraphs: [
        'Questions regarding these Terms of Service, acceptable use inquiries, or licensing requests may be addressed to legal@paperline.local. We may update these Terms periodically by posting a revised edition with an updated Effective Date on this page.',
      ],
    },
  ];

  return (
    <LegalDocumentLayout
      eyebrow="Legal & Governance"
      title="Terms of Service"
      subtitle="Clear terms governing free zero-signup access, document ownership, acceptable use, visual signatures, redaction verification, and optional AI features."
      updatedAt="December 29, 2026"
      sections={sections}
    />
  );
}

export function CookiePolicyPage({ onOpenCookieSettings }: { onOpenCookieSettings: () => void }) {
  const [cleared, setCleared] = useState(false);

  const liveCookies = useMemo(() => {
    if (typeof document === 'undefined') return [];
    const list = document.cookie
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((pair) => {
        const idx = pair.indexOf('=');
        return {
          name: idx > -1 ? pair.slice(0, idx) : pair,
          value: idx > -1 ? decodeURIComponent(pair.slice(idx + 1)).slice(0, 64) : '',
        };
      });
    return list;
  }, [cleared]);

  const consent = readCookieConsent();

  const sections: LegalSection[] = [
    {
      id: 'cookie-what',
      title: '1. What Are Cookies & Local Storage?',
      paragraphs: [
        'Cookies are small plain-text key-value records saved directly by your web browser on your own computer or phone when you visit a website. Local Storage (window.localStorage) is a modern browser storage area that lets web apps save structured preferences—such as custom AI workflow blueprints or saved handwritten signatures—locally without transmitting them back to any server on every page request.',
      ],
    },
    {
      id: 'cookie-categories',
      title: '2. Categories of Cookies We Use',
      paragraphs: [
        'Paperline strictly forbids advertising cookies, cross-site profiling trackers, behavioral analytics scripts, and third-party data broker tags. We organize our minimal storage strictly into three transparent categories:',
      ],
      bullets: [
        'Essential (Always Active): Stores your cookie consent preferences (and remembers an anonymized one-way hash of your network IP—never the raw IP address) so we never repeatedly prompt you from a network that already responded.',
        'Theme & Editor Preferences (Optional): Remembers your Light/Dark mode choice and display ergonomics across sessions.',
        'Workspace History (Optional): Saves your recently opened tools, custom AI workflow JSON blueprints, and locally remembered signatures (only when checked).',
      ],
    },
    {
      id: 'cookie-control',
      title: '3. How to Manage, Revoke, or Clear Cookies',
      paragraphs: [
        'You may modify your consent choices or wipe every Paperline cookie, localStorage entry, and saved network consent hash instantaneously at any time using the buttons above, or through your web browser’s built-in Site Settings / Privacy panel (Chrome, Safari, Firefox, Edge, Brave). Disabling optional cookies never blocks access to any of Paperline’s 35 PDF and file utilities.',
      ],
    },
  ];

  const auditPanel = (
    <div className="rounded-2xl border border-[#e2e8f0] dark:border-indigo-400/20 bg-white dark:bg-[#0f172a] p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold">Live Browser Storage Audit</h2>
          <p className="text-xs text-[#566175] dark:text-[#94A3B8] mt-0.5">
            Real-time inspection of active Paperline cookies stored right now on this browser.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onOpenCookieSettings}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#0f172a] text-white dark:bg-white dark:text-[#0f172a]"
          >
            Manage Preferences
          </button>
          <button
            onClick={() => {
              void resetIpConsent();
              setCleared(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold border border-red-500/30 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All Data
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-2 border-t border-[#e2e8f0] dark:border-indigo-400/20">
        <div>
          <div className="text-[#566175] dark:text-[#94A3B8]">Consent Status</div>
          <div className="font-mono font-semibold mt-0.5">{consent ? 'Recorded' : 'Not yet saved'}</div>
        </div>
        <div>
          <div className="text-[#566175] dark:text-[#94A3B8]">Theme Cookies</div>
          <div className="font-mono font-semibold mt-0.5">{consent ? (consent.preferences ? 'Allowed' : 'Blocked') : 'Default'}</div>
        </div>
        <div>
          <div className="text-[#566175] dark:text-[#94A3B8]">Workspace History</div>
          <div className="font-mono font-semibold mt-0.5">{consent ? (consent.workspaceHistory ? 'Allowed' : 'Blocked') : 'Default'}</div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-[#e2e8f0] dark:border-indigo-400/20">
        <table className="w-full text-xs">
          <thead className="bg-[#EEF2FF] dark:bg-[#171a42] text-left">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Cookie Name</th>
              <th className="px-4 py-2.5 font-semibold">Current Stored Value</th>
              <th className="px-4 py-2.5 font-semibold">Purpose</th>
            </tr>
          </thead>
          <tbody>
            {liveCookies.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-4 py-4 text-[#566175] dark:text-[#94A3B8]">
                  No cookies currently stored on this browser session.
                </td>
              </tr>
            ) : (
              liveCookies.map((c) => (
                <tr key={c.name} className="border-t border-black/5 dark:border-white/5">
                  <td className="px-4 py-2.5 font-mono font-semibold text-[#4f46e5] dark:text-[#818cf8]">{c.name}</td>
                  <td className="px-4 py-2.5 font-mono truncate max-w-[260px]">{c.value}</td>
                  <td className="px-4 py-2.5 text-[#566175] dark:text-[#94A3B8]">
                    {c.name.includes('consent')
                      ? 'Essential cookie preference record'
                      : c.name.includes('theme')
                        ? 'Saved Light/Dark appearance'
                        : 'First-party workspace preference'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <LegalDocumentLayout
      eyebrow="Legal & Governance"
      title="Cookie Policy & Live Storage Audit"
      subtitle="Zero ad trackers, zero third-party retargeting pixels, and complete transparency over every cookie saved locally inside your browser."
      updatedAt="December 29, 2026"
      sections={sections}
      extraAfterTitle={auditPanel}
    />
  );
}

export function SecurityPage() {
  const sections: LegalSection[] = [
    {
      id: 'sec-model',
      title: '1. Zero-Upload Client-Side Threat Model',
      paragraphs: [
        'Traditional cloud document editors create a massive high-value honey pot: millions of contracts, financial records, resumes, and identity scans sit on centralized remote servers waiting for credential theft, misconfigured storage buckets, or unauthorized third-party sharing.',
        'Paperline collapses that entire attack surface to zero by moving the PDF compiler, pixel scanner, ZIP archiver, image compressor, and SHA-256 checksum engine directly into your browser tab.',
      ],
    },
    {
      id: 'sec-redaction',
      title: '2. Safe Permanent Redaction Architecture',
      paragraphs: [
        'Drawing a black box over PDF text does NOT erase the underlying characters—anyone can highlight underneath or inspect the raw stream to recover confidential numbers. Paperline mitigates this by enabling “Permanently rasterize redacted pages” by default. On export, redacted sheets are painted onto an isolated high-resolution offscreen canvas, permanently obliterated with solid black pixels, and re-encoded into clean image pages with zero recoverable underlying text stream.',
      ],
    },
    {
      id: 'sec-ai',
      title: '3. Stateless Server-Side AI Proxy',
      paragraphs: [
        'All optional AI requests pass through our Express server proxy (/api/ai/build-workflow and /api/ai/analyze-pdf) where input payloads are strictly validated with Zod schemas, rate-bounded, and forwarded to Gemini with store: false so end-user excerpts are not retained in server interaction history. API credentials never touch the browser bundle.',
      ],
    },
    {
      id: 'sec-crypto',
      title: '4. Client-Side Integrity Verification (SHA-256)',
      paragraphs: [
        'Our File & Duplicate Inspector computes authentic cryptographic SHA-256 digests using the browser’s native hardware-accelerated SubtleCrypto Web API, guaranteeing accurate binary deduplication and tamper-checking with zero server calls.',
      ],
    },
    {
      id: 'sec-disclosure',
      title: '5. Responsible Disclosure',
      paragraphs: [
        'If you discover a security bug, parsing edge case, or potential vulnerability anywhere in Paperline, please report it responsibly to security@paperline.local with clear reproduction steps. We prioritize rapid triage and patching for all verified findings.',
      ],
    },
  ];

  return (
    <LegalDocumentLayout
      eyebrow="Architecture & Trust"
      title="Security & Privacy Engineering"
      subtitle="How Paperline protects confidential documents through local sandboxing, default rasterized redaction, native Web Crypto hashing, and stateless AI routing."
      updatedAt="December 29, 2026"
      sections={sections}
    />
  );
}

export function AboutPage({ onNavigate }: Pick<PageNavProps, 'onNavigate'>) {
  return (
    <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-14 md:py-20 space-y-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-6">
          <div className="text-xs font-mono text-[#4f46e5] dark:text-[#818cf8]">Our Story & Manifesto</div>
          <h1 className="font-display text-4xl md:text-6xl font-semibold tracking-tight leading-[1.04] text-balance">
            Document software should never hold your files hostage.
          </h1>
          <p className="text-base text-[#566175] dark:text-[#94A3B8] leading-relaxed">
            Every simple PDF task used to demand creating an account, watching a countdown timer, accepting blurred watermarks, or uploading private paperwork to someone else’s cloud. Paperline was built to unite deep PDF editing, everyday TidyFile utilities, and AI-powered workflow automation inside one extraordinarily fast, free, zero-signup studio.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button onClick={() => onNavigate('/editor')} className="px-6 py-3 rounded-lg cop-btn-primary text-sm font-semibold ">
              Launch PDF Editor
            </button>
            <button onClick={() => onNavigate('/workflows')} className="px-6 py-3 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 text-sm font-semibold hover:bg-white dark:hover:bg-[#0f172a]">
              Explore AI Workflows
            </button>
          </div>
        </div>
        <div className="lg:col-span-6 aspect-[16/10] rounded-2xl overflow-hidden">
          <AboutDocumentIllustration />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-10 pt-14 border-t border-[#e2e8f0] dark:border-indigo-400/20">
        {[
          {
            num: '01',
            title: 'Zero Signup Friction',
            body: 'Open the site, drop your PDF or folder, finish your work, and download cleanly. No trial paywalls, no daily export caps, and no mandatory email gates.',
          },
          {
            num: '02',
            title: 'Swiss Drafting Precision',
            body: 'Built to feel like a dedicated desktop studio—with keyboard undo/redo, live zoom, alignment grids, real background color sampling, and razor-sharp vector typography.',
          },
          {
            num: '03',
            title: 'Local Processing by Default',
            body: 'Your machine already has a fast CPU and gigabytes of RAM. Doing the math inside your browser means instant exports and real structural privacy.',
          },
        ].map((item) => (
          <div key={item.num} className="space-y-3">
            <div className="font-mono text-xs text-[#4f46e5] dark:text-[#818cf8]">{item.num}</div>
            <h2 className="font-display text-2xl font-semibold">{item.title}</h2>
            <p className="text-sm text-[#566175] dark:text-[#94A3B8] leading-relaxed">{item.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function FeaturesPage({ onNavigate }: Pick<PageNavProps, 'onNavigate'>) {
  const pillars = [
    {
      num: '01',
      title: 'True In-Place Edit Text',
      desc: 'Click directly on headings, dates, invoice lines, or paragraphs in existing PDFs. Paperline automatically extracts text coordinates, samples the surrounding paper background color, masks the original string cleanly, and embeds real selectable replacement text matched to the document’s font family, weight, size, and color. Includes global Find & Replace All across every page.',
      action: 'Open Editor',
      route: '/editor',
    },
    {
      num: '02',
      title: '4-Mode Remove Empty Space Engine',
      desc: 'Eliminate wasted paper and awkward vertical whitespace with precision pixel-luminance analysis: (1) Auto-Trim outer white margins using real CropBox updates, (2) Collapse oversized internal blank vertical gaps by slicing and stitching clean strips together, (3) Auto-detect and delete blank scanned sheets, and (4) Draw interactive custom manual crop rectangles.',
      action: 'Try Remove Space',
      route: '/editor',
    },
    {
      num: '03',
      title: 'AI Automated Workflow Builder',
      desc: 'Describe multi-step document routines in plain English and watch Paperline generate an editable, reorderable pipeline node graph. Execute every step sequentially in your browser—merging, deleting blanks, collapsing whitespace, replacing text, stamping watermarks, numbering pages, stripping metadata, and compressing—with live byte/page logs and JSON export.',
      action: 'Build a Workflow',
      route: '/workflows',
    },
    {
      num: '04',
      title: 'Full Annotations, Signatures & Forms',
      desc: 'Go beyond editing: draw freehand ink, highlight passages, insert shapes/arrows, whiteout errors, permanently redact confidential sections (rasterized safe export), place reusable Draw/Type/Upload signatures, stamp APPROVED/DRAFT badges, anchor sticky notes, embed clickable URI links, and author interactive AcroForm text fields and checkboxes.',
      action: 'Launch Studio',
      route: '/editor',
    },
    {
      num: '05',
      title: 'Complete TidyFile Utility Hub',
      desc: 'More than just PDFs: batch rename dozens of files with live preview tables exported as ZIPs, resize and optimize images to WebP/JPEG/PNG, generate crisp vector SVG/PNG QR codes, create or inspect ZIP archives, compute SHA-256 duplicate hashes, build itemized PDF invoices, and compare two document versions side-by-side.',
      action: 'Browse All 35 Tools',
      route: '/tools',
    },
  ];

  return (
    <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-14 md:py-20 space-y-16">
      <div className="max-w-3xl space-y-4">
        <div className="text-xs font-mono text-[#4f46e5] dark:text-[#818cf8]">Deep Capabilities</div>
        <h1 className="font-display text-4xl md:text-6xl font-semibold tracking-tight leading-[1.04] text-balance">
          Built to replace five separate subscriptions.
        </h1>
        <p className="text-base md:text-lg text-[#566175] dark:text-[#94A3B8] leading-relaxed">
          Every core PDF tool, file utility, and AI automation pipeline works right out of the box—fast, crisp, and completely free.
        </p>
      </div>

      <div className="divide-y divide-[#e2e8f0] dark:divide-indigo-400/20 border-t border-b border-[#e2e8f0] dark:border-indigo-400/20">
        {pillars.map((p) => (
          <div key={p.num} className="py-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-1 font-mono text-sm text-[#4f46e5] dark:text-[#818cf8]">{p.num}</div>
            <h2 className="md:col-span-4 font-display text-2xl font-semibold tracking-tight">{p.title}</h2>
            <div className="md:col-span-7 space-y-4">
              <p className="text-[15px] text-[#334155] dark:text-[#CBD5E1] leading-[1.75]">{p.desc}</p>
              <button
                onClick={() => onNavigate(p.route)}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4f46e5] dark:text-[#818cf8] hover:underline underline-offset-4"
              >
                {p.action}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PricingPage({ onNavigate }: Pick<PageNavProps, 'onNavigate'>) {
  const rows = [
    ['Price', '$0 Forever', '$15–$29 / month'],
    ['Account Signup Required', 'Never', 'Mandatory email & card'],
    ['Daily Task Limits', 'Unlimited', '2 tasks / day on free tier'],
    ['Edit Existing PDF Text', 'Included free', 'Paid Pro add-on'],
    ['Remove Empty Space (4 Modes)', 'Included free', 'Usually unavailable'],
    ['AI Automated Workflow Builder', 'Included free', 'Enterprise-only'],
    ['Permanent Rasterized Redaction', 'Included free', 'Paid Pro add-on'],
    ['Batch File Renamer & ZIP Studio', 'Included free', 'Not included'],
    ['File Uploads to Cloud', 'Zero (local browser)', 'Uploaded to remote servers'],
    ['Forced Watermarks on Export', 'Never', 'Common on free tiers'],
  ];

  return (
    <div className="max-w-[1080px] mx-auto px-5 md:px-8 py-14 md:py-20 space-y-14">
      <div className="max-w-2xl space-y-4">
        <div className="text-xs font-mono text-[#4f46e5] dark:text-[#818cf8]">Pricing</div>
        <h1 className="font-display text-4xl md:text-6xl font-semibold tracking-tight leading-[1.04]">
          $0 forever. No catch.
        </h1>
        <p className="text-base text-[#566175] dark:text-[#94A3B8] leading-relaxed">
          Because Paperline executes PDF editing, conversion, compression, and file organization directly on your own device, we don’t charge you for cloud server bills you never created.
        </p>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#e2e8f0] dark:border-indigo-400/20 bg-white dark:bg-[#171a42] shadow-xs">
        <table className="w-full text-sm">
          <thead className="border-b border-[#e2e8f0] dark:border-indigo-400/20 bg-[#eef2ff] dark:bg-[#101230]/60">
            <tr>
              <th className="text-left px-6 py-4 font-semibold">Capability</th>
              <th className="text-left px-6 py-4 font-semibold text-[#4f46e5] dark:text-[#818cf8]">Paperline</th>
              <th className="text-left px-6 py-4 font-semibold text-[#566175] dark:text-[#94A3B8]">Typical Cloud PDF Suites</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e2e8f0]/70 dark:divide-indigo-400/20/80">
            {rows.map(([label, ours, theirs]) => (
              <tr key={label}>
                <td className="px-6 py-4 font-medium">{label}</td>
                <td className="px-6 py-4 font-semibold flex items-center gap-2">
                  <Check className="w-4 h-4 text-[#4f46e5] dark:text-[#818cf8] shrink-0" />
                  {ours}
                </td>
                <td className="px-6 py-4 text-[#566175] dark:text-[#94A3B8]">{theirs}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap gap-3">
        <button onClick={() => onNavigate('/editor')} className="px-7 py-3 rounded-lg cop-btn-primary text-sm font-semibold">
          Start Editing Free
        </button>
        <button onClick={() => onNavigate('/tools')} className="px-6 py-3 rounded-full border border-[#cbd5e1] dark:border-indigo-400/30 bg-white dark:bg-[#171a42] hover:border-[#4f46e5] text-sm font-semibold transition-colors">
          Browse All 35 Tools
        </button>
      </div>
    </div>
  );
}

const FAQ_ITEMS = [
  { q: 'Do I need to create an account or pay to export clean PDFs?', a: 'No. Every single tool—including Edit Text, Remove Empty Space, signatures, redaction, batch utilities, and AI workflows—is completely free with zero signup and zero forced watermarks.' },
  { q: 'Are my PDF files uploaded to a server?', a: 'No for all 33 local tools. PDF parsing, editing, compression, signing, merging, splitting, redaction, renaming, ZIP creation, and SHA-256 hashing all run locally inside your browser tab memory. Only clicking optional AI buttons sends your text prompt or excerpt to the stateless AI API proxy.' },
  { q: 'How does Edit Text actually modify existing text in a PDF?', a: 'Paperline extracts every text span and its exact bounding box using pdfjs-dist, samples the surrounding paper background color automatically from the rendered canvas, hides the original text cleanly, and writes genuine selectable replacement text on export using pdf-lib matched to font family, weight, size, color, and alignment.' },
  { q: 'What does Remove Empty Space do?', a: 'It provides four dedicated modes: (1) Collapse Vertical Gaps slices out oversized empty horizontal bands inside pages and stitches the remaining content seamlessly; (2) Auto-Trim Margins detects tight content bounding boxes and updates real PDF CropBox/MediaBox values; (3) Delete Blank Pages detects empty scanned pages and removes them; and (4) Manual Crop lets you drag a custom frame directly on the canvas.' },
  { q: 'Can I keep selectable text when removing whitespace?', a: 'Yes! Use Auto-Trim Margins or Manual Crop to keep 100% pure selectable vector text while removing outer blank margins. Collapse Vertical Gaps physically stitches rendered high-resolution page strips to remove internal gaps between paragraphs.' },
  { q: 'How does the AI Workflow Builder work?', a: 'Type what you want in plain English—for example, "Merge these invoices, delete blank pages, collapse empty space, stamp CONFIDENTIAL, add page numbers, and compress." Our AI generates an ordered, editable node pipeline that you can tweak, reorder, save locally, export as JSON, and run directly on real files in your browser.' },
  { q: 'Is the Redact tool truly permanent?', a: 'Yes, when "Permanently rasterize redacted pages" stays enabled (checked by default). That converts redacted pages to flattened pixel images with blacked-out regions so hidden underlying text can never be selected, copied, or extracted by PDF inspectors.' },
  { q: 'Can I undo and redo edits inside the PDF Editor?', a: 'Yes. Use the top toolbar buttons or standard keyboard shortcuts Ctrl+Z / Cmd+Z to undo and Ctrl+Y / Cmd+Shift+Z to redo text edits, shapes, pages, and overlays.' },
  { q: 'What happens if I don’t have a PDF handy right now?', a: 'Every major page includes a "Try Sample PDF" button that generates a realistic 3-page PDF directly in your browser containing editable text, intentional blank gaps, a blank page, and wide margins so you can test every feature immediately.' },
  { q: 'Why does Paperline use cookies?', a: 'Only for lightweight, zero-tracking local convenience: remembering your cookie decision, Light/Dark theme preference, recently used tools, and optional locally saved signatures or workflow blueprints. You can inspect and clear every cookie live on the Cookie Policy page.' },
  { q: 'Can I edit PDF forms or add clickable hyperlinks?', a: 'Yes. Inside the PDF Editor Studio, choose Text Field or Checkbox to author real interactive AcroForm inputs baked into the exported PDF, or choose Link to embed clickable URI link annotations.' },
  { q: 'Does Paperline support dark mode?', a: 'Yes. Toggle Light Mode and Dark Mode anytime from the footer, and your preference is remembered automatically via local cookie.' },
  { q: 'Can I save and reuse my custom AI workflows?', a: 'Yes. Click Save Blueprint to keep workflows in your browser, or Export JSON / Import JSON to share blueprints between computers without needing any cloud account.' },
  { q: 'Does the Batch File Renamer preserve file contents?', a: 'Yes. It renames copies inside your browser using prefix, suffix, sequential numbering, find/replace, case conversion, and optional ISO date stamps, then packages everything cleanly into a downloadable ZIP archive.' },
  { q: 'Which image formats are supported by Images to PDF and Image Optimizer?', a: 'JPG, PNG, and WebP are fully supported for both PDF conversion and batch compression/resizing.' },
  { q: 'How can I compare two versions of a PDF?', a: 'Open Compare PDFs inside All Tools, drop Version A and Version B PDFs (or paste text), and inspect the exact color-coded line-by-line additions and removals.' },
];

export function FaqPage() {
  const [query, setQuery] = useState('');
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const filtered = FAQ_ITEMS.filter(
    (item) =>
      !query.trim() ||
      item.q.toLowerCase().includes(query.toLowerCase()) ||
      item.a.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="max-w-[960px] mx-auto px-5 md:px-8 py-14 md:py-20 space-y-10">
      <div className="space-y-4">
        <div className="text-xs font-mono text-[#4f46e5] dark:text-[#818cf8]">Help Center</div>
        <h1 className="font-display text-4xl md:text-6xl font-semibold tracking-tight leading-[1.04]">
          Frequently Asked Questions
        </h1>
        <div className="relative max-w-md pt-2">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 mt-1 text-[#566175]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search help topics…"
            className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-white dark:bg-[#0f172a] focus:outline-none focus:border-[#4f46e5]"
          />
        </div>
      </div>

      <div className="divide-y divide-black/10 dark:divide-white/10 border-t border-b border-[#e2e8f0] dark:border-indigo-400/20">
        {filtered.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={item.q} className="py-5">
              <button
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full flex items-center justify-between gap-4 text-left"
              >
                <span className="font-display text-lg font-semibold leading-snug">{item.q}</span>
                <ChevronDown className={`w-5 h-5 shrink-0 text-[#566175] transition-transform ${isOpen ? 'rotate-180 text-[#4f46e5] dark:text-[#818cf8]' : ''}`} />
              </button>
              {isOpen && (
                <p className="mt-3 text-sm text-[#566175] dark:text-[#94A3B8] leading-relaxed max-w-[68ch]">
                  {item.a}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ChangelogPage() {
  const releases = [
    {
      date: 'December 2026',
      title: 'Unified Multi-Page Studio & Cinematic Launch',
      items: [
        'Added true multi-page navigation with dedicated Home, Features, Pricing, About, Privacy Policy, Terms of Service, Cookie Policy, Security Whitepaper, FAQ, and Changelog pages.',
        'Upgraded the opening curtain to a 4-stage 3D architectural sequence with laser scan sweep, registration brackets, rolling counter, fanned perspective sheets, masked wordmark reveal, and vertical split shutters.',
        'Added interactive Before/After drag-comparison demo and animated AI Workflow preview directly on the homepage.',
      ],
    },
    {
      date: 'December 2026',
      title: 'AI Automated Workflow Builder & Edit PDF Core',
      items: [
        'Shipped natural-language AI workflow generation backed by Gemini Interactions API on the server proxy.',
        'Launched real in-place Edit Text tool with perimeter background sampling and global Find & Replace All.',
        'Launched 4-mode Remove Empty Space engine: Collapse Vertical Gaps, Auto-Trim Margins, Delete Blank Pages, and Manual Crop.',
        'Added complete 34-tool PDF & TidyFile utility suite including Batch Renamer, Image Optimizer, QR Studio, ZIP Studio, Invoice Generator, Compare PDFs, and SHA-256 Duplicate Inspector.',
      ],
    },
  ];

  return (
    <div className="max-w-[920px] mx-auto px-5 md:px-8 py-14 md:py-20 space-y-12">
      <div className="space-y-3">
        <div className="text-xs font-mono text-[#4f46e5] dark:text-[#818cf8]">Release Ledger</div>
        <h1 className="font-display text-4xl md:text-6xl font-semibold tracking-tight">Changelog</h1>
      </div>
      <div className="space-y-10 divide-y divide-black/10 dark:divide-white/10">
        {releases.map((rel, i) => (
          <div key={i} className={i > 0 ? 'pt-10 space-y-4' : 'space-y-4'}>
            <div className="flex items-center gap-3 text-xs font-mono text-[#566175] dark:text-[#94A3B8]">
              <span>{rel.date}</span>
              <span aria-hidden="true">·</span>
              <span className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-[#4f46e5] dark:text-[#818cf8]" /> Stable</span>
              <span aria-hidden="true">·</span>
              <span className="flex items-center gap-1"><Lock className="w-3.5 h-3.5" /> Local-first</span>
            </div>
            <h2 className="font-display text-2xl font-semibold">{rel.title}</h2>
            <ul className="space-y-2 pl-5 list-disc marker:text-[#4f46e5] dark:marker:text-[#818cf8] text-sm text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
              {rel.items.map((it, idx) => <li key={idx}>{it}</li>)}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
