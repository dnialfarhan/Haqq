import { useEffect, useMemo, useState } from 'react'
import { Search, Check, X } from 'lucide-react'
import type { SurahMeta, UiLang } from '../types/quran'
import { getUiStrings } from '../i18n/translations'
import { BottomSheet } from './BottomSheet'

interface SurahSheetProps {
  open: boolean
  onClose: () => void
  surahs: SurahMeta[]
  currentSurahId: number
  currentPageNumber: number
  initialTab?: SheetTab
  uiLang: UiLang
  onSelectSurah: (surahId: number) => void
  onSelectPage: (pageNumber: number) => void
}

type PlaceFilter = 'all' | 'Makkiyah' | 'Madaniyah'
type SheetTab = 'surah' | 'page'

const FEATURED_PAGES = [
  { page: 1, label: 'Al-Fatihah', juz: 1 },
  { page: 3, label: 'Al-Baqarah (2:6–16)', juz: 1 },
  { page: 42, label: 'Ayat Kursi (2:255)', juz: 3 },
  { page: 293, label: 'Al-Kahfi', juz: 15 },
  { page: 440, label: 'Yasin', juz: 22 },
  { page: 562, label: 'Al-Mulk', juz: 29 },
]

const JUZ_START_PAGES = [
  1, 22, 42, 62, 82, 102, 121, 142, 162, 182,
  201, 222, 242, 262, 282, 302, 322, 342, 362, 382,
  402, 422, 442, 462, 482, 502, 522, 542, 562, 582,
]

