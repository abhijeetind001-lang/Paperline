import type { ToolId } from './types';

export interface ToolFaqItem {
  q: string;
  a: string;
}

export interface ToolSeoRichContent {
  headline: string;
  title: string; // 30–60 chars
  description: string; // 120–160 chars
  keywords: string;
  highlights: string[];
  howTo: Array<{ name: string; text: string }>;
  faqs: ToolFaqItem[];
  related: ToolId[];
}

const DEFAULT_HIGHLIGHTS = ['100% Free', 'Runs Locally', 'Zero Signup', 'Exact WYSIWYG'];

export const TOOL_SEO_CONTENT: Record<ToolId, ToolSeoRichContent> = {
  'edit-pdf': {
    headline: 'Edit PDF Studio',
    title: 'Edit PDF Online Free — Text, Space & Redact | Paperline',
    description:
      'Edit existing PDF text directly in place, remove empty space, hide sensitive data, sign, annotate, and preview the exact output free with zero signup.',
    keywords: 'edit pdf online free, change pdf text, edit existing pdf text, remove empty space pdf, redact pdf free',
    highlights: ['Edit Real Text', 'Remove Empty Space', 'Smart Privacy Suggestions', 'Live Output Preview'],
    howTo: [
      { name: 'Open your PDF locally', text: 'Select any PDF or load the sample proposal. It opens right in your browser memory without uploading.' },
      { name: 'Edit text, clean space, or annotate', text: 'Click existing text lines to change wording, apply Smart Suggestions to hide sensitive info, or collapse empty gaps.' },
      { name: 'Preview and download', text: 'Use Preview to inspect the exact exported pages, then save your crisp watermark-free PDF.' },
    ],
    faqs: [
      { q: 'Can I edit existing text inside a PDF for free?', a: 'Yes. Paperline matches background colors automatically so edited text blends smoothly into the page with zero watermarks.' },
      { q: 'Does the downloaded PDF match the editor preview?', a: 'Yes. Rotated pages, text changes, signatures, arrows, crops, and collapsed gaps are synced and can be verified in the Preview modal before saving.' },
      { q: 'How do smart sensitive data suggestions work?', a: 'Your PDF is scanned locally to flag phone numbers, emails, addresses, and IDs so you can permanently redact them in one click with Undo.' },
    ],
    related: ['crop-whitespace', 'remove-blank-pages', 'sign-pdf', 'redact-pdf'],
  },
  'ai-workflow': {
    headline: 'AI PDF Workflow Builder',
    title: 'AI PDF Workflow Builder — Automate Tasks | Paperline',
    description:
      'Describe any multi-step PDF workflow in plain English and run merge, cleanup, find-replace, numbering, watermark, and compression free locally.',
    keywords: 'ai pdf workflow builder, automate pdf pipeline, batch pdf automation free, multi step pdf processor',
    highlights: ['Plain-English Builder', '16 Automated Steps', 'Local Execution', 'Reusable Blueprints'],
    howTo: [
      { name: 'Describe your PDF goal', text: 'Type instructions like merge invoices, remove blank pages, add page numbers, and compress for email.' },
      { name: 'Review or tweak pipeline steps', text: 'Inspect the generated ordered steps, toggle options, and adjust compression or watermark settings.' },
      { name: 'Execute and download', text: 'Run the full pipeline locally inside your browser and save the finished PDF immediately.' },
    ],
    faqs: [
      { q: 'Do I need to create an account to build workflows?', a: 'No. You can build, tweak, save locally via browser preferences, and run multi-step workflows with zero signup.' },
      { q: 'Are my PDF files uploaded during workflow execution?', a: 'No. All 16 PDF steps execute locally in browser memory. Only your plain-text prompt is sent to AI when generating a blueprint.' },
      { q: 'Can I run starter templates without AI?', a: 'Yes. Four ready-made starter workflows for invoices, confidential drafts, printing, and whitespace cleanup run instantly offline.' },
    ],
    related: ['merge-pdf', 'crop-whitespace', 'compress-pdf', 'ai-assistant'],
  },
  'merge-pdf': {
    headline: 'Merge PDF',
    title: 'Merge PDF Free Online — Combine & Reorder | Paperline',
    description:
      'Combine multiple PDFs and PNG, JPG, or WebP images into one clean document. Reorder files before merging and preview output free with zero signup.',
    keywords: 'merge pdf free, combine pdf files online, join pdfs no signup, merge images and pdf',
    highlights: ['PDF + Image Merge', 'Drag-Free Reorder', 'Exact Output Preview', 'No File Limits'],
    howTo: [
      { name: 'Select PDF or image files', text: 'Choose two or more PDFs, PNGs, JPEGs, or WebP images directly from your device.' },
      { name: 'Arrange exact page order', text: 'Use the up/down controls to set the sequence in which files appear in the combined PDF.' },
      { name: 'Merge, preview, and download', text: 'Click Run Merge PDF to download the merged file and verify every page right on screen.' },
    ],
    faqs: [
      { q: 'Can I merge PDFs and images together?', a: 'Yes. Paperline accepts PDF, PNG, JPG, and WebP files in the same merge queue and automatically converts WebP images cleanly.' },
      { q: 'Is there a page limit or watermark?', a: 'No. Merge as many documents as your browser memory handles with zero watermarks and no account required.' },
      { q: 'Do my merged files stay private?', a: 'Yes. All combining happens directly in your browser without uploading files to any server.' },
    ],
    related: ['split-pdf', 'reorder-rotate', 'compress-pdf', 'images-to-pdf'],
  },
  'split-pdf': {
    headline: 'Split PDF',
    title: 'Split PDF Free Online — Range or ZIP Burst | Paperline',
    description:
      'Split any PDF by custom page ranges like 1-3, 5 or burst every single page into a downloadable ZIP archive. Private, fast, and free with no signup.',
    keywords: 'split pdf free online, extract page range pdf, burst pdf to zip, separate pdf pages',
    highlights: ['Custom Ranges', '1-Click ZIP Burst', 'Zero Uploads', 'Free Forever'],
    howTo: [
      { name: 'Load your PDF', text: 'Drop or pick the PDF file you want to separate into smaller parts.' },
      { name: 'Choose Split Mode', text: 'Pick Extract Range (e.g., 1-3, 5) or Burst Every Page to create individual PDFs in a ZIP.' },
      { name: 'Download split output', text: 'Save your new PDF range or complete ZIP archive immediately with instant preview.' },
    ],
    faqs: [
      { q: 'How do I format page ranges?', a: 'Separate pages with commas and ranges with hyphens, such as 1-3, 5, 8-10.' },
      { q: 'Can I split every page into its own PDF file?', a: 'Yes. Switch to Burst Every Page (ZIP) to export every single page as a numbered PDF inside one ZIP download.' },
      { q: 'Does splitting lower PDF quality?', a: 'No. Pages are copied losslessly as vector PDF pages with full text sharpness intact.' },
    ],
    related: ['merge-pdf', 'extract-pages', 'remove-pages', 'reorder-rotate'],
  },
  'remove-pages': {
    headline: 'Remove Pages from PDF',
    title: 'Remove PDF Pages Free Online — Delete Fast | Paperline',
    description:
      'Visually select unwanted PDF pages from thumbnail previews and delete them cleanly. Runs locally inside your browser with zero signup or watermarks.',
    keywords: 'remove pages from pdf, delete pdf pages free, cut pages pdf online, trim pdf pages',
    highlights: ['Visual Thumbnail Grid', 'Lossless Deletion', 'Exact Preview', 'Zero Signup'],
    howTo: [
      { name: 'Upload your PDF file', text: 'Paperline renders crisp thumbnail previews for every page locally.' },
      { name: 'Click pages to remove', text: 'Tap any unwanted pages to highlight them for deletion.' },
      { name: 'Export trimmed PDF', text: 'Download the clean PDF containing only the remaining pages.' },
    ],
    faqs: [
      { q: 'Will removing pages affect formatting on kept pages?', a: 'No. Remaining pages are copied directly without re-compression or quality loss.' },
      { q: 'What if I want to remove only blank pages automatically?', a: 'Use the Delete Blank Pages tool to detect and drop empty scanned sheets automatically.' },
      { q: 'Can I use this on mobile?', a: 'Yes. The thumbnail grid adapts smoothly to phone screens for quick tap-to-delete selection.' },
    ],
    related: ['remove-blank-pages', 'extract-pages', 'split-pdf', 'reorder-rotate'],
  },
  'extract-pages': {
    headline: 'Extract Pages from PDF',
    title: 'Extract PDF Pages Free Online — Save Subset | Paperline',
    description:
      'Select exact pages from a visual PDF grid and save them as a brand-new standalone PDF. Lossless, instant, browser-local, and free forever.',
    keywords: 'extract pdf pages free, save selected pages pdf, copy pages from pdf online',
    highlights: ['Visual Picker', 'Lossless Copy', 'Instant Preview', 'Private Local Processing'],
    howTo: [
      { name: 'Open your source PDF', text: 'Load a document to preview all page thumbnails in your browser.' },
      { name: 'Pick pages to keep', text: 'Toggle each page you want included in the newly extracted PDF.' },
      { name: 'Save extracted file', text: 'Download your new PDF and verify every page right below.' },
    ],
    faqs: [
      { q: 'Does extracting alter my original PDF?', a: 'Never. Your original file remains untouched while a brand-new subset PDF is saved.' },
      { q: 'Is extracted text still selectable?', a: 'Yes. Vector text, links, and fonts remain completely sharp and searchable.' },
      { q: 'Is there any daily limit?', a: 'No. Extract pages from unlimited PDFs for free without creating an account.' },
    ],
    related: ['remove-pages', 'split-pdf', 'reorder-rotate', 'merge-pdf'],
  },
  'reorder-rotate': {
    headline: 'Reorder & Rotate PDF Pages',
    title: 'Reorder & Rotate PDF Pages Free Online | Paperline',
    description:
      'Move PDF pages into any order and rotate individual pages 90° clockwise before saving. Live thumbnail previews match your downloaded PDF exactly.',
    keywords: 'reorder pdf pages, rotate pdf online free, organize pdf pages, fix upside down pdf',
    highlights: ['Per-Page Rotation', 'Instant Reordering', 'Exact Preview', 'Lossless Export'],
    howTo: [
      { name: 'Load your PDF', text: 'See thumbnails for every page locally with zero upload delay.' },
      { name: 'Move or rotate pages', text: 'Use arrow buttons to reorder pages and rotate arrows to turn sideways scans upright.' },
      { name: 'Download organized PDF', text: 'Save your newly arranged document and double-check every page preview.' },
    ],
    faqs: [
      { q: 'Can I rotate just one sideways page?', a: 'Yes. Every page has its own independent 90° rotation control.' },
      { q: 'Will rotation stay fixed in other PDF readers?', a: 'Yes. Rotation angles are written directly into the PDF page dictionary and previewed live.' },
      { q: 'Can I also edit text on rotated pages?', a: 'Yes. Open the organized PDF in Edit PDF Studio where rotated coordinates export pixel-accurately.' },
    ],
    related: ['merge-pdf', 'extract-pages', 'remove-pages', 'crop-whitespace'],
  },
  'compress-pdf': {
    headline: 'Compress PDF',
    title: 'Compress PDF Free Online — Shrink File Size | Paperline',
    description:
      'Reduce PDF file size with Light, Balanced, Strong, or Grayscale presets right in your browser. See exact before-and-after byte savings instantly.',
    keywords: 'compress pdf free online, reduce pdf size, shrink pdf for email, optimize pdf local',
    highlights: ['4 Quality Presets', 'Exact Byte Savings', 'Grayscale Option', 'Output Preview'],
    howTo: [
      { name: 'Select a PDF to shrink', text: 'Choose any large PDF report, scan, or slide deck.' },
      { name: 'Pick a compression preset', text: 'Choose Light for sharpest text, Balanced for best ratio, Strong for email, or Grayscale for ink savings.' },
      { name: 'Download compressed PDF', text: 'Inspect exact size savings and preview output clarity before sharing.' },
    ],
    faqs: [
      { q: 'Which preset is best for email attachments?', a: 'Balanced cuts size dramatically while keeping text crisp. Switch to Strong if a portal has a tight MB limit.' },
      { q: 'Does compression upload confidential PDFs?', a: 'No. Every page is re-encoded locally in your browser memory.' },
      { q: 'Can I make a black-and-white PDF at the same time?', a: 'Yes. Select the Grayscale preset to shrink size and remove color ink simultaneously.' },
    ],
    related: ['grayscale-pdf', 'crop-whitespace', 'remove-blank-pages', 'merge-pdf'],
  },
  'remove-blank-pages': {
    headline: 'Delete Blank Pages',
    title: 'Delete Blank PDF Pages Free Automatically | Paperline',
    description:
      'Detect empty or near-blank scanned PDF pages automatically and delete them in one click. View per-page whiteness scores and download the clean file.',
    keywords: 'delete blank pages pdf, remove empty pages pdf automatically, clean scanned pdf',
    highlights: ['Auto Blank Detection', 'Whiteness Report', 'Lossless Cleanup', 'Free Forever'],
    howTo: [
      { name: 'Upload your scanned PDF', text: 'Paperline analyzes pixel brightness across every page locally.' },
      { name: 'Scan and remove blanks', text: 'Run Delete Blank Pages to automatically identify near-white sheets and drop them.' },
      { name: 'Check report & download', text: 'Review the whiteness percentage per page and preview your clean PDF.' },
    ],
    faqs: [
      { q: 'How accurate is blank page detection?', a: 'Pages exceeding 99.2% pure white are flagged safely so faint headers or signatures are kept intact.' },
      { q: 'What if I also want to remove big empty gaps inside pages?', a: 'Try Trim Empty Space or open the file in Edit PDF Studio to collapse vertical gaps too.' },
      { q: 'Are non-blank pages kept at full quality?', a: 'Yes. Kept pages are copied losslessly into the output PDF.' },
    ],
    related: ['crop-whitespace', 'remove-pages', 'compress-pdf', 'edit-pdf'],
  },
  'crop-whitespace': {
    headline: 'Trim Empty Space',
    title: 'Remove Empty Space & Crop PDF Margins Free | Paperline',
    description:
      'Automatically crop wide white margins and collapse oversized blank vertical gaps inside PDF pages. Free, private browser cleanup with exact preview.',
    keywords: 'remove empty space pdf, crop white margins pdf, collapse blank gaps pdf, trim pdf whitespace',
    highlights: ['Collapse Vertical Gaps', 'Auto-Trim Margins', 'Compact Output', 'Exact Preview'],
    howTo: [
      { name: 'Load a PDF with empty space', text: 'Choose any spacious export, invoice, or scanned document.' },
      { name: 'Auto-detect margins & blank bands', text: 'Paperline locates outer white margins and tall blank vertical bands on every page.' },
      { name: 'Download compact PDF', text: 'Verify the tightened layout in the exact output preview below.' },
    ],
    faqs: [
      { q: 'Does this remove both outer margins AND empty space between paragraphs?', a: 'Yes. It collapses tall blank vertical gaps inside pages and trims outer white margins in one pass.' },
      { q: 'Want manual control over which gaps to remove?', a: 'Open the file in Edit PDF Studio under Remove Space to toggle individual gap bands or drag a custom crop box.' },
      { q: 'Is any data sent to a server?', a: 'No. Whitespace analysis and page stitching run 100% locally.' },
    ],
    related: ['edit-pdf', 'remove-blank-pages', 'compress-pdf', 'ai-workflow'],
  },
  'images-to-pdf': {
    headline: 'Images to PDF',
    title: 'Images to PDF Free — JPG, PNG & WebP | Paperline',
    description:
      'Convert JPG, PNG, and WebP photos into a clean A4, Letter, or fit-to-image PDF. Reorder images before exporting with instant preview and zero signup.',
    keywords: 'images to pdf free, jpg to pdf online, png to pdf, webp to pdf converter',
    highlights: ['JPG, PNG & WebP', 'A4, Letter or Fit', 'Reorderable Queue', 'Zero Watermarks'],
    howTo: [
      { name: 'Select one or more images', text: 'Add JPG, PNG, or WebP images from your computer or phone.' },
      { name: 'Choose page size & order', text: 'Pick A4, Letter, or Fit-to-Image and arrange the exact sequence.' },
      { name: 'Create & preview PDF', text: 'Download your finished PDF bundle and verify every page right below.' },
    ],
    faqs: [
      { q: 'Are WebP images supported?', a: 'Yes. WebP images are cleanly converted inside your browser before embedding into the PDF.' },
      { q: 'What does Fit page size do?', a: 'Fit wraps each PDF page closely around the image dimensions so there are no awkward white bars.' },
      { q: 'Can I compress the resulting PDF?', a: 'Yes. Pass the output into Compress PDF anytime to shrink it for email.' },
    ],
    related: ['pdf-to-images', 'merge-pdf', 'image-optimizer', 'compress-pdf'],
  },
  'text-to-pdf': {
    headline: 'Markdown / Text to PDF',
    title: 'Markdown & Text to PDF Free Online | Paperline',
    description:
      'Write or paste Markdown and plain text to generate a crisp paginated vector PDF instantly. Clean headings, wrapping, and instant preview with no signup.',
    keywords: 'text to pdf free, markdown to pdf converter, export notes to pdf online',
    highlights: ['Vector Typography', 'Auto Pagination', 'Markdown Headings', 'Instant Preview'],
    howTo: [
      { name: 'Paste or write content', text: 'Enter Markdown headings, lists, or plain paragraphs in the editor box.' },
      { name: 'Generate vector PDF', text: 'Click Run to format and paginate your text automatically into crisp PDF pages.' },
      { name: 'Preview & save', text: 'Inspect every generated page below or open it in Edit PDF Studio for markup.' },
    ],
    faqs: [
      { q: 'Is the output searchable vector text?', a: 'Yes. Every heading and paragraph exports as real selectable PDF text.' },
      { q: 'Can I sign or watermark the exported PDF?', a: 'Yes. Click Open Result in Editor right after generating to add signatures, watermarks, or edits.' },
      { q: 'Does my text leave my device?', a: 'No. PDF rendering runs completely inside your browser.' },
    ],
    related: ['csv-to-pdf', 'invoice-generator', 'pdf-to-text', 'edit-pdf'],
  },
  'csv-to-pdf': {
    headline: 'CSV / JSON to PDF Table',
    title: 'CSV & JSON to PDF Table Free Online | Paperline',
    description:
      'Convert spreadsheet CSV data or JSON arrays into clean, styled PDF report tables right in your browser. Zero uploads, zero signup, instant preview.',
    keywords: 'csv to pdf table, json to pdf converter, spreadsheet data to pdf free',
    highlights: ['CSV & JSON Support', 'Styled Headers', 'Auto Column Sizing', 'Free Local Export'],
    howTo: [
      { name: 'Paste CSV or JSON rows', text: 'Drop comma-separated values or a JSON array of objects into the editor.' },
      { name: 'Export styled report', text: 'Click Run to lay out columns, headers, and alternating rows automatically.' },
      { name: 'Preview & download', text: 'Verify the exact table layout and download your ready-to-share PDF.' },
    ],
    faqs: [
      { q: 'What JSON format works best?', a: 'Paste a standard array of flat objects like [{"Name":"Alice","Amount":"$200"}]. Keys become table headers.' },
      { q: 'Can I add page numbers or headers afterwards?', a: 'Yes. Click Open Result in Editor to stamp headers, footers, or logos.' },
      { q: 'Is there a privacy risk with financial CSVs?', a: 'None. Everything parses and converts locally inside your browser.' },
    ],
    related: ['invoice-generator', 'text-to-pdf', 'header-footer', 'page-numbers'],
  },
  'invoice-generator': {
    headline: 'Invoice Generator',
    title: 'Free PDF Invoice Generator — No Signup | Paperline',
    description:
      'Create clean, itemized business invoices with automatic tax and total calculation, exported as crisp vector PDFs. Free forever with zero watermarks.',
    keywords: 'free invoice generator pdf, create invoice online no signup, simple pdf invoice maker',
    highlights: ['Auto Tax & Totals', 'Line Item Editor', 'Vector PDF Output', 'Zero Watermarks'],
    howTo: [
      { name: 'Enter sender & client details', text: 'Fill in From, Bill To, Invoice Number, and Tax percentage.' },
      { name: 'Add line items', text: 'Add descriptions, quantities, and rates — totals compute automatically.' },
      { name: 'Generate & preview PDF', text: 'Download your polished invoice PDF and verify every dollar line right below.' },
    ],
    faqs: [
      { q: 'Are invoices watermarked or branded?', a: 'Never. Invoices export clean and professional with zero Paperline logos or ads.' },
      { q: 'Can I sign the invoice before sending?', a: 'Yes. Click Open Result in Editor after generating to drop your signature directly onto the PDF.' },
      { q: 'Is billing info stored on a server?', a: 'No. Client names, rates, and invoice details stay exclusively in your browser.' },
    ],
    related: ['sign-pdf', 'csv-to-pdf', 'text-to-pdf', 'watermark-pdf'],
  },
  'pdf-to-images': {
    headline: 'PDF to Images',
    title: 'PDF to Images Free — PNG, JPG & WebP | Paperline',
    description:
      'Convert every PDF page to crisp PNG, JPG, or WebP images at up to 3× print resolution and download as a single ZIP archive. Private and free.',
    keywords: 'pdf to images free, pdf to png converter, pdf to jpg online, pdf to webp zip',
    highlights: ['PNG, JPG & WebP', 'Up to 3× Resolution', 'ZIP Bundle Download', 'Zero Signup'],
    howTo: [
      { name: 'Pick your PDF file', text: 'Select any multi-page PDF directly from your device.' },
      { name: 'Choose format & sharpness', text: 'Pick PNG, JPG, or WebP and select 1×, 2×, or 3× print resolution.' },
      { name: 'Download ZIP pack', text: 'Every rendered page is neatly numbered inside one downloadable ZIP archive.' },
    ],
    faqs: [
      { q: 'Which format is sharpest for text?', a: 'PNG at 2× or 3× delivers razor-sharp text with zero compression artifacts.' },
      { q: 'Which format creates the smallest file?', a: 'WebP or JPG produces much smaller image packs ideal for chat apps and web uploads.' },
      { q: 'Are private PDFs uploaded?', a: 'No. Rendering happens purely in browser canvas memory.' },
    ],
    related: ['images-to-pdf', 'image-optimizer', 'contact-sheet', 'zip-studio'],
  },
  'pdf-to-text': {
    headline: 'PDF to Text / Markdown',
    title: 'PDF to Text Extractor Free Online | Paperline',
    description:
      'Extract selectable text from every PDF page cleanly with one-click copy and .txt download. Runs privately in your browser with zero signup.',
    keywords: 'pdf to text free, extract text from pdf online, copy pdf text markdown',
    highlights: ['Page-by-Page Output', '1-Click Copy', '.TXT Download', 'Local Extraction'],
    howTo: [
      { name: 'Upload your PDF', text: 'Select any text-based PDF document locally.' },
      { name: 'Run text extraction', text: 'Paperline extracts selectable text organized clearly by page number.' },
      { name: 'Copy or download', text: 'Copy directly to your clipboard or download a clean .txt file.' },
    ],
    faqs: [
      { q: 'Does this work on password-free digital PDFs?', a: 'Yes. Selectable text layers are extracted cleanly page by page with fast performance.' },
      { q: 'Can I summarize the extracted text with AI?', a: 'Yes. Open AI Summarize & Rename or Edit PDF Studio to summarize, translate, or extract key entities.' },
      { q: 'Is extracted text uploaded anywhere?', a: 'No. Extraction runs completely locally inside your browser.' },
    ],
    related: ['image-to-text', 'pdf-to-html', 'compare-pdfs', 'ai-assistant'],
  },
  'image-to-text': {
    headline: 'PDF / Image to Text (OCR)',
    title: 'Image & PDF to Text OCR — Exact Layout | Paperline',
    description:
      'Extract text from images, scans, and PDFs while preserving exact font sizes, spacing gaps, columns, alignment, and tables. Free with zero signup.',
    keywords: 'image to text, pdf to text ocr, exact layout ocr online, extract text from image free, preserve formatting ocr, scan to text',
    highlights: ['Exact Font Sizes', 'Preserves Gaps & Columns', 'PDF + Image OCR', 'Export TXT / MD / HTML / PDF'],
    howTo: [
      { name: 'Upload any PDF or image', text: 'Drop a PNG, JPG, WebP, screenshot, scanned document, or multi-page PDF into the OCR studio.' },
      { name: 'Pick layout extraction mode', text: 'Use AI Visual Exact Layout for scans, big fonts, and images, or Instant Local PDF Layout for digital PDFs with zero upload.' },
      { name: 'Inspect and export', text: 'Compare Original vs Exact Visual Replica side by side, then copy or download spaced .txt, .md, .html, or PDF.' },
    ],
    faqs: [
      { q: 'Does it preserve big font sizes and gaps between text?', a: 'Yes. Both AI Visual Exact Layout and Instant Local PDF Layout record exact positions, relative font sizes, bold/italic styles, and blank spacing gaps.' },
      { q: 'Can I extract text from photos, screenshots, and scanned PDFs?', a: 'Yes. Switch to AI Visual Exact Layout to accurately read scans, screenshots, multi-column layouts, tables, and stylized headings.' },
      { q: 'Which download formats are supported?', a: 'You can copy spaced plain text or Markdown directly, or download .txt, .md, standalone .html, or an exact-layout PDF.' },
    ],
    related: ['pdf-to-text', 'edit-pdf', 'text-to-pdf', 'ai-assistant'],
  },
  'pdf-to-html': {
    headline: 'PDF to HTML',
    title: 'PDF to HTML Converter Free Online | Paperline',
    description:
      'Convert PDF content into clean, semantic HTML sections and paragraphs ready for web publishing. Copy or download .html locally with zero signup.',
    keywords: 'pdf to html converter free, export pdf as html, semantic html from pdf',
    highlights: ['Semantic Markup', 'Section per Page', 'Copy or Download', 'Zero Signup'],
    howTo: [
      { name: 'Select a PDF document', text: 'Choose any text-based PDF locally.' },
      { name: 'Extract semantic HTML', text: 'Paperline wraps each page inside structured HTML section and paragraph tags.' },
      { name: 'Copy or save .html', text: 'Copy markup straight into your editor or download document.html.' },
    ],
    faqs: [
      { q: 'Is the HTML clean and safe to embed?', a: 'Yes. Special characters are properly escaped and structured with semantic tags.' },
      { q: 'Are my PDFs sent to a cloud server?', a: 'No. Conversion runs entirely client-side inside your browser.' },
      { q: 'Need plain text instead of HTML?', a: 'Use PDF to Text / Markdown for clean unformatted output.' },
    ],
    related: ['pdf-to-text', 'text-to-pdf', 'compare-pdfs', 'ai-assistant'],
  },
  'contact-sheet': {
    headline: 'Page Contact Sheet',
    title: 'PDF Contact Sheet (2×2 & 3×3 Grid) Free | Paperline',
    description:
      'Place 4 or 9 PDF pages onto one printable overview sheet to save paper and review slide decks fast. Instant browser preview and zero signup.',
    keywords: 'pdf contact sheet free, multiple pdf pages per sheet, n-up pdf grid 2x2 3x3',
    highlights: ['2×2 & 3×3 Grids', 'Print Paper Saver', 'Exact Preview', 'Browser Local'],
    howTo: [
      { name: 'Load your PDF', text: 'Pick any presentation deck, handout, or multi-page document.' },
      { name: 'Select grid layout', text: 'Choose 2×2 (4 pages per sheet) or 3×3 (9 pages per sheet).' },
      { name: 'Export printable sheet', text: 'Download your compact overview PDF and preview each sheet immediately.' },
    ],
    faqs: [
      { q: 'Is this great for lecture slides and handouts?', a: 'Yes. Turning slide decks into 2×2 or 3×3 contact sheets cuts printing paper by 75–89%.' },
      { q: 'Can I make the contact sheet black and white too?', a: 'Yes. Run the exported PDF through Grayscale PDF to save even more ink.' },
      { q: 'Does it work on mobile phones?', a: 'Yes. Create and preview printable grids right from mobile browsers.' },
    ],
    related: ['grayscale-pdf', 'pdf-to-images', 'compress-pdf', 'merge-pdf'],
  },
  'watermark-pdf': {
    headline: 'Watermark PDF',
    title: 'Watermark PDF Free — Single & Tiled | Paperline',
    description:
      'Add custom diagonal single or tiled watermarks to any PDF with live layout preview. Control opacity, angle, and color free with zero signup.',
    keywords: 'watermark pdf free online, add diagonal watermark pdf, tiled pdf watermark',
    highlights: ['Live Layout Preview', 'Single or Tiled Grid', 'Exact Centered Math', 'Zero Watermark Ads'],
    howTo: [
      { name: 'Choose your PDF', text: 'Load any draft, invoice, or confidential contract locally.' },
      { name: 'Customize watermark live', text: 'Set text, opacity, angle, color, and tiled mode while watching the live layout preview.' },
      { name: 'Stamp & verify output', text: 'Download the watermarked PDF and confirm exact centering in the output preview.' },
    ],
    faqs: [
      { q: 'Will the watermark sit dead-center on download?', a: 'Yes. Rotation center math matches the live preview identically for both single and tiled grids.' },
      { q: 'Can I watermark rotated PDF pages?', a: 'Yes. Rotated pages are normalized visually first so watermarks stay upright and centered.' },
      { q: 'Are there any extra Paperline logos added?', a: 'Never. Only the watermark text you configure is stamped.' },
    ],
    related: ['header-footer', 'page-numbers', 'redact-pdf', 'edit-pdf'],
  },
  'page-numbers': {
    headline: 'Page Numbers & Bates',
    title: 'Add Page Numbers to PDF Free Online | Paperline',
    description:
      'Stamp custom page numbers and formats like "Page {page} of {total}" on any PDF with live position preview. Free, local, and zero signup.',
    keywords: 'add page numbers to pdf free, bates numbering pdf online, number pdf pages',
    highlights: ['4 Corner Positions', 'Custom Format Tokens', 'Live Preview', 'Custom Start Number'],
    howTo: [
      { name: 'Upload your PDF', text: 'Open any multi-page document directly in your browser.' },
      { name: 'Pick placement & format', text: 'Select bottom/top placement, start number, and token format like Page {page} of {total}.' },
      { name: 'Stamp & preview PDF', text: 'Download the numbered PDF and confirm exact alignment below.' },
    ],
    faqs: [
      { q: 'What format tokens can I use?', a: 'Use {page} for the current page number and {total} for the final count, e.g. Exhibit {page}/{total}.' },
      { q: 'Can I start numbering from page 5 or 100?', a: 'Yes. Set any custom starting integer for Bates-style packet numbering.' },
      { q: 'Does it preserve crisp vector text?', a: 'Yes. Page numbers are stamped cleanly as crisp vector PDF text.' },
    ],
    related: ['header-footer', 'watermark-pdf', 'merge-pdf', 'edit-pdf'],
  },
  'header-footer': {
    headline: 'Header & Footer',
    title: 'Add PDF Header & Footer Free Online | Paperline',
    description:
      'Stamp dynamic running headers and footers with titles, dates, and page counts across every PDF page. Live preview matches exported PDF exactly.',
    keywords: 'add header and footer to pdf free, running headers pdf online, dynamic pdf footer',
    highlights: ['Live Margin Preview', 'Dynamic {date}/{page}', '4 Margin Slots', 'Zero Signup'],
    howTo: [
      { name: 'Load your PDF document', text: 'Select the PDF you want to brand with consistent margins.' },
      { name: 'Configure top & bottom slots', text: 'Enter text or tokens ({page}, {total}, {date}) while watching the live preview.' },
      { name: 'Download updated PDF', text: 'Verify exact placement on the generated output pages below.' },
    ],
    faqs: [
      { q: 'Can I mix dates and page numbers?', a: 'Yes. Put {date} in the header right and Page {page} of {total} in the footer right.' },
      { q: 'Does it match the live preview?', a: 'Yes. Exact margin coordinates match between preview and downloaded PDF.' },
      { q: 'Is it free for commercial documents?', a: 'Yes. Use it on unlimited client reports and contracts with zero signup.' },
    ],
    related: ['page-numbers', 'watermark-pdf', 'metadata-editor', 'edit-pdf'],
  },
  'sign-pdf': {
    headline: 'Sign PDF',
    title: 'Sign PDF Free Online — Draw, Type or Upload | Paperline',
    description:
      'Draw, type, or upload reusable signatures and place them precisely on any PDF page. Export sharp, watermark-free signed PDFs with zero signup.',
    keywords: 'sign pdf free online, electronic signature pdf no signup, draw signature on pdf',
    highlights: ['Draw, Type or Upload', 'Pin to Exact Page', 'WYSIWYG Preview', 'No Account Needed'],
    howTo: [
      { name: 'Open your PDF in Studio', text: 'Load any contract, form, or invoice directly inside your browser.' },
      { name: 'Create & place your signature', text: 'Draw, type, or upload a PNG/WebP signature and position it precisely on the page.' },
      { name: 'Preview & save signed PDF', text: 'Verify aspect ratio and placement in Preview, then download cleanly.' },
    ],
    faqs: [
      { q: 'Are signature images distorted on export?', a: 'No. Paperline preserves exact aspect ratio (object-contain) so signatures export identically to the preview.' },
      { q: 'Is my signature uploaded to a cloud server?', a: 'No. Signatures stay purely inside your local browser session.' },
      { q: 'Can I fill text fields and checkboxes too?', a: 'Yes. Edit PDF Studio also includes interactive text fields, checkboxes, dates, and stamps.' },
    ],
    related: ['edit-pdf', 'redact-pdf', 'flatten-pdf', 'invoice-generator'],
  },
  'redact-pdf': {
    headline: 'Redact PDF',
    title: 'Redact PDF Permanently Free — Hide Data | Paperline',
    description:
      'Permanently black out phone numbers, emails, addresses, and IDs inside PDFs with rasterized safe export so hidden text can never be copied.',
    keywords: 'redact pdf free, permanently black out pdf text, hide sensitive data pdf, safe redaction',
    highlights: ['Rasterized Safe Export', 'Auto-Detect Sensitive Info', '1-Click Undo', 'Zero Uploads'],
    howTo: [
      { name: 'Open your PDF locally', text: 'Load the document inside Edit PDF Studio with zero server uploads.' },
      { name: 'Auto-hide or draw blackouts', text: 'Click Smart Suggestions to hide detected phone/email/ID items or drag manual redaction boxes.' },
      { name: 'Download permanently redacted PDF', text: 'Safe redaction flattens hidden regions so underlying text cannot be selected or recovered.' },
    ],
    faqs: [
      { q: 'Can someone copy text underneath a redacted box?', a: 'No. With safe rasterized redaction enabled by default, covered pixels are permanently baked in and original text layers are removed.' },
      { q: 'Does it automatically spot sensitive details?', a: 'Yes. Edit PDF Studio scans locally for phone numbers, emails, addresses, postal codes, and ID/card patterns.' },
      { q: 'Can I undo an accidental redaction before saving?', a: 'Yes. Click Undo right inside the Smart Suggestions bar or use Ctrl+Z anytime.' },
    ],
    related: ['edit-pdf', 'metadata-editor', 'flatten-pdf', 'sign-pdf'],
  },
  'metadata-editor': {
    headline: 'PDF Metadata Editor',
    title: 'Edit or Strip PDF Metadata Free Online | Paperline',
    description:
      'Inspect, edit, or completely strip hidden author, title, subject, and keyword tags from any PDF. Protect privacy locally with zero signup.',
    keywords: 'pdf metadata editor free, strip pdf metadata, remove author from pdf, edit pdf properties',
    highlights: ['View Hidden Tags', '1-Click Privacy Wipe', 'Edit Title/Keywords', 'Zero Signup'],
    howTo: [
      { name: 'Load your PDF', text: 'Inspect existing Title, Author, Subject, and Keywords metadata immediately.' },
      { name: 'Update or clear all tags', text: 'Type clean values or click Clear all tags for privacy before sharing.' },
      { name: 'Download cleaned PDF', text: 'Save the updated PDF with normalized metadata tags.' },
    ],
    faqs: [
      { q: 'Why strip PDF metadata before sharing?', a: 'PDFs often store hidden author names, editing software, and internal titles that you may not want exposed externally.' },
      { q: 'Does updating metadata change page visuals?', a: 'No. All pages, links, and fonts remain untouched.' },
      { q: 'Is metadata stripping instant and private?', a: 'Yes. Everything runs locally inside your browser.' },
    ],
    related: ['redact-pdf', 'flatten-pdf', 'repair-pdf', 'file-inspector'],
  },
  'flatten-pdf': {
    headline: 'Flatten PDF',
    title: 'Flatten PDF Forms & Annotations Free | Paperline',
    description:
      'Lock fillable PDF form fields and interactive annotations permanently into static printable pages. Fast, lossless, and private with zero signup.',
    keywords: 'flatten pdf free online, lock pdf form fields, flatten annotations pdf',
    highlights: ['Lock Form Fields', 'Prevent Accidental Edits', 'Print-Ready Output', 'Local Processing'],
    howTo: [
      { name: 'Select a fillable PDF', text: 'Load any completed form or annotated PDF locally.' },
      { name: 'Flatten fields cleanly', text: 'Click Run Flatten PDF to merge interactive fields into static page graphics.' },
      { name: 'Preview & save', text: 'Verify locked values visually in the output preview before downloading.' },
    ],
    faqs: [
      { q: 'Why flatten a PDF before sending?', a: 'Flattening stops recipients from modifying form inputs and ensures identical rendering across mobile and print viewers.' },
      { q: 'Does flattening delete entered text?', a: 'No. All filled values remain crisp and visible — they simply become non-editable.' },
      { q: 'Can I preview the flattened file immediately?', a: 'Yes. Exact output pages render right below after processing.' },
    ],
    related: ['sign-pdf', 'redact-pdf', 'metadata-editor', 'repair-pdf'],
  },
  'compare-pdfs': {
    headline: 'Compare PDFs',
    title: 'Compare Two PDFs Side by Side Free | Paperline',
    description:
      'Compare two versions of any PDF line by line to spot added, removed, and changed text instantly. Private browser diffing with zero signup.',
    keywords: 'compare pdfs online free, pdf diff tool, spot changes between pdf versions',
    highlights: ['Line-by-Line Diff', 'Color-Coded Changes', 'Zero Uploads', 'Instant Results'],
    howTo: [
      { name: 'Load Version A & Version B', text: 'Upload two PDFs or paste raw text directly into both columns.' },
      { name: 'Run comparison', text: 'Paperline highlights removed lines in red and added lines in green.' },
      { name: 'Review every edit', text: 'Spot contract, clause, or number changes quickly with zero server uploads.' },
    ],
    faqs: [
      { q: 'Can I compare contracts privately?', a: 'Yes. Text extraction and diff calculation run completely locally inside your browser.' },
      { q: 'Can I paste text instead of uploading PDFs?', a: 'Yes. Both text areas accept pasted drafts, emails, or Word text too.' },
      { q: 'Is there a version limit?', a: 'No. Compare as many document revisions as you need for free.' },
    ],
    related: ['pdf-to-text', 'edit-pdf', 'ai-assistant', 'metadata-editor'],
  },
  'grayscale-pdf': {
    headline: 'Grayscale PDF',
    title: 'Convert PDF to Grayscale (B&W) Free | Paperline',
    description:
      'Turn color PDFs into sharp black-and-white print-ready documents to save ink and shrink file size. Runs privately in your browser with zero signup.',
    keywords: 'grayscale pdf free, convert pdf to black and white, ink saver pdf print',
    highlights: ['Ink-Saver Contrast', 'Smaller File Size', 'Exact B&W Preview', 'Free Forever'],
    howTo: [
      { name: 'Upload a color PDF', text: 'Pick any report, brochure, or slide deck.' },
      { name: 'Convert to crisp grayscale', text: 'Paperline applies luminance conversion with balanced contrast boost for readability.' },
      { name: 'Preview & print', text: 'Verify the exact monochrome output pages before downloading.' },
    ],
    faqs: [
      { q: 'Does grayscale make text hard to read?', a: 'No. Slight contrast tuning keeps dark text crisp and backgrounds bright white for clean printing.' },
      { q: 'Does converting to grayscale reduce PDF size?', a: 'Yes. Removing color channels often shrinks image-heavy PDFs significantly.' },
      { q: 'Can I combine grayscale with blank page removal?', a: 'Yes. Use the Ink-Saver Print Ready preset inside AI Workflow Builder.' },
    ],
    related: ['compress-pdf', 'contact-sheet', 'remove-blank-pages', 'ai-workflow'],
  },
  'repair-pdf': {
    headline: 'Repair / Rewrite PDF',
    title: 'Repair & Normalize Corrupted PDF Free | Paperline',
    description:
      'Re-parse object tables and rebuild a clean, normalized PDF structure right in your browser. Fix stubborn formatting issues privately with no signup.',
    keywords: 'repair pdf free online, fix corrupted pdf, normalize pdf structure',
    highlights: ['Rebuilds Object Tables', 'Browser Local', 'Exact Preview', 'Zero Signup'],
    howTo: [
      { name: 'Select a problem PDF', text: 'Choose any PDF that displays strangely or fails in strict viewers.' },
      { name: 'Rewrite clean structure', text: 'Paperline parses pages leniently and writes a fresh normalized PDF table.' },
      { name: 'Verify & download', text: 'Inspect the rebuilt pages directly below before sharing.' },
    ],
    faqs: [
      { q: 'What kind of PDF errors can rewriting fix?', a: 'It cleanly rebuilds cross-reference tables, normalizes annotations, and strips broken incremental saves.' },
      { q: 'Is the original file overwritten?', a: 'Never. A fresh _repaired.pdf copy is generated for you to download.' },
      { q: 'Does it work offline in the browser?', a: 'Yes. Repairing runs completely client-side.' },
    ],
    related: ['flatten-pdf', 'metadata-editor', 'compress-pdf', 'file-inspector'],
  },
  'batch-renamer': {
    headline: 'Batch File Renamer',
    title: 'Batch File Renamer Free Online — Rules & ZIP | Paperline',
    description:
      'Rename dozens of files at once with prefix, suffix, sequential numbering, find-replace, case rules, and dates. Export renamed files as a clean ZIP.',
    keywords: 'batch file renamer free, rename multiple files online, bulk rename zip',
    highlights: ['Live Name Preview', 'Find & Replace Rules', 'Auto Numbering', 'ZIP Download'],
    howTo: [
      { name: 'Select files to rename', text: 'Drop any batch of PDFs, photos, or documents locally.' },
      { name: 'Configure naming rules', text: 'Add prefixes, suffixes, sequential counters, find/replace, or case formatting.' },
      { name: 'Download renamed ZIP', text: 'Review every new filename live, then export all files neatly packaged.' },
    ],
    faqs: [
      { q: 'Do I see new filenames before downloading?', a: 'Yes. Live side-by-side previews show every before and after filename instantly.' },
      { q: 'Are my files uploaded anywhere?', a: 'No. Renaming and ZIP packaging happen strictly inside your browser.' },
      { q: 'Can AI suggest smart filenames for a PDF?', a: 'Yes. Use AI Summarize & Rename to generate clean snake_case names from PDF content.' },
    ],
    related: ['zip-studio', 'file-inspector', 'image-optimizer', 'ai-assistant'],
  },
  'image-optimizer': {
    headline: 'Image Compressor & Resizer',
    title: 'Batch Image Compressor & Resizer Free | Paperline',
    description:
      'Compress, resize, and convert PNG, JPG, and WebP images in bulk right in your browser. See exact size savings and download as a clean ZIP.',
    keywords: 'batch image compressor free, resize images online, convert png jpg webp bulk',
    highlights: ['PNG / JPG / WebP', 'Custom Max Width', 'Quality Slider', 'ZIP Pack Export'],
    howTo: [
      { name: 'Add images in bulk', text: 'Select multiple photos, screenshots, or design exports.' },
      { name: 'Pick format, width & quality', text: 'Dial in output quality and max width to balance sharpness and file size.' },
      { name: 'Download optimized ZIP', text: 'Save every compressed image in one clean bundle.' },
    ],
    faqs: [
      { q: 'Can I convert screenshots to WebP for faster websites?', a: 'Yes. Selecting WebP typically cuts PNG/JPG sizes by 40–75% with sharp visuals.' },
      { q: 'Are images uploaded to an external server?', a: 'No. All resizing and compression execute locally on HTML5 Canvas.' },
      { q: 'Want to turn optimized images into a PDF?', a: 'Open Images to PDF to combine them cleanly into A4, Letter, or Fit pages.' },
    ],
    related: ['images-to-pdf', 'pdf-to-images', 'zip-studio', 'batch-renamer'],
  },
  'qr-generator': {
    headline: 'QR Code Studio',
    title: 'Free QR Code Generator — SVG & PNG | Paperline',
    description:
      'Create crisp, scannable QR codes for URLs, Wi-Fi, email, or text. Customize colors and download print-ready SVG or PNG files with zero signup.',
    keywords: 'free qr code generator, qr code svg png download, custom color qr maker',
    highlights: ['Vector SVG + PNG', 'Custom Colors', 'No Expiration', 'Zero Tracking Redirects'],
    howTo: [
      { name: 'Type your link or text', text: 'Enter any website URL, contact snippet, or message.' },
      { name: 'Style colors & size', text: 'Adjust foreground, background, and output resolution while previewing live.' },
      { name: 'Download SVG or PNG', text: 'Save a permanent QR code with zero redirect links ready for PDFs or print.' },
    ],
    faqs: [
      { q: 'Do generated QR codes ever expire?', a: 'Never. They encode your exact text or URL directly with zero third-party redirect servers.' },
      { q: 'Which format is best for printing?', a: 'SVG stays infinitely sharp at any size on posters, flyers, and business cards.' },
      { q: 'Can I place the QR code onto a PDF?', a: 'Yes. Download PNG and insert it onto any page using Edit PDF Studio.' },
    ],
    related: ['edit-pdf', 'image-optimizer', 'images-to-pdf', 'invoice-generator'],
  },
  'zip-studio': {
    headline: 'ZIP Archive Studio',
    title: 'ZIP Archive Creator & Extractor Free | Paperline',
    description:
      'Create compressed ZIP archives from multiple files or inspect and extract files inside any existing ZIP right in your browser. Zero uploads.',
    keywords: 'zip extractor online free, create zip file browser, open zip archive privately',
    highlights: ['Create & Extract', 'Browse Contents', 'Private Browser Engine', 'Zero Signup'],
    howTo: [
      { name: 'Pick files or open a ZIP', text: 'Select multiple files to zip together or choose an existing .zip archive.' },
      { name: 'Inspect archive contents', text: 'View every filename and size neatly inside the browser.' },
      { name: 'Download archive or files', text: 'Export your new ZIP pack or save extracted files individually.' },
    ],
    faqs: [
      { q: 'Are my archive contents uploaded anywhere?', a: 'No. JSZip compresses and unpacks everything inside your local browser memory.' },
      { q: 'Can I extract just one file from a large ZIP?', a: 'Yes. Click any single entry inside the inspector list to download it directly.' },
      { q: 'Does it work with PDFs, images, and spreadsheets?', a: 'Yes. Any file type can be archived or extracted cleanly.' },
    ],
    related: ['batch-renamer', 'file-inspector', 'split-pdf', 'pdf-to-images'],
  },
  'file-inspector': {
    headline: 'File & Duplicate Inspector',
    title: 'File Hash (SHA-256) & Duplicate Finder | Paperline',
    description:
      'Compute cryptographic SHA-256 hashes, spot exact duplicate files instantly, and inspect MIME types and byte sizes locally with zero uploads.',
    keywords: 'sha256 checksum online free, find duplicate files browser, file hash inspector',
    highlights: ['SHA-256 Hashing', 'Exact Duplicate Detection', 'MIME & Size Audit', '100% Local'],
    howTo: [
      { name: 'Select files to inspect', text: 'Pick multiple files from any folder directly in your browser.' },
      { name: 'Compute hashes locally', text: 'Paperline runs Web Crypto SHA-256 locally to fingerprint every byte.' },
      { name: 'Spot duplicates fast', text: 'Identical files are automatically highlighted even if they have different filenames.' },
    ],
    faqs: [
      { q: 'Can this detect duplicates even after renaming?', a: 'Yes. Matching SHA-256 fingerprints catch exact duplicates regardless of filename.' },
      { q: 'How private is hashing sensitive files?', a: 'Completely private — files are read strictly via local browser Web Crypto APIs.' },
      { q: 'Can I verify downloads against a published checksum?', a: 'Yes. Compare the displayed SHA-256 hex digest directly with the publisher hash.' },
    ],
    related: ['zip-studio', 'batch-renamer', 'metadata-editor', 'repair-pdf'],
  },
  'ai-assistant': {
    headline: 'AI Summarize & Rename',
    title: 'AI PDF Summarizer, Translator & Rename | Paperline',
    description:
      'Summarize PDFs, extract dates and totals, proofread wording, translate documents, and suggest clean filenames fast with zero signup.',
    keywords: 'ai pdf summarizer free, translate pdf ai, extract entities pdf, ai rename pdf',
    highlights: ['Fast Flash-Lite AI', 'Smart Caching', '6 One-Click Actions', 'Zero Signup'],
    howTo: [
      { name: 'Upload your PDF locally', text: 'Paperline extracts text inside your browser first for instant speed.' },
      { name: 'Choose an AI action', text: 'Pick Summarize, Suggest Filenames, Extract Entities, Rewrite, Proofread, Translate, or Q&A.' },
      { name: 'Copy or act on results', text: 'Copy clean insights immediately or ask follow-up questions about your document.' },
    ],
    faqs: [
      { q: 'Why is the AI response so fast?', a: 'Extracted PDF text is cached locally and processed with a lightweight fast model plus repeat-query caching.' },
      { q: 'Is the entire PDF file uploaded?', a: 'No. Only selectable text is sent on demand when you click an AI button.' },
      { q: 'Can I translate PDF text into another language?', a: 'Yes. Enter any target language to translate cleanly while preserving numbers and structure.' },
    ],
    related: ['ai-workflow', 'edit-pdf', 'pdf-to-text', 'compare-pdfs'],
  },
};
