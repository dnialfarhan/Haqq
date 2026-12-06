export type WaqafType = 'repeat' | 'continue'

export interface WaqafSpan {
  /** 1-based start word index within the ayah */
  startWord: number
  /** 1-based end word index within the ayah (inclusive) */
  endWord: number
  /**
   * 'repeat' (Green): Stop at the end of the green span, repeat from the start of the green span.
   * 'continue' (Red/Pink): Stop on the red/pink span and continue from the next word.
   */
  type: WaqafType
}

/**
 * Curated Panduan Waqaf & Ibtida' spans following the Malaysian KDN / Syamil guide.
 * Word indices are 1-based against the Quran.com Uthmani word sequence (excluding the ayah end marker).
 */
export const CURATED_WAQAF_SPANS: Record<string, WaqafSpan[]> = {
  // Al-Baqarah (Page 3 — 2:6 to 2:16, matching Syamil Waqaf & Ibtida')
  '2:6': [
    { startWord: 6, endWord: 9, type: 'repeat' },
  ],
  '2:7': [
    { startWord: 7, endWord: 9, type: 'repeat' },
  ],
  '2:9': [
    { startWord: 1, endWord: 1, type: 'continue' },
    { startWord: 7, endWord: 10, type: 'repeat' },
  ],
  '2:10': [
    { startWord: 1, endWord: 3, type: 'repeat' },
    { startWord: 7, endWord: 9, type: 'repeat' },
  ],
  '2:11': [
    { startWord: 7, endWord: 8, type: 'continue' },
  ],
  '2:12': [
    { startWord: 1, endWord: 4, type: 'continue' },
  ],
  '2:13': [
    { startWord: 7, endWord: 10, type: 'continue' },
    { startWord: 11, endWord: 14, type: 'continue' },
  ],
  '2:14': [
    { startWord: 11, endWord: 11, type: 'continue' },
    { startWord: 13, endWord: 15, type: 'repeat' },
  ],
  '2:16': [
    { startWord: 6, endWord: 7, type: 'continue' },
  ],
  // Al-Baqarah — Ayat Kursi (2:255) & key long ayahs
  '2:255': [
    { startWord: 8, endWord: 12, type: 'continue' },
    { startWord: 13, endWord: 19, type: 'repeat' },
    { startWord: 20, endWord: 27, type: 'continue' },
    { startWord: 28, endWord: 34, type: 'repeat' },
    { startWord: 35, endWord: 41, type: 'continue' },
    { startWord: 42, endWord: 47, type: 'repeat' },
  ],
  '2:286': [
    { startWord: 6, endWord: 12, type: 'continue' },
    { startWord: 13, endWord: 19, type: 'repeat' },
    { startWord: 20, endWord: 27, type: 'continue' },
    { startWord: 28, endWord: 35, type: 'repeat' },
    { startWord: 36, endWord: 43, type: 'continue' },
  ],
  // Al-Kahfi key long ayahs
  '18:10': [
    { startWord: 5, endWord: 10, type: 'repeat' },
  ],
  // Yasin key long ayahs
  '36:12': [
    { startWord: 1, endWord: 5, type: 'continue' },
    { startWord: 6, endWord: 11, type: 'repeat' },
  ],
  '36:40': [
    { startWord: 1, endWord: 6, type: 'continue' },
    { startWord: 7, endWord: 11, type: 'repeat' },
  ],
}

// Uthmani inline Waqaf symbols embedded in Rasm Uthmani text
const UTHMANI_WAQAF_MARKS = /[ۖۗۚۘ]/

/**
 * Returns curated Waqaf & Ibtida' spans for a verse, or derives helpful pause markers
 * from embedded Uthmani waqaf signs (ۖ ۗ ۚ ۘ) on long ayahs (>= 16 words).
 */
export function getWaqafSpansForWords(verseKey: string, plainWords: string[]): WaqafSpan[] {
  const curated = CURATED_WAQAF_SPANS[verseKey]
  if (curated) return curated

  if (plainWords.length < 16) return []

  const spans: WaqafSpan[] = []
  plainWords.forEach((word, idx) => {
    if (UTHMANI_WAQAF_MARKS.test(word) && idx < plainWords.length - 2) {
      const pos = idx + 1
      // Alternate or mark pause word clearly: 'continue' when stopping at a clear waqaf sign
      spans.push({
        startWord: pos,
        endWord: pos,
        type: word.includes('ۖ') || word.includes('ۘ') ? 'continue' : 'repeat',
      })
    }
  })
  return spans
}

export function getWaqafTypeAtWord(spans: WaqafSpan[], wordPos: number): WaqafType | null {
  for (const span of spans) {
    if (wordPos >= span.startWord && wordPos <= span.endWord) {
      return span.type
    }
  }
  return null
}