export function SurahSheet({
  open,
  onClose,
  surahs,
  currentSurahId,
  currentPageNumber,
  initialTab = 'surah',
  uiLang,
  onSelectSurah,
  onSelectPage,
}: SurahSheetProps) {
  const t = getUiStrings(uiLang)
  const [tab, setTab] = useState<SheetTab>(initialTab)
  const [pageDraft, setPageDraft] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<PlaceFilter>('all')
  const pageInput = pageDraft ?? String(currentPageNumber)

  useEffect(() => {
    if (open) {
      setTab(initialTab)
      setPageDraft(null)
    }
  }, [open, initialTab])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return surahs.filter((s) => {
      if (filter !== 'all' && s.revelationPlace !== filter) return false
      if (!q) return true
      return (
        String(s.id) === q ||
        s.nameSimple.toLowerCase().includes(q) ||
        s.nameMalay.toLowerCase().includes(q) ||
        (s.nameEnglish ? s.nameEnglish.toLowerCase().includes(q) : false) ||
        s.nameArabic.includes(query.trim())
      )
    })
  }, [surahs, query, filter])

  const handleSelect = (id: number) => {
    setPageDraft(null)
    onSelectSurah(id)
    onClose()
  }

  const handleGoToPage = (pageNum: number) => {
    const clamped = Math.min(604, Math.max(1, pageNum))
    setPageDraft(null)
    onSelectPage(clamped)
    onClose()
  }

  const handleClose = () => {
    setPageDraft(null)
    onClose()
  }

  return (
    <BottomSheet
      open={open}
      onClose={handleClose}
      title={t.navTitle}
      subtitle={t.navSubtitle}
      closeLabel={t.closeLabel(t.navTitle)}
    >
      {/* Surah / Halaman Tab Switcher */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-stone-200/70 dark:bg-night-well dark:border dark:border-night-border mb-4">
        <button
          type="button"
          onClick={() => setTab('surah')}
          className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
            tab === 'surah'
              ? 'bg-white dark:bg-night-card text-stone-900 dark:text-night-ink shadow-xs dark:ring-1 dark:ring-white/[0.06]'
              : 'text-stone-600 dark:text-night-muted'
          }`}
        >
          {t.tabSurahs}
        </button>
        <button
          type="button"
          onClick={() => {
            setPageDraft(null)
            setTab('page')
          }}
          className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
            tab === 'page'
              ? 'bg-white dark:bg-night-card text-stone-900 dark:text-night-ink shadow-xs dark:ring-1 dark:ring-white/[0.06]'
              : 'text-stone-600 dark:text-night-muted'
          }`}
        >
          {t.tabPages}
        </button>
      </div>

      {tab === 'page' ? (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const parsed = Number(pageInput)
              if (Number.isFinite(parsed) && parsed >= 1) {
                handleGoToPage(parsed)
              }
            }}
            className="flex items-center gap-2"
          >
            <input
              id="mushaf-page-input"
              name="mushafPage"
              type="number"
              min={1}
              max={604}
              value={pageInput}
              onChange={(e) => setPageDraft(e.target.value)}
              placeholder={t.pageInputPlaceholder}
              aria-label={t.pageInputAria}
              className="flex-1 h-11 px-3.5 rounded-xl border border-stone-200 dark:border-night-border bg-white dark:bg-night-canvas text-sm text-stone-900 dark:text-night-ink tabular-nums focus:outline-none focus:border-[#0F5132] dark:focus:border-jade"
            />
            <button
              type="submit"
              className="h-11 px-4 rounded-xl bg-[#0F5132] dark:bg-jade-fill text-white text-xs font-semibold hover:bg-[#0B3D26] dark:hover:bg-jade-fill-hover transition-colors shrink-0"
            >
              {t.openPageBtn}
            </button>
          </form>

          <div>
            <h3 className="text-xs font-semibold text-stone-500 dark:text-night-muted mb-2">
              {t.featuredPages}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {FEATURED_PAGES.map((item) => (
                <button
                  key={item.page}
                  type="button"
                  onClick={() => handleGoToPage(item.page)}
                  className={`min-h-[52px] px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                    currentPageNumber === item.page
                      ? 'border-[#0F5132] bg-[#0F5132]/10 dark:border-jade/70 dark:bg-jade-fill/20'
                      : 'border-stone-200 dark:border-night-border bg-white/70 dark:bg-night-card hover:bg-stone-100 dark:hover:bg-night-hover'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-stone-900 dark:text-night-ink truncate">
                      {item.label}
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-night-muted">
                      {t.juzLabel(item.juz)}
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-[#0F5132] dark:text-jade-soft tabular-nums shrink-0">
                    {t.pageShort(item.page)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-stone-500 dark:text-night-muted mb-2">
              Juz 1–30
            </h3>
            <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5">
              {JUZ_START_PAGES.map((startPage, idx) => {
                const juzNum = idx + 1
                const nextStart = JUZ_START_PAGES[idx + 1] ?? 605
                const isActive = currentPageNumber >= startPage && currentPageNumber < nextStart
                return (
                  <button
                    key={juzNum}
                    type="button"
                    onClick={() => handleGoToPage(startPage)}
                    className={`h-10 rounded-lg border text-xs font-semibold tabular-nums transition-colors ${
                      isActive
                        ? 'border-[#0F5132] bg-[#0F5132] dark:border-jade-fill dark:bg-jade-fill text-white'
                        : 'border-stone-200 dark:border-night-border bg-white/70 dark:bg-night-card text-stone-700 dark:text-night-body hover:bg-stone-100 dark:hover:bg-night-hover'
                    }`}
                  >
                    {juzNum}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Search + Filter */}
          <div className="space-y-3 mb-4">
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 dark:text-night-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="surah-search-input"
                name="surahSearch"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                aria-label={t.searchAria}
                className="w-full h-11 pl-10 pr-10 rounded-xl border border-stone-200 dark:border-night-border bg-white dark:bg-night-canvas text-sm text-stone-900 dark:text-night-ink placeholder:text-stone-400 dark:placeholder:text-night-subtle focus:outline-none focus:border-[#0F5132] dark:focus:border-jade"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label={t.clearSearchAria}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-8 h-8 rounded-lg text-stone-400 dark:text-night-subtle hover:text-stone-700 dark:hover:text-night-ink"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5" role="tablist" aria-label={t.filterAria}>
              {(['all', 'Makkiyah', 'Madaniyah'] as const).map((place) => {
                const active = filter === place
                return (
                  <button
                    key={place}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(place)}
                    className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[#0F5132] dark:bg-jade-fill text-white'
                        : 'bg-stone-200/60 dark:bg-night-card text-stone-600 dark:text-night-body hover:bg-stone-200 dark:hover:bg-night-hover'
                    }`}
                  >
                    {place === 'all' ? t.filterAll : place}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Surah List */}
          {surahs.length === 0 ? (
            <div className="py-10 text-center text-sm text-stone-500 dark:text-night-muted">
              {t.loadingSurahs}
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-stone-700 dark:text-night-body">
                {t.noSurahFound(query)}
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  setFilter('all')
                }}
                className="mt-3 min-h-[44px] px-4 rounded-xl text-xs font-medium text-[#0F5132] dark:text-jade-soft hover:bg-stone-200/60 dark:hover:bg-night-hover transition-colors"
              >
                {t.resetSearch}
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-stone-200/70 dark:divide-night-divider -mx-1">
              {filtered.map((s) => {
                const isActive = s.id === currentSurahId
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => handleSelect(s.id)}
                      className={`w-full min-h-[60px] px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors ${
                        isActive
                          ? 'bg-[#0F5132]/10 dark:bg-jade-fill/20'
                          : 'hover:bg-stone-200/50 dark:hover:bg-night-hover active:bg-stone-200/80 dark:active:bg-night-card'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`inline-flex items-center justify-center w-9 h-9 rounded-lg text-xs font-semibold tabular-nums shrink-0 ${
                            isActive
                              ? 'bg-[#0F5132] dark:bg-jade-fill text-white'
                              : 'bg-stone-200/80 dark:bg-night-card text-stone-700 dark:text-night-body'
                          }`}
                        >
                          {s.id}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-sm font-semibold truncate ${
                                isActive
                                  ? 'text-[#0F5132] dark:text-jade-soft'
                                  : 'text-stone-900 dark:text-night-ink'
                              }`}
                            >
                              {s.nameSimple}
                            </span>
                            {isActive && (
                              <Check className="w-3.5 h-3.5 text-[#0F5132] dark:text-jade shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-stone-500 dark:text-night-muted truncate tabular-nums">
                            {(uiLang === 'en' ? s.nameEnglish : s.nameMalay) || s.nameMalay} ·{' '}
                            {s.revelationPlace} · {t.ayahCount(s.versesCount)}
                          </p>
                        </div>
                      </div>
                      <span
                        dir="rtl"
                        className="font-quran text-xl text-stone-800 dark:text-night-ink shrink-0 leading-none"
                      >
                        {s.nameArabic}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </BottomSheet>
  )
}
