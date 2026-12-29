export type AppView = 'home' | 'editor' | 'workflow' | 'tools' | 'tool-runner';

export type ToolCategory =
  | 'all'
  | 'organize'
  | 'convert-to'
  | 'convert-from'
  | 'edit-security'
  | 'tidy-utils';

export type ToolId =
  | 'edit-pdf'
  | 'ai-workflow'
  | 'merge-pdf'
  | 'split-pdf'
  | 'remove-pages'
  | 'extract-pages'
  | 'reorder-rotate'
  | 'compress-pdf'
  | 'remove-blank-pages'
  | 'crop-whitespace'
  | 'images-to-pdf'
  | 'text-to-pdf'
  | 'csv-to-pdf'
  | 'invoice-generator'
  | 'pdf-to-images'
  | 'pdf-to-text'
  | 'image-to-text'
  | 'pdf-to-html'
  | 'contact-sheet'
  | 'watermark-pdf'
  | 'page-numbers'
  | 'header-footer'
  | 'sign-pdf'
  | 'redact-pdf'
  | 'metadata-editor'
  | 'flatten-pdf'
  | 'compare-pdfs'
  | 'grayscale-pdf'
  | 'repair-pdf'
  | 'batch-renamer'
  | 'image-optimizer'
  | 'qr-generator'
  | 'zip-studio'
  | 'file-inspector'
  | 'ai-assistant';

export interface ToolDefinition {
  id: ToolId;
  name: string;
  shortDesc: string;
  category: Exclude<ToolCategory, 'all'>;
  actionType: 'editor' | 'workflow' | 'runner';
  badge?: string;
}

export interface CookiePreferences {
  necessary: true;
  preferences: boolean;
  workspaceHistory: boolean;
  decidedAt: string;
}

export type EditorToolMode =
  | 'select'
  | 'edit-text'
  | 'remove-space'
  | 'add-text'
  | 'draw'
  | 'highlight'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'whiteout'
  | 'redact'
  | 'signature'
  | 'image'
  | 'stamp'
  | 'note'
  | 'link'
  | 'form-text'
  | 'form-check';

export interface TextItemBox {
  id: string;
  pageIndex: number;
  text: string;
  xNorm: number; // 0..1 relative to page width (top-left origin)
  yNorm: number; // 0..1 relative to page height (top-left origin)
  wNorm: number;
  hNorm: number;
  fontSizePt: number;
  fontFamily: string;
  bold: boolean;
  italic: boolean;
  baselineOffsetNorm: number;
}

export interface TextEditOverride {
  id: string;
  pageIndex: number;
  originalText: string;
  newText: string;
  xNorm: number;
  yNorm: number;
  wNorm: number;
  hNorm: number;
  fontSizePt: number;
  fontFamily: string;
  bold: boolean;
  italic: boolean;
  color: string;
  bgColor: string;
  align: 'left' | 'center' | 'right';
}

export interface VerticalGapBand {
  id: string;
  pageIndex: number;
  yStartNorm: number;
  yEndNorm: number;
  heightNorm: number;
  heightPt: number;
  enabled: boolean;
}

export interface CropRect {
  x: number; // 0..1
  y: number; // 0..1
  w: number; // 0..1
  h: number; // 0..1
}

export interface EditorOverlayObject {
  id: string;
  pageIndex: number;
  pageId?: string;
  kind:
    | 'text'
    | 'path'
    | 'highlight'
    | 'rect'
    | 'ellipse'
    | 'line'
    | 'arrow'
    | 'whiteout'
    | 'redact'
    | 'signature'
    | 'image'
    | 'stamp'
    | 'note'
    | 'link'
    | 'form-text'
    | 'form-check';
  xNorm: number;
  yNorm: number;
  wNorm: number;
  hNorm: number;
  text?: string;
  color?: string;
  fillColor?: string;
  strokeWidth?: number;
  fontSizePt?: number;
  fontFamily?: string;
  bold?: boolean;
  italic?: boolean;
  opacity?: number;
  rotation?: number;
  points?: Array<{ x: number; y: number }>;
  imageDataUrl?: string;
  url?: string;
  fieldName?: string;
  checked?: boolean;
}

export interface PageState {
  id: string;
  sourcePageIndex: number | null; // null if blank added page
  rotation: number; // 0, 90, 180, 270
  widthPt: number;
  heightPt: number;
  deleted?: boolean;
  manualCrop?: CropRect;
  autoTrimBounds?: CropRect;
}

export type WorkflowStepType =
  | 'merge'
  | 'remove_blank_pages'
  | 'trim_margins'
  | 'collapse_gaps'
  | 'rotate'
  | 'grayscale'
  | 'compress'
  | 'watermark'
  | 'page_numbers'
  | 'header_footer'
  | 'find_replace'
  | 'flatten'
  | 'strip_metadata'
  | 'set_metadata'
  | 'extract_range'
  | 'reverse_pages';

export interface WorkflowStepConfig {
  threshold?: number;
  paddingPt?: number;
  sensitivity?: number;
  minGapPx?: number;
  keepGapPx?: number;
  degrees?: number;
  contrast?: number;
  quality?: number;
  scale?: number;
  text?: string;
  opacity?: number;
  fontSize?: number;
  angle?: number;
  color?: string;
  tiled?: boolean;
  position?: 'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-right';
  format?: string;
  startAt?: number;
  headerLeft?: string;
  headerRight?: string;
  footerLeft?: string;
  footerRight?: string;
  find?: string;
  replace?: string;
  caseSensitive?: boolean;
  title?: string;
  author?: string;
  subject?: string;
  keywords?: string;
  range?: string;
}

export interface WorkflowStep {
  id: string;
  type: WorkflowStepType;
  label: string;
  reason?: string;
  enabled: boolean;
  config: WorkflowStepConfig;
}

export interface WorkflowBlueprint {
  id: string;
  name: string;
  description: string;
  outputFilename: string;
  rationale?: string;
  steps: WorkflowStep[];
  createdAt?: string;
}

export interface WorkflowStepLog {
  stepId: string;
  label: string;
  status: 'pending' | 'running' | 'done' | 'skipped' | 'error';
  detail: string;
  beforeBytes?: number;
  afterBytes?: number;
  beforePages?: number;
  afterPages?: number;
  durationMs?: number;
}
