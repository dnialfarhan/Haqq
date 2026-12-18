export interface SurahMeta {
  id: number
  nameSimple: string
  nameArabic: string
  nameMalay: string
  nameEnglish?: string
  revelationPlace: 'Makkiyah' | 'Madaniyah'
  versesCount: number
  bismillahPre?: boolean
}

export interface AyahData {
  number: number
  verseKey: string
  arabic: string
  tajweedHtml?: string
  malay: string
  english: string
  pageNumber?: number
  juzNumber?: number
}

export interface MushafWord {
  id: number
  position: number
  lineNumber: number
  textUthmani: string
  tajweedHtml?: string
  isEnd: boolean
  verseKey: string
  surahId: number
  ayahNumber: number
}

export interface MushafLine {
  lineNumber: number
  surahStartId?: number
  words: MushafWord[]
}

export interface MushafPageData {
  pageNumber: number
  juzNumber: number
  surahIds: number[]
  verses: AyahData[]
  lines: MushafLine[]
}

export type UiLang = 'en' | 'ms'

export type TranslationLang = 'ms' | 'en' | 'both' | 'off'

export type ViewMode = 'ayah' | 'mushaf'

export type ReadingTheme = 'vanilla' | 'mushaf'

export interface BookmarkItem {
  verseKey: string
  surahId: number
  ayahNumber: number
  surahName: string
  arabic: string
  malay: string
  english: string
  savedAt: number
}

export interface ReaderPreferences {
  uiLang: UiLang
  darkMode: boolean
  viewMode: ViewMode
  arabicSize: number
  translationLang: TranslationLang
  selectedQariId: string
  lastSurahId: number
  lastPageNumber: number
  tajweedEnabled: boolean
  waqafEnabled: boolean
  readingTheme: ReadingTheme
  /** Show a Latin transliteration line under each ayah (Ayat mode). */
  transliterationEnabled: boolean
  /** Keep the screen on while the reader is open (Screen Wake Lock API). */
  keepAwake: boolean
  /** Quran.com tafsir resource id. */
  tafsirId: number
}

export interface QariOption {
  id: string
  recitationId: number
  name: string
  shortName: string
  label: string
}

export const QARIS: QariOption[] = [
  { id: 'alafasy', recitationId: 7, name: 'Mishary Rashid Alafasy', shortName: 'Alafasy', label: 'Arabic · Alafasy' },
  { id: 'sudais', recitationId: 3, name: 'Abdul Rahman Al-Sudais', shortName: 'Al-Sudais', label: 'Arabic · Al-Sudais' },
  { id: 'ghamdi', recitationId: 10, name: 'Saad Al-Ghamdi', shortName: 'Al-Ghamdi', label: 'Arabic · Al-Ghamdi' },
  { id: 'husary', recitationId: 6, name: 'Mahmoud Khalil Al-Husary', shortName: 'Al-Husary', label: 'Arabic · Al-Husary' },
  { id: 'husary_muallim', recitationId: 12, name: 'Mahmoud Khalil Al-Husary (Muallim)', shortName: 'Husary Muallim', label: 'Arabic · Teaching style (Muallim)' },
  { id: 'ibrahim_walk', recitationId: 19, name: 'Ibrahim Walk (Sahih Intl)', shortName: 'Ibrahim Walk', label: 'English · Ibrahim Walk' },
]

export const BISMILLAH_TEXT = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ'

export interface RecentReadItem {
  surahId: number
  surahName: string
  ayahNumber: number
  verseKey: string
  pageNumber?: number
  viewMode: ViewMode
  updatedAt: number
}

/** Session for ayah-by-ayah repetition (memorisation / hafazan). */
export interface RepeatPlan {
  surahId: number
  fromAyah: number
  toAyah: number
  /** Times each ayah is recited before moving on. */
  perAyah: number
  /** Times the whole range is looped; 0 = loop until stopped. */
  rangeLoops: number
  /** Optional reciter override (e.g. Muallim teaching style). */
  recitationId?: number
}

export interface ReadingProgress {
  /** Daily goal in Mushaf pages; 0 = no goal. */
  goalPagesPerDay: number
  /** Distinct pages read in the current khatam. */
  khatamPages: number[]
  khatamCount: number
  khatamStartedAt: number
  /** Local date (YYYY-MM-DD) -> distinct pages read that day. */
  days: Record<string, number[]>
}
