import type {
  AyahData,
  MushafLine,
  MushafPageData,
  MushafWord,
  SurahMeta,
} from '../types/quran'
import { cleanTranslationHtml, normalizeHafsChars, splitTajweedHtmlWords } from '../utils/tajweed'
import { idbCountByPrefix, idbGet, idbSet } from '../utils/offlineDb'

const CACHE_PREFIX = 'haqq_qul_v5_'

// QUL / Quran.com v4 resource IDs:
// 39 = Abdullah Muhammad Basmeih (Malay)
// 20 = Saheeh International (English)
const MALAY_TRANSLATION_ID = 39
const ENGLISH_TRANSLATION_ID = 20

async function readCached<T>(key: string): Promise<T | null> {
  const fromIdb = await idbGet<T>(key)
  if (fromIdb !== null) return fromIdb
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as T
    void idbSet(key, parsed)
    return parsed
  } catch {
    return null
  }
}

async function writeCached(key: string, value: unknown): Promise<void> {
  await idbSet(key, value)
}

export async function fetchSurahList(): Promise<SurahMeta[]> {
  const cacheKey = `${CACHE_PREFIX}chapters_v2`
  const cached = await readCached<SurahMeta[]>(cacheKey)
  if (cached && cached.length > 0) {
    return cached
  }

  const [msRes, enRes] = await Promise.all([
    fetch('https://api.quran.com/api/v4/chapters?language=ms'),
    fetch('https://api.quran.com/api/v4/chapters?language=en'),
  ])
  if (!msRes.ok) throw new Error('Failed to load surah list')
  const msJson = await msRes.json()
  const enJson = enRes.ok ? await enRes.json() : { chapters: [] }
  const enById = new Map<number, string>(
    (enJson.chapters || []).map((c: any) => [c.id, c.translated_name?.name || c.name_simple]),
  )

  const chapters: SurahMeta[] = (msJson.chapters || []).map((c: any) => ({
    id: c.id,
    nameSimple: c.name_simple,
    nameArabic: c.name_arabic,
    nameMalay: c.translated_name?.name || c.name_simple,
    nameEnglish: enById.get(c.id) || c.name_simple,
    revelationPlace: c.revelation_place === 'makkah' ? 'Makkiyah' : 'Madaniyah',
    versesCount: c.verses_count,
    bismillahPre: Boolean(c.bismillah_pre),
  }))

  await writeCached(cacheKey, chapters)
  return chapters
}

export async function fetchSurahAyahs(surahId: number): Promise<AyahData[]> {
  const cacheKey = `${CACHE_PREFIX}surah_${surahId}`
  const cached = await readCached<AyahData[]>(cacheKey)
  if (cached && cached.length > 0) {
    return cached
  }

  const [uthmaniRes, tajweedRes, msRes, enRes] = await Promise.all([
    fetch(`https://api.quran.com/api/v4/quran/verses/uthmani?chapter_number=${surahId}`),
    fetch(`https://api.quran.com/api/v4/quran/verses/uthmani_tajweed?chapter_number=${surahId}`),
    fetch(`https://api.quran.com/api/v4/quran/translations/${MALAY_TRANSLATION_ID}?chapter_number=${surahId}`),
    fetch(`https://api.quran.com/api/v4/quran/translations/${ENGLISH_TRANSLATION_ID}?chapter_number=${surahId}`),
  ])

  if (!uthmaniRes.ok || !msRes.ok || !enRes.ok) {
    throw new Error(`Failed to load Surah ${surahId}`)
  }

  const [uthmaniJson, tajweedJson, msJson, enJson] = await Promise.all([
    uthmaniRes.json(),
    tajweedRes.ok ? tajweedRes.json() : Promise.resolve({ verses: [] }),
    msRes.json(),
    enRes.json(),
  ])

  const verses = uthmaniJson.verses || []
  const tajweedVerses = tajweedJson.verses || []
  const msTranslations = msJson.translations || []
  const enTranslations = enJson.translations || []

  const ayahs: AyahData[] = verses.map((v: any, idx: number) => ({
    number: idx + 1,
    verseKey: v.verse_key,
    arabic: (v.text_uthmani || '').trim(),
    tajweedHtml: tajweedVerses[idx]?.text_uthmani_tajweed || undefined,
    malay: cleanTranslationHtml(msTranslations[idx]?.text || ''),
    english: cleanTranslationHtml(enTranslations[idx]?.text || ''),
  }))

  await writeCached(cacheKey, ayahs)
  return ayahs
}

