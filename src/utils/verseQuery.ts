import type { SurahMeta } from '../types/quran'

export interface VerseTarget {
  surah: SurahMeta
  /** Requested ayah; undefined means "start of surah". */
  ayah?: number
  /** True when an ayah was requested but exceeds the surah's verse count. */
  outOfRange: boolean
}

export interface VerseQueryResult {
  /** Direct jump target parsed from "2:33", "2 33", "baqarah 255", "2", … */
  target: VerseTarget | null
  /** Surahs whose names match the text part of the query. */
  surahMatches: SurahMeta[]
}

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\u0600-\u06ff]/g, '')

function matchesName(s: SurahMeta, raw: string): boolean {
  const q = normalize(raw)
  if (!q) return false
  return (
    normalize(s.nameSimple).includes(q) ||
    normalize(s.nameMalay).includes(q) ||
    (s.nameEnglish ? normalize(s.nameEnglish).includes(q) : false) ||
    s.nameArabic.includes(raw.trim())
  )
}

function buildTarget(surah: SurahMeta, ayah?: number): VerseTarget {
  if (ayah === undefined) return { surah, outOfRange: false }
  return { surah, ayah, outOfRange: ayah < 1 || ayah > surah.versesCount }
}

/**
 * Parse a free-form search: "2:33", "2 33", "2.33", "2", "baqarah 255",
 * "al-baqarah:255", "yasin".
 */
export function parseVerseQuery(query: string, surahs: SurahMeta[], limit = 6): VerseQueryResult {
  const q = query.trim()
  if (!q || surahs.length === 0) return { target: null, surahMatches: [] }

  // Numeric: "2", "2:33", "2 33", "2.33", "2/33"
  const numeric = q.match(/^(\d{1,3})(?:\s*[:.\s/-]\s*(\d{1,3}))?$/)
  if (numeric) {
    const surah = surahs.find((s) => s.id === Number(numeric[1]))
    if (!surah) return { target: null, surahMatches: [] }
    const ayah = numeric[2] !== undefined ? Number(numeric[2]) : undefined
    return { target: buildTarget(surah, ayah), surahMatches: [] }
  }

  // Name + optional ayah: "baqarah 255", "al-baqarah:255"
  const named = q.match(/^(.*?)[\s:.]*(\d{1,3})?$/)
  const namePart = named?.[1]?.trim() ?? q
  const ayahPart = named?.[2] !== undefined ? Number(named[2]) : undefined

  const surahMatches = surahs.filter((s) => matchesName(s, namePart))
  // Prefer exact / prefix matches first
  const nq = normalize(namePart)
  surahMatches.sort((a, b) => {
    const score = (s: SurahMeta) => {
      const n = normalize(s.nameSimple)
      if (n === nq || n === `al${nq}`) return 0
      if (n.startsWith(nq) || n.startsWith(`al${nq}`)) return 1
      return 2
    }
    return score(a) - score(b) || a.id - b.id
  })

  const target =
    ayahPart !== undefined && surahMatches.length > 0
      ? buildTarget(surahMatches[0], ayahPart)
      : null

  return { target, surahMatches: surahMatches.slice(0, limit) }
}

const TOTAL_MUSHAF_PAGES = 604

export interface PageQueryResult {
  page: number
  /** True when the user typed a page keyword ("page 50", "hal 50"), not just a bare number. */
  explicit: boolean
}

/**
 * Parse a mushaf page search: "page 50", "p50", "pg 50", "hal 50", "halaman 50",
 * "ms 50", "muka surat 50", "m/s 50", "صفحة 50", or a bare number 1–604.
 */
export function parsePageQuery(query: string): PageQueryResult | null {
  const q = query.trim().toLowerCase()
  if (!q) return null

  const keyword = q.match(
    /^(?:page|pg|p|halaman|hal|muka\s*surat|mukasurat|m\/s|ms|صفحة)\s*[.:#-]?\s*(\d{1,3})$/,
  )
  if (keyword) {
    const page = Number(keyword[1])
    return page >= 1 && page <= TOTAL_MUSHAF_PAGES ? { page, explicit: true } : null
  }

  if (/^\d{1,3}$/.test(q)) {
    const page = Number(q)
    return page >= 1 && page <= TOTAL_MUSHAF_PAGES ? { page, explicit: false } : null
  }
  return null
}
