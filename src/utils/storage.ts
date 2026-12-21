import { QARIS, type BookmarkItem, type ReaderPreferences } from '../types/quran'

const PREFS_KEY = 'haqq_prefs_v1'
const BOOKMARKS_KEY = 'haqq_bookmarks_v1'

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
    lastAyahNumber: 1,
    tajweedEnabled: true,
    waqafEnabled: true,
    readingTheme: 'vanilla',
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
      lastAyahNumber:
        typeof parsed.lastAyahNumber === 'number' && parsed.lastAyahNumber >= 1 && parsed.lastAyahNumber <= 286
          ? parsed.lastAyahNumber
          : defaults.lastAyahNumber,
      tajweedEnabled:
        typeof parsed.tajweedEnabled === 'boolean'
          ? parsed.tajweedEnabled
          : defaults.tajweedEnabled,
      waqafEnabled:
        typeof parsed.waqafEnabled === 'boolean'
          ? parsed.waqafEnabled
          : defaults.waqafEnabled,
      readingTheme: parsed.readingTheme === 'mushaf' ? 'mushaf' : 'vanilla',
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