export async function fetchMushafPage(pageNumber: number): Promise<MushafPageData> {
  const clamped = Math.min(604, Math.max(1, pageNumber))
  const cacheKey = `${CACHE_PREFIX}page_${clamped}`
  const cached = await readCached<MushafPageData>(cacheKey)
  // Pages cached before per-page glyph codes were added are fetched again once.
  if (cached && cached.lines && cached.lines.length > 0 && cached.lines[0].words[0]?.codeV2) {
    return cached
  }

  const url =
    `https://api.quran.com/api/v4/verses/by_page/${clamped}` +
    `?words=true&word_fields=text_uthmani,line_number,code_v2` +
    `&translations=${MALAY_TRANSLATION_ID},${ENGLISH_TRANSLATION_ID}` +
    `&fields=text_uthmani_tajweed,juz_number,page_number&per_page=50`

  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`Failed to load Mushaf page ${clamped}`)
  }

  const json = await res.json()
  const rawVerses: any[] = json.verses || []

  const lineMap = new Map<number, MushafWord[]>()
  const surahStartByLine = new Map<number, number>()
  const surahIdSet = new Set<number>()
  const verses: AyahData[] = []

  for (const v of rawVerses) {
    const verseKey: string = v.verse_key
    const [surahStr, ayahStr] = verseKey.split(':')
    const surahId = Number(surahStr)
    const ayahNumber = Number(ayahStr)
    surahIdSet.add(surahId)

    const translations: any[] = v.translations || []
    const msObj = translations.find((t) => t.resource_id === MALAY_TRANSLATION_ID)
    const enObj = translations.find((t) => t.resource_id === ENGLISH_TRANSLATION_ID)

    const rawWords: any[] = v.words || []
    const nonEndWords = rawWords.filter((w) => w.char_type_name !== 'end')
    const tajweedTokens = v.text_uthmani_tajweed
      ? splitTajweedHtmlWords(v.text_uthmani_tajweed)
      : []

    const plainArabic = nonEndWords
      .map((w) => normalizeHafsChars(w.text_uthmani || w.text || ''))
      .join(' ')
      .trim()

    verses.push({
      number: ayahNumber,
      verseKey,
      arabic: plainArabic,
      tajweedHtml: v.text_uthmani_tajweed || undefined,
      malay: cleanTranslationHtml(msObj?.text || ''),
      english: cleanTranslationHtml(enObj?.text || ''),
      pageNumber: v.page_number,
      juzNumber: v.juz_number,
    })

    let nonEndIdx = 0
    for (const w of rawWords) {
      const lineNo = Number(w.line_number) || 1
      const isEnd = w.char_type_name === 'end'

      if (ayahNumber === 1 && !surahStartByLine.has(lineNo) && nonEndIdx === 0) {
        surahStartByLine.set(lineNo, surahId)
      }

      const token =
        !isEnd && tajweedTokens.length === nonEndWords.length
          ? tajweedTokens[nonEndIdx]
          : undefined

      if (!isEnd) nonEndIdx += 1

      const mushafWord: MushafWord = {
        id: w.id,
        position: w.position,
        lineNumber: lineNo,
        textUthmani: normalizeHafsChars(w.text_uthmani || w.text || ''),
        codeV2: typeof w.code_v2 === 'string' && w.code_v2 ? w.code_v2 : undefined,
        tajweedHtml: token,
        isEnd,
        verseKey,
        surahId,
        ayahNumber,
      }

      const list = lineMap.get(lineNo) || []
      list.push(mushafWord)
      lineMap.set(lineNo, list)
    }
  }

  const lines: MushafLine[] = Array.from(lineMap.entries())
    .sort(([a], [b]) => a - b)
    .map(([lineNumber, words]) => ({
      lineNumber,
      surahStartId: surahStartByLine.get(lineNumber),
      words,
    }))

  const pageData: MushafPageData = {
    pageNumber: clamped,
    juzNumber: rawVerses[0]?.juz_number || 1,
    surahIds: Array.from(surahIdSet),
    verses,
    lines,
  }

  await writeCached(cacheKey, pageData)
  return pageData
}

