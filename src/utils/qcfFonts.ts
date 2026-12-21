/**
 * Per-page Mushaf fonts (King Fahd Complex QCF), as used by Quran.com.
 *
 * Each of the 604 Madani pages has its own font in which every word is a single glyph, and
 * the glyphs are drawn so every printed line comes out the same width. Words are rendered by
 * their `code_v2` character from the Quran.com API.
 *  - v2: plain text, coloured by CSS.
 *  - v4 (COLR): the same glyphs with tajweed colours built into the font. Its palette 0 is
 *    for light backgrounds (black text); palette 1 is for dark ones (white text, brighter
 *    tajweed colours), selected with a per-font @font-palette-values rule.
 */

const FONT_HOST = 'https://verses.quran.foundation/fonts/quran/hafs'

export type QcfVariant = 'v2' | 'v4'

const loads = new Map<string, Promise<boolean>>()

export function qcfFontFamily(page: number, variant: QcfVariant): string {
  return `qcf-${variant}-p${page}`
}

function fontUrl(page: number, variant: QcfVariant): string {
  return variant === 'v4'
    ? `${FONT_HOST}/v4/colrv1/woff2/p${page}.woff2`
    : `${FONT_HOST}/v2/woff2/p${page}.woff2`
}

/** Name of the dark-background palette for a page's tajweed (v4) font. */
export function qcfDarkPalette(page: number): string {
  return `--qcf-dark-v4-p${page}`
}

let paletteSheet: CSSStyleSheet | null = null
function registerDarkPalette(page: number, family: string) {
  if (!paletteSheet) {
    const el = document.createElement('style')
    el.dataset.qcfPalettes = ''
    document.head.appendChild(el)
    paletteSheet = el.sheet
  }
  try {
    paletteSheet?.insertRule(
      `@font-palette-values ${qcfDarkPalette(page)} { font-family: '${family}'; base-palette: 1; }`,
      paletteSheet.cssRules.length,
    )
  } catch {
    // Browsers without font-palette support keep the default palette
  }
}

/** Loads a page's font once; resolves false if it can't be loaded (offline, blocked). */
export function loadQcfFont(page: number, variant: QcfVariant): Promise<boolean> {
  if (page < 1 || page > 604 || typeof FontFace === 'undefined') return Promise.resolve(false)
  const family = qcfFontFamily(page, variant)
  const existing = loads.get(family)
  if (existing) return existing

  const face = new FontFace(family, `url(${fontUrl(page, variant)}) format('woff2')`, {
    display: 'block',
  })
  const promise = face
    .load()
    .then((loaded) => {
      document.fonts.add(loaded)
      if (variant === 'v4') registerDarkPalette(page, family)
      return true
    })
    .catch(() => {
      loads.delete(family) // allow a retry later, e.g. after coming back online
      return false
    })
  loads.set(family, promise)
  return promise
}

/** Warms the fonts for the pages either side so turning a page is instant. */
export function prefetchNeighbourFonts(page: number, variant: QcfVariant): void {
  for (const p of [page + 1, page - 1]) void loadQcfFont(p, variant)
}
