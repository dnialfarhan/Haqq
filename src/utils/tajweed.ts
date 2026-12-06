import { getWaqafSpansForWords, getWaqafTypeAtWord, type WaqafType } from '../data/waqafIbtida'

const COMBINING_ONLY_RE = /^[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08F0-\u08F3]+$/

/**
 * Normalizes Quranic Arabic characters so they render cleanly with KFGQPC Uthmanic Script HAFS:
 * - U+0672 (ٲ) -> U+0670 (ٰ Dagger Alif)
 * - U+066E (ٮ) -> U+0649 (ى Alif Maqsurah)
 * - U+06DF (۟), U+06EA (۪), U+06EB (۫) -> U+0652 (ْ Sukun/Silent zero, replaces dotted-circle placeholders)
 * - U+06ED (ۭ) after tanwin (ً ٌ ٍ) -> stripped (Quran.com sequential tanwin marker)
 * - U+06ED (ۭ) otherwise (e.g. kasrah + small low meem Iqlab) -> U+06E2 (ۢ Small High Meem)
 * - U+06E3 (ۣ Small Low Seen) -> U+06DC (ۜ Small High Seen)
 */
export function normalizeHafsChars(text: string): string {
  return text
    .replace(/\u0672/g, '\u0670')
    .replace(/\u066E/g, '\u0649')
    .replace(/[\u06DF\u06EA\u06EB]/g, '\u0652')
    .replace(/([\u064B-\u064D])\u06ED/g, '$1')
    .replace(/\u06ED/g, '\u06E2')
    .replace(/\u06E3/g, '\u06DC')
}

/**
 * Attaches standalone Quranic pause & sajdah marks (ۖ ۗ ۘ ۙ ۚ ۛ ۜ ۩) to the preceding word and
 * Rub el Hizb (۞) to the following word using ZWNJ/NBSP so word splitting stays aligned
 * with Quran.com word-by-word audio & tajweed tokens and marks never orphan-wrap.
 */
export function attachQuranicMarks(text: string): string {
  return text
    .replace(/\s+([\u06D6-\u06DC\u06E9])/g, '\u200C$1')
    .replace(/(\u06DE)\s+/g, '$1\u00A0')
    .trim()
}

/**
 * Normalizes Quran.com `text_uthmani_tajweed` so it renders cleanly with KFGQPC Uthmanic Script HAFS:
 * 1. Normalizes unsupported glyphs (`normalizeHafsChars`).
 * 2. Keeps standalone pause marks & Rub el Hizb attached to adjacent word tokens.
 * 3. Merges combining-mark-only `<tajweed>` tags with their preceding base letter so HarfBuzz
 *    never isolates a standalone diacritic inside an inline span.
 */
export function normalizeTajweedHtml(rawHtml: string): string {
  let html = attachQuranicMarks(normalizeHafsChars(rawHtml))

  // Repair malformed Quran.com tags missing their opening `<tajweed ...` (e.g. Surah 32:3)
  html = html.replace(
    /(<\/tajweed>|[\u0600-\u06FF\s])>([^<>]+)<\/tajweed>/gi,
    '$1<tajweed class=madda_normal>$2</tajweed>',
  )

  // Merge `<tajweed class=prev>BASE</tajweed><tajweed class=cur>DIACRITICS</tajweed>`
  html = html.replace(
    /<tajweed\s+class=([^>\s]+)>([^<]+)<\/tajweed><tajweed\s+class=([^>\s]+)>([^<]+)<\/tajweed>/gi,
    (full, _c1, inner1: string, c2: string, inner2: string) => {
      if (COMBINING_ONLY_RE.test(inner2)) {
        return `<tajweed class=${c2}>${inner1}${inner2}</tajweed>`
      }
      return full
    },
  )

  // Merge `BASE<tajweed class=cur>DIACRITICS</tajweed>` where BASE is a single Arabic letter + optional marks
  html = html.replace(
    /([\u0621-\u064A\u066E-\u06D3][\u064B-\u065F\u0670]*)<tajweed\s+class=([^>\s]+)>([^<]+)<\/tajweed>/gi,
    (full, base: string, cls: string, inner: string) => {
      if (COMBINING_ONLY_RE.test(inner)) {
        return `<tajweed class=${cls}>${base}${inner}</tajweed>`
      }
      return full
    },
  )

  // Move any remaining leading combining marks out of `<tajweed>` so they stay attached to the preceding base letter
  html = html.replace(
    /<tajweed\s+class=([^>\s]+)>([\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08F0-\u08F3]+)([^<]*)<\/tajweed>/gi,
    (_full, cls: string, leadingMarks: string, rest: string) =>
      rest ? `${leadingMarks}<tajweed class=${cls}>${rest}</tajweed>` : leadingMarks,
  )

  return html
}

