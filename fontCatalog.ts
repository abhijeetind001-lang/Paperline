export type FontCategory = 'all' | 'sans' | 'serif' | 'mono' | 'display' | 'script';

export interface FontOption {
  id: string;
  label: string;
  category: Exclude<FontCategory, 'all'>;
  cssFamily: string;
  googleFont?: string; // Google Fonts v2 family spec (omitted for system/standard fonts)
  pdfStandard?: 'helvetica' | 'times' | 'courier';
  fallback: 'helvetica' | 'times' | 'courier';
}

export const FONT_CATEGORIES: Array<{ id: FontCategory; label: string }> = [
  { id: 'all', label: 'All Fonts' },
  { id: 'sans', label: 'Sans' },
  { id: 'serif', label: 'Serif' },
  { id: 'mono', label: 'Mono' },
  { id: 'display', label: 'Display' },
  { id: 'script', label: 'Script' },
];

export const FONT_CATALOG: FontOption[] = [
  // Classic PDF Standard Fonts (instant vector embedding)
  { id: 'helvetica', label: 'Helvetica', category: 'sans', cssFamily: 'Helvetica, Arial, sans-serif', pdfStandard: 'helvetica', fallback: 'helvetica' },
  { id: 'times', label: 'Times New Roman', category: 'serif', cssFamily: '"Times New Roman", Times, serif', pdfStandard: 'times', fallback: 'times' },
  { id: 'courier', label: 'Courier New', category: 'mono', cssFamily: '"Courier New", Courier, monospace', pdfStandard: 'courier', fallback: 'courier' },

  // Modern Sans-Serif (Google Fonts)
  { id: 'inter', label: 'Inter', category: 'sans', cssFamily: '"Inter", sans-serif', googleFont: 'Inter:ital,wght@0,400;0,700;1,400;1,700', fallback: 'helvetica' },
  { id: 'roboto', label: 'Roboto', category: 'sans', cssFamily: '"Roboto", sans-serif', googleFont: 'Roboto:ital,wght@0,400;0,700;1,400;1,700', fallback: 'helvetica' },
  { id: 'open-sans', label: 'Open Sans', category: 'sans', cssFamily: '"Open Sans", sans-serif', googleFont: 'Open+Sans:ital,wght@0,400;0,700;1,400;1,700', fallback: 'helvetica' },
  { id: 'lato', label: 'Lato', category: 'sans', cssFamily: '"Lato", sans-serif', googleFont: 'Lato:ital,wght@0,400;0,700;1,400;1,700', fallback: 'helvetica' },
  { id: 'poppins', label: 'Poppins', category: 'sans', cssFamily: '"Poppins", sans-serif', googleFont: 'Poppins:ital,wght@0,400;0,700;1,400;1,700', fallback: 'helvetica' },
  { id: 'montserrat', label: 'Montserrat', category: 'sans', cssFamily: '"Montserrat", sans-serif', googleFont: 'Montserrat:ital,wght@0,400;0,700;1,400;1,700', fallback: 'helvetica' },
  { id: 'nunito', label: 'Nunito', category: 'sans', cssFamily: '"Nunito", sans-serif', googleFont: 'Nunito:ital,wght@0,400;0,700;1,400;1,700', fallback: 'helvetica' },
  { id: 'raleway', label: 'Raleway', category: 'sans', cssFamily: '"Raleway", sans-serif', googleFont: 'Raleway:ital,wght@0,400;0,700;1,400;1,700', fallback: 'helvetica' },
  { id: 'work-sans', label: 'Work Sans', category: 'sans', cssFamily: '"Work Sans", sans-serif', googleFont: 'Work+Sans:ital,wght@0,400;0,700;1,400;1,700', fallback: 'helvetica' },
  { id: 'dm-sans', label: 'DM Sans', category: 'sans', cssFamily: '"DM Sans", sans-serif', googleFont: 'DM+Sans:ital,wght@0,400;0,700;1,400;1,700', fallback: 'helvetica' },
  { id: 'manrope', label: 'Manrope', category: 'sans', cssFamily: '"Manrope", sans-serif', googleFont: 'Manrope:wght@400;700', fallback: 'helvetica' },
  { id: 'plus-jakarta-sans', label: 'Plus Jakarta Sans', category: 'sans', cssFamily: '"Plus Jakarta Sans", sans-serif', googleFont: 'Plus+Jakarta+Sans:ital,wght@0,400;0,700;1,400;1,700', fallback: 'helvetica' },
  { id: 'rubik', label: 'Rubik', category: 'sans', cssFamily: '"Rubik", sans-serif', googleFont: 'Rubik:ital,wght@0,400;0,700;1,400;1,700', fallback: 'helvetica' },
  { id: 'ubuntu', label: 'Ubuntu', category: 'sans', cssFamily: '"Ubuntu", sans-serif', googleFont: 'Ubuntu:ital,wght@0,400;0,700;1,400;1,700', fallback: 'helvetica' },
  { id: 'outfit', label: 'Outfit', category: 'sans', cssFamily: '"Outfit", sans-serif', googleFont: 'Outfit:wght@400;700', fallback: 'helvetica' },
  { id: 'source-sans-3', label: 'Source Sans 3', category: 'sans', cssFamily: '"Source Sans 3", sans-serif', googleFont: 'Source+Sans+3:ital,wght@0,400;0,700;1,400;1,700', fallback: 'helvetica' },
  { id: 'pt-sans', label: 'PT Sans', category: 'sans', cssFamily: '"PT Sans", sans-serif', googleFont: 'PT+Sans:ital,wght@0,400;0,700;1,400;1,700', fallback: 'helvetica' },
  { id: 'space-grotesk', label: 'Space Grotesk', category: 'sans', cssFamily: '"Space Grotesk", sans-serif', googleFont: 'Space+Grotesk:wght@400;700', fallback: 'helvetica' },
  { id: 'sora', label: 'Sora', category: 'sans', cssFamily: '"Sora", sans-serif', googleFont: 'Sora:wght@400;700', fallback: 'helvetica' },
  { id: 'archivo', label: 'Archivo', category: 'sans', cssFamily: '"Archivo", sans-serif', googleFont: 'Archivo:ital,wght@0,400;0,700;1,400;1,700', fallback: 'helvetica' },
  { id: 'figtree', label: 'Figtree', category: 'sans', cssFamily: '"Figtree", sans-serif', fallback: 'helvetica' },
  { id: 'bricolage-grotesque', label: 'Bricolage Grotesque', category: 'sans', cssFamily: '"Bricolage Grotesque", sans-serif', fallback: 'helvetica' },
  { id: 'quicksand', label: 'Quicksand', category: 'sans', cssFamily: '"Quicksand", sans-serif', googleFont: 'Quicksand:wght@400;700', fallback: 'helvetica' },
  { id: 'josefin-sans', label: 'Josefin Sans', category: 'sans', cssFamily: '"Josefin Sans", sans-serif', googleFont: 'Josefin+Sans:ital,wght@0,400;0,700;1,400;1,700', fallback: 'helvetica' },
  { id: 'karla', label: 'Karla', category: 'sans', cssFamily: '"Karla", sans-serif', googleFont: 'Karla:ital,wght@0,400;0,700;1,400;1,700', fallback: 'helvetica' },

  // Editorial Serif
  { id: 'georgia', label: 'Georgia', category: 'serif', cssFamily: 'Georgia, serif', fallback: 'times' },
  { id: 'playfair-display', label: 'Playfair Display', category: 'serif', cssFamily: '"Playfair Display", serif', googleFont: 'Playfair+Display:ital,wght@0,400;0,700;1,400;1,700', fallback: 'times' },
  { id: 'merriweather', label: 'Merriweather', category: 'serif', cssFamily: '"Merriweather", serif', googleFont: 'Merriweather:ital,wght@0,400;0,700;1,400;1,700', fallback: 'times' },
  { id: 'lora', label: 'Lora', category: 'serif', cssFamily: '"Lora", serif', googleFont: 'Lora:ital,wght@0,400;0,700;1,400;1,700', fallback: 'times' },
  { id: 'libre-baskerville', label: 'Libre Baskerville', category: 'serif', cssFamily: '"Libre Baskerville", serif', googleFont: 'Libre+Baskerville:ital,wght@0,400;0,700;1,400', fallback: 'times' },
  { id: 'eb-garamond', label: 'EB Garamond', category: 'serif', cssFamily: '"EB Garamond", serif', googleFont: 'EB+Garamond:ital,wght@0,400;0,700;1,400;1,700', fallback: 'times' },
  { id: 'crimson-pro', label: 'Crimson Pro', category: 'serif', cssFamily: '"Crimson Pro", serif', googleFont: 'Crimson+Pro:ital,wght@0,400;0,700;1,400;1,700', fallback: 'times' },
  { id: 'cormorant-garamond', label: 'Cormorant Garamond', category: 'serif', cssFamily: '"Cormorant Garamond", serif', googleFont: 'Cormorant+Garamond:ital,wght@0,400;0,700;1,400;1,700', fallback: 'times' },
  { id: 'cinzel', label: 'Cinzel', category: 'serif', cssFamily: '"Cinzel", serif', googleFont: 'Cinzel:wght@400;700', fallback: 'times' },
  { id: 'pt-serif', label: 'PT Serif', category: 'serif', cssFamily: '"PT Serif", serif', googleFont: 'PT+Serif:ital,wght@0,400;0,700;1,400;1,700', fallback: 'times' },
  { id: 'source-serif-4', label: 'Source Serif 4', category: 'serif', cssFamily: '"Source Serif 4", serif', googleFont: 'Source+Serif+4:ital,wght@0,400;0,700;1,400;1,700', fallback: 'times' },
  { id: 'bitter', label: 'Bitter', category: 'serif', cssFamily: '"Bitter", serif', googleFont: 'Bitter:ital,wght@0,400;0,700;1,400;1,700', fallback: 'times' },
  { id: 'dm-serif-display', label: 'DM Serif Display', category: 'serif', cssFamily: '"DM Serif Display", serif', googleFont: 'DM+Serif+Display:ital@0;1', fallback: 'times' },

  // Monospace / Code
  { id: 'jetbrains-mono', label: 'JetBrains Mono', category: 'mono', cssFamily: '"JetBrains Mono", monospace', fallback: 'courier' },
  { id: 'fira-code', label: 'Fira Code', category: 'mono', cssFamily: '"Fira Code", monospace', googleFont: 'Fira+Code:wght@400;700', fallback: 'courier' },
  { id: 'space-mono', label: 'Space Mono', category: 'mono', cssFamily: '"Space Mono", monospace', googleFont: 'Space+Mono:ital,wght@0,400;0,700;1,400', fallback: 'courier' },
  { id: 'ibm-plex-mono', label: 'IBM Plex Mono', category: 'mono', cssFamily: '"IBM Plex Mono", monospace', googleFont: 'IBM+Plex+Mono:ital,wght@0,400;0,700;1,400', fallback: 'courier' },
  { id: 'inconsolata', label: 'Inconsolata', category: 'mono', cssFamily: '"Inconsolata", monospace', googleFont: 'Inconsolata:wght@400;700', fallback: 'courier' },
  { id: 'source-code-pro', label: 'Source Code Pro', category: 'mono', cssFamily: '"Source Code Pro", monospace', googleFont: 'Source+Code+Pro:ital,wght@0,400;0,700;1,400', fallback: 'courier' },
  { id: 'roboto-mono', label: 'Roboto Mono', category: 'mono', cssFamily: '"Roboto Mono", monospace', googleFont: 'Roboto+Mono:ital,wght@0,400;0,700;1,400', fallback: 'courier' },
  { id: 'courier-prime', label: 'Courier Prime', category: 'mono', cssFamily: '"Courier Prime", monospace', googleFont: 'Courier+Prime:ital,wght@0,400;0,700;1,400', fallback: 'courier' },

  // Bold Display & Poster
  { id: 'bebas-neue', label: 'Bebas Neue', category: 'display', cssFamily: '"Bebas Neue", sans-serif', googleFont: 'Bebas+Neue', fallback: 'helvetica' },
  { id: 'oswald', label: 'Oswald', category: 'display', cssFamily: '"Oswald", sans-serif', googleFont: 'Oswald:wght@400;700', fallback: 'helvetica' },
  { id: 'abril-fatface', label: 'Abril Fatface', category: 'display', cssFamily: '"Abril Fatface", serif', googleFont: 'Abril+Fatface', fallback: 'times' },
  { id: 'righteous', label: 'Righteous', category: 'display', cssFamily: '"Righteous", sans-serif', googleFont: 'Righteous', fallback: 'helvetica' },
  { id: 'syne', label: 'Syne', category: 'display', cssFamily: '"Syne", sans-serif', googleFont: 'Syne:wght@400;700', fallback: 'helvetica' },
  { id: 'anton', label: 'Anton', category: 'display', cssFamily: '"Anton", sans-serif', googleFont: 'Anton', fallback: 'helvetica' },
  { id: 'comfortaa', label: 'Comfortaa', category: 'display', cssFamily: '"Comfortaa", sans-serif', googleFont: 'Comfortaa:wght@400;700', fallback: 'helvetica' },
  { id: 'lobster', label: 'Lobster', category: 'display', cssFamily: '"Lobster", cursive', googleFont: 'Lobster', fallback: 'times' },

  // Script & Handwriting (also awesome for signatures!)
  { id: 'dancing-script', label: 'Dancing Script', category: 'script', cssFamily: '"Dancing Script", cursive', googleFont: 'Dancing+Script:wght@400;700', fallback: 'times' },
  { id: 'great-vibes', label: 'Great Vibes', category: 'script', cssFamily: '"Great Vibes", cursive', googleFont: 'Great+Vibes', fallback: 'times' },
  { id: 'pacifico', label: 'Pacifico', category: 'script', cssFamily: '"Pacifico", cursive', googleFont: 'Pacifico', fallback: 'times' },
  { id: 'satisfy', label: 'Satisfy', category: 'script', cssFamily: '"Satisfy", cursive', googleFont: 'Satisfy', fallback: 'times' },
  { id: 'caveat', label: 'Caveat', category: 'script', cssFamily: '"Caveat", cursive', googleFont: 'Caveat:wght@400;700', fallback: 'times' },
  { id: 'allura', label: 'Allura', category: 'script', cssFamily: '"Allura", cursive', googleFont: 'Allura', fallback: 'times' },
  { id: 'sacramento', label: 'Sacramento', category: 'script', cssFamily: '"Sacramento", cursive', googleFont: 'Sacramento', fallback: 'times' },
  { id: 'indie-flower', label: 'Indie Flower', category: 'script', cssFamily: '"Indie Flower", cursive', googleFont: 'Indie+Flower', fallback: 'times' },
  { id: 'shadows-into-light', label: 'Shadows Into Light', category: 'script', cssFamily: '"Shadows Into Light", cursive', googleFont: 'Shadows+Into+Light', fallback: 'times' },
  { id: 'permanent-marker', label: 'Permanent Marker', category: 'script', cssFamily: '"Permanent Marker", cursive', googleFont: 'Permanent+Marker', fallback: 'helvetica' },
];

