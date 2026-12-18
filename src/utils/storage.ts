import {
  QARIS,
  type BookmarkItem,
  type ReaderPreferences,
  type RecentReadItem,
} from '../types/quran'

const PREFS_KEY = 'haqq_prefs_v1'
const BOOKMARKS_KEY = 'haqq_bookmarks_v1'
const RECENT_KEY = 'haqq_recent_v1'
export const RECENT_MAX = 5

export function loadPreferences(): ReaderPreferences {
  const systemPrefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches

  const defaults: ReaderPreferences = {
    uiLang: 'en',
    darkMode: Boolean(systemPrefersDark),
    viewMode: 'ayah',
    arabicSize: 30,
    translationLang: 'en',
    selectedQariId: QARIS[0].id,
    lastSurahId: 1,
    lastPageNumber: 1,
    tajweedEnabled: true,
    waqafEnabled: true,
    readingTheme: 'vanilla',
    transliterationEnabled: false,
    keepAwake: true,
    tafsirId: 169,
  }

  try {
    const raw = localStorage.getItem(PREFS_KEY)
    if (!raw) return defaults
    const parsed = JSON.parse(raw) as Partial<ReaderPreferences>
    return {
      uiLang: parsed.uiLang === 'ms' ? 'ms' : defaults.uiLang,
      darkMode: typeof parsed.darkMode === 'boolean' ? parsed.darkMode : defaults.darkMode,
      viewMode: parsed.viewMode === 'mushaf' ? 'mushaf' : 'ayah',
      arabicSize:
        typeof parsed.arabicSize === 'number'
          ? Math.min(44, Math.max(22, parsed.arabicSize))
          : defaults.arabicSize,
      translationLang:
        parsed.translationLang && ['ms', 'en', 'both', 'off'].includes(parsed.translationLang)
          ? parsed.translationLang
          : defaults.translationLang,
      selectedQariId: QARIS.some((q) => q.id === parsed.selectedQariId)
        ? (parsed.selectedQariId as string)
        : defaults.selectedQariId,
      lastSurahId:
        typeof parsed.lastSurahId === 'number' && parsed.lastSurahId >= 1 && parsed.lastSurahId <= 114
          ? parsed.lastSurahId
          : defaults.lastSurahId,
      lastPageNumber:
        typeof parsed.lastPageNumber === 'number' && parsed.lastPageNumber >= 1 && parsed.lastPageNumber <= 604
          ? parsed.lastPageNumber
          : defaults.lastPageNumber,
      tajweedEnabled:
        typeof parsed.tajweedEnabled === 'boolean'
          ? parsed.tajweedEnabled
          : defaults.tajweedEnabled,
      waqafEnabled:
        typeof parsed.waqafEnabled === 'boolean'
          ? parsed.waqafEnabled
          : defaults.waqafEnabled,
      readingTheme: parsed.readingTheme === 'mushaf' ? 'mushaf' : 'vanilla',
      transliterationEnabled:
        typeof parsed.transliterationEnabled === 'boolean'
          ? parsed.transliterationEnabled
          : defaults.transliterationEnabled,
      keepAwake: typeof parsed.keepAwake === 'boolean' ? parsed.keepAwake : defaults.keepAwake,
      tafsirId: typeof parsed.tafsirId === 'number' ? parsed.tafsirId : defaults.tafsirId,
    }
  } catch {
    return defaults
  }
}

export function savePreferences(prefs: ReaderPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
  } catch {
    // Ignore storage errors
  }
}

export function loadBookmarks(): BookmarkItem[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveBookmarks(items: BookmarkItem[]): void {
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(items))
  } catch {
    // Ignore storage errors
  }
}

export function loadRecent(): RecentReadItem[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (r): r is RecentReadItem =>
          r &&
          typeof r.surahId === 'number' &&
          typeof r.ayahNumber === 'number' &&
          typeof r.verseKey === 'string',
      )
      .slice(0, RECENT_MAX)
  } catch {
    return []
  }
}

export function saveRecent(items: RecentReadItem[]): void {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(items.slice(0, RECENT_MAX)))
  } catch {
    // Ignore storage errors
  }
}