/**
 * Splits an HTML snippet (like `text_uthmani_tajweed`) on ASCII whitespace while keeping
 * `\u00A0` (NBSP after ۞) intact and properly balancing `<tajweed>` tags across word boundaries.
 */
export function splitTajweedHtmlWords(tajweedHtml: string): string[] {
  const cleaned = normalizeTajweedHtml(
    tajweedHtml.replace(/<span\s+class=["']?end["']?[^>]*>[\s\S]*?<\/span>/gi, '').trim(),
  )

  if (!cleaned) return []

  const words: string[] = []
  let current = ''
  const openTags: string[] = []
  let i = 0

  while (i < cleaned.length) {
    const ch = cleaned[i]
    if (ch === '<') {
      const closeIdx = cleaned.indexOf('>', i)
      if (closeIdx === -1) {
        current += cleaned.slice(i)
        break
      }
      const tag = cleaned.slice(i, closeIdx + 1)
      if (/^<tajweed\b/i.test(tag)) {
        openTags.push(tag)
      } else if (/^<\/tajweed>/i.test(tag)) {
        openTags.pop()
      }
      current += tag
      i = closeIdx + 1
    } else if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      if (current.length > 0) {
        if (openTags.length > 0) {
          current += '</tajweed>'.repeat(openTags.length)
        }
        words.push(normalizeTajweedHtml(current))
        current = openTags.join('')
      }
      i += 1
    } else {
      current += ch
      i += 1
    }
  }

  if (current.length > 0 && current !== openTags.join('')) {
    if (openTags.length > 0) {
      current += '</tajweed>'.repeat(openTags.length)
    }
    words.push(normalizeTajweedHtml(current))
  }

  return words
}

/**
 * Converts a Western number to Arabic-Indic digits (e.g. 12 -> ١٢).
 */
export function toArabicIndic(num: number): string {
  const digits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩']
  return String(num)
    .split('')
    .map((d) => digits[Number(d)] ?? d)
    .join('')
}

/**
 * Removes HTML tags and `<sup foot_note=...>...</sup>` footnotes from translations.
 */
export function cleanTranslationHtml(raw: string): string {
  return raw
    .replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export interface RenderedWordToken {
  position: number
  plainText: string
  html: string
}

export interface RenderedWordSegment {
  type: WaqafType | null
  words: RenderedWordToken[]
}

/**
 * Groups an ayah's words into contiguous Waqaf & Ibtida' segments so highlights
 * render as continuous ribbons while keeping every word individually clickable.
 */
export function buildAyahSegments(
  verseKey: string,
  plainArabic: string,
  tajweedHtml: string | undefined,
  tajweedEnabled: boolean,
  waqafEnabled: boolean,
): RenderedWordSegment[] {
  const normalizedPlain = attachQuranicMarks(normalizeHafsChars(plainArabic))
  const plainWords = normalizedPlain.split(/[ \t\r\n]+/).filter(Boolean)
  const tajweedWords = tajweedHtml ? splitTajweedHtmlWords(tajweedHtml) : []

  // Only use tajweed word tokens if the word count matches plain words
  const useTajweed = tajweedEnabled && tajweedWords.length === plainWords.length
  const sourceWords = useTajweed ? tajweedWords : plainWords

  const spans = waqafEnabled ? getWaqafSpansForWords(verseKey, plainWords) : []

  const segments: RenderedWordSegment[] = []
  sourceWords.forEach((wordHtml, idx) => {
    const wordPos = idx + 1
    const wType = waqafEnabled ? getWaqafTypeAtWord(spans, wordPos) : null
    const token: RenderedWordToken = {
      position: wordPos,
      plainText: plainWords[idx] ?? wordHtml,
      html: wordHtml,
    }
    const prev = segments[segments.length - 1]
    if (prev && prev.type === wType) {
      prev.words.push(token)
    } else {
      segments.push({ type: wType, words: [token] })
    }
  })

  return segments
}