const FONT_MAP = new Map<string, FontOption>(FONT_CATALOG.map((f) => [f.id, f]));
const LOADED_LINKS = new Set<string>();
const LOAD_PROMISES = new Map<string, Promise<void>>();

export function getFontOption(fontId?: string | null): FontOption {
  if (!fontId) return FONT_CATALOG[0];
  return FONT_MAP.get(fontId) ?? FONT_CATALOG[0];
}

export function getFontCssFamily(fontId?: string | null): string {
  return getFontOption(fontId).cssFamily;
}

export function isStandardPdfFont(fontId?: string | null): boolean {
  if (!fontId) return true;
  const opt = FONT_MAP.get(fontId);
  return Boolean(opt?.pdfStandard);
}

export function getStandardFallback(fontId?: string | null): 'helvetica' | 'times' | 'courier' {
  return getFontOption(fontId).fallback;
}

export async function ensureFontLoaded(fontId?: string | null, bold = false, italic = false): Promise<void> {
  if (typeof document === 'undefined' || !fontId) return;
  const opt = getFontOption(fontId);
  if (!opt.googleFont && !['figtree', 'bricolage-grotesque', 'jetbrains-mono'].includes(opt.id)) {
    return;
  }

  const key = `${opt.id}:${bold ? 700 : 400}:${italic ? 'i' : 'n'}`;
  const existing = LOAD_PROMISES.get(key);
  if (existing) return existing;

  const task = (async () => {
    if (opt.googleFont && !LOADED_LINKS.has(opt.id)) {
      LOADED_LINKS.add(opt.id);
      const href = `https://fonts.googleapis.com/css2?family=${opt.googleFont}&display=swap`;
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.dataset.paperlineFont = opt.id;
      await new Promise<void>((resolve) => {
        link.onload = () => resolve();
        link.onerror = () => resolve();
        document.head.appendChild(link);
        setTimeout(resolve, 2500);
      });
    }
    try {
      const weight = bold ? '700' : '400';
      const style = italic ? 'italic ' : '';
      await Promise.race([
        document.fonts.load(`${style}${weight} 20px ${opt.cssFamily}`),
        new Promise<void>((r) => setTimeout(r, 2000)),
      ]);
    } catch {
      // gracefully fall back if font network is blocked
    }
  })();

  LOAD_PROMISES.set(key, task);
  return task;
}

export async function ensureFontsLoaded(fontIds: Array<string | undefined | null>): Promise<void> {
  const unique = Array.from(new Set(fontIds.filter(Boolean) as string[]));
  await Promise.all(unique.map((id) => Promise.all([ensureFontLoaded(id, false, false), ensureFontLoaded(id, true, false)])));
}

let batchPreviewRequested = false;
export function loadPickerPreviewFonts(fonts: FontOption[] = FONT_CATALOG): void {
  if (typeof document === 'undefined') return;
  const missing = fonts.filter((f) => f.googleFont && !LOADED_LINKS.has(f.id));
  if (!missing.length) return;
  if (batchPreviewRequested && missing.length > 8) return;
  if (fonts === FONT_CATALOG) batchPreviewRequested = true;

  // Chunk into groups of 16 so Google Fonts URLs stay well under limits
  const chunkSize = 16;
  for (let i = 0; i < missing.length; i += chunkSize) {
    const chunk = missing.slice(i, i + chunkSize);
    chunk.forEach((f) => LOADED_LINKS.add(f.id));
    const params = chunk.map((f) => `family=${f.googleFont}`).join('&');
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?${params}&display=swap`;
    document.head.appendChild(link);
  }
}