export async function fetchSurahFirstPage(surahId: number): Promise<number> {
  const cacheKey = `${CACHE_PREFIX}first_page_${surahId}`
  const cached = await readCached<number>(cacheKey)
  if (typeof cached === 'number' && cached >= 1) {
    return cached
  }

  const res = await fetch(`https://api.quran.com/api/v4/chapters/${surahId}`)
  if (!res.ok) return 1
  const json = await res.json()
  const pages: number[] = json.chapter?.pages || []
  const firstPage = pages[0] || 1
  await writeCached(cacheKey, firstPage)
  return firstPage
}

export async function getOfflineSurahCount(): Promise<number> {
  return idbCountByPrefix(`${CACHE_PREFIX}surah_`)
}

export async function downloadAllSurahsForOffline(
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  const total = 114
  await fetchSurahList()
  let done = 0
  const batchSize = 4
  for (let start = 1; start <= total; start += batchSize) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    const batch: Promise<void>[] = []
    for (let id = start; id < start + batchSize && id <= total; id++) {
      batch.push(
        fetchSurahAyahs(id).then(() => {
          done += 1
          onProgress?.(done, total)
        }),
      )
    }
    await Promise.all(batch)
  }
}

export function getWordAudioUrl(verseKey: string, wordPosition: number): string {
  const [surahStr, ayahStr] = verseKey.split(':')
  const s = String(Number(surahStr)).padStart(3, '0')
  const a = String(Number(ayahStr)).padStart(3, '0')
  const p = String(wordPosition).padStart(3, '0')
  return `https://audio.qurancdn.com/wbw/${s}_${a}_${p}.mp3`
}

function normalizeAudioCdnUrl(rawUrl: string): string {
  if (!rawUrl) return ''
  if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) return rawUrl
  if (rawUrl.startsWith('//')) return `https:${rawUrl}`
  return `https://verses.quran.com/${rawUrl.replace(/^\/+/, '')}`
}

export async function fetchAyahAudioUrl(recitationId: number, verseKey: string): Promise<string> {
  // English chapter recitation (19) doesn't have Arabic single-ayah files; fall back to Alafasy (7)
  const targetId = recitationId === 19 ? 7 : recitationId
  const res = await fetch(`https://api.quran.com/api/v4/recitations/${targetId}/by_ayah/${verseKey}`)
  if (!res.ok) {
    if (targetId !== 7) {
      const fallback = await fetch(`https://api.quran.com/api/v4/recitations/7/by_ayah/${verseKey}`)
      if (fallback.ok) {
        const fbJson = await fallback.json()
        return normalizeAudioCdnUrl(fbJson.audio_files?.[0]?.url || '')
      }
    }
    throw new Error('Failed to load ayah audio')
  }
  const json = await res.json()
  return normalizeAudioCdnUrl(json.audio_files?.[0]?.url || '')
}

export async function fetchSurahAudioUrl(recitationId: number, surahId: number): Promise<string> {
  const res = await fetch(`https://api.quran.com/api/v4/chapter_recitations/${recitationId}/${surahId}`)
  if (!res.ok) throw new Error('Failed to load audio')
  const json = await res.json()
  return json.audio_file?.audio_url || ''
}
