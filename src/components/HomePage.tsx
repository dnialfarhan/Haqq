import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  Check,
  Clock,
  Copy,
  Flame,
  History,
  Target,
  List,
  MapPin,
  Moon,
  Pause,
  Search,
  SlidersHorizontal,
  Sun,
  Volume2,
  X,
} from 'lucide-react'
import {
  type DailyPrayerTimes,
  type PrayerPrefs,
  formatPrayerTime,
  getNextPrayer,
  getPrayerTimesForDate,
} from '../services/prayerService'
import { fetchVerseByKey } from '../services/qulService'
import { getZoneByCode } from '../data/malaysiaZones'
import { getVerseOfDayKey } from '../data/verseOfDay'
import { getUiStrings } from '../i18n/translations'
import { parsePageQuery, parseVerseQuery } from '../utils/verseQuery'
import type { AyahData, ReadingProgress, RecentReadItem, SurahMeta, UiLang } from '../types/quran'
import { TOTAL_PAGES } from '../data/mushafPages'
import { currentStreak, pagesOn } from '../utils/progress'

interface HomePageProps {
  uiLang: UiLang
  prayerPrefs: PrayerPrefs
  surahs: SurahMeta[]
  recent: RecentReadItem[]
  bookmarksCount: number
  darkMode: boolean
  playingAyahKey: string | null
  onReadQuran: () => void
  onGoToVerse: (surahId: number, ayah?: number) => void
  onGoToPage: (page: number) => void
  onResumeRecent: (item: RecentReadItem) => void
  onRemoveRecent: (surahId: number) => void
  onPlayAyah: (verseKey: string) => void
  onOpenSurahSheet: () => void
  onOpenPrayerTimes: () => void
  onOpenBookmarks: () => void
  onOpenSettings: () => void
  onToggleDarkMode: () => void
  onToggleLang: () => void
  progress: ReadingProgress
  onOpenGoals: () => void
}

/** Popular surahs / ayahs for one-tap access. */
const QUICK_LINKS: { surahId: number; ayah?: number; labelKey?: 'ayatulKursi' }[] = [
  { surahId: 36 },
  { surahId: 18 },
  { surahId: 67 },
  { surahId: 56 },
  { surahId: 55 },
  { surahId: 2, ayah: 255, labelKey: 'ayatulKursi' },
]

function formatCountdown(target: Date, now: Date): string {
  const diffMs = Math.max(0, target.getTime() - now.getTime())
  const totalMinutes = Math.floor(diffMs / 60000)
  const hours = Math.floor(totalMinutes / 60)
  const mins = totalMinutes % 60
  if (hours > 0) return `${hours}h ${mins}m`
  return `${mins}m`
}

const iconBtn =
  'relative inline-flex items-center justify-center w-11 h-11 rounded-xl border border-stone-200/90 dark:border-night-border dark:bg-night-surface/60 text-stone-600 dark:text-night-body hover:bg-stone-200/50 dark:hover:bg-night-hover transition-colors'

export function HomePage({
  uiLang,
  prayerPrefs,
  surahs,
  recent,
  bookmarksCount,
  darkMode,
  playingAyahKey,
  onReadQuran,
  onGoToVerse,
  onGoToPage,
  onResumeRecent,
  onRemoveRecent,
  onPlayAyah,
  onOpenSurahSheet,
  onOpenPrayerTimes,
  onOpenBookmarks,
  onOpenSettings,
  onToggleDarkMode,
  onToggleLang,
  progress,
  onOpenGoals,
}: HomePageProps) {
  const t = getUiStrings(uiLang)
  const [times, setTimes] = useState<DailyPrayerTimes | null>(null)
  const [now, setNow] = useState(() => new Date())
  const [query, setQuery] = useState('')

  const prayerNames: Record<string, string> = {
    fajr: t.prayerNameFajr,
    dhuhr: t.prayerNameDhuhr,
    asr: t.prayerNameAsr,
    maghrib: t.prayerNameMaghrib,
    isha: t.prayerNameIsha,
  }

  useEffect(() => {
    let cancelled = false
    getPrayerTimesForDate(new Date(), prayerPrefs).then((res) => {
      if (!cancelled) setTimes(res)
    })
    return () => {
      cancelled = true
    }
  }, [prayerPrefs])

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  const nextPrayer = times ? getNextPrayer(times, now) : null
  const zone = getZoneByCode(prayerPrefs.zoneCode)
  const todayLabel = now.toLocaleDateString(uiLang === 'ms' ? 'ms-MY' : 'en-MY', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  // ── Search ────────────────────────────────────────────────
  const pageQuery = useMemo(() => parsePageQuery(query), [query])
  const searchResult = useMemo(
    () => (pageQuery?.explicit ? { target: null, surahMatches: [] } : parseVerseQuery(query, surahs)),
    [query, surahs, pageQuery],
  )
  const searchActive = query.trim().length > 0

  type SearchOption = { key: string; label: string; onSelect: () => void }
  const searchOptions: SearchOption[] = []
  const { target } = searchResult
  const pageOption: SearchOption | null = pageQuery
    ? {
        key: `page-${pageQuery.page}`,
        label: t.homeGoToPage(pageQuery.page),
        onSelect: () => onGoToPage(pageQuery.page),
      }
    : null
  // A typed page keyword, or a number too big to be a surah, goes to the page first
  if (pageOption && pageQuery && (pageQuery.explicit || pageQuery.page > 114)) searchOptions.push(pageOption)
  if (target && !target.outOfRange) {
    searchOptions.push(
      target.ayah !== undefined
        ? {
            key: 'target',
            label: t.homeGoToVerse(`${target.surah.id}:${target.ayah}`, target.surah.nameSimple),
            onSelect: () => onGoToVerse(target.surah.id, target.ayah),
          }
        : {
            key: 'target',
            label: t.homeGoToSurah(target.surah.id, target.surah.nameSimple),
            onSelect: () => onGoToVerse(target.surah.id),
          },
    )
  }
  for (const s of searchResult.surahMatches) {
    if (target && target.ayah === undefined && target.surah.id === s.id) continue
    searchOptions.push({
      key: `s-${s.id}`,
      label: t.homeGoToSurah(s.id, s.nameSimple),
      onSelect: () => onGoToVerse(s.id),
    })
  }
  if (pageOption && !searchOptions.includes(pageOption)) searchOptions.push(pageOption)

  const [lastRead, ...olderRecent] = recent

  // Goal summary
  const todayPages = pagesOn(progress, now)
  const goal = progress.goalPagesPerDay
  const streak = currentStreak(progress, now)
  const khatamPct = Math.floor((progress.khatamPages.length / TOTAL_PAGES) * 100)
  const goalPct = goal > 0 ? Math.min(100, (todayPages / goal) * 100) : 0

  // Jumu'ah runs from Thursday Maghrib until Friday Maghrib — nudge Al-Kahf then
  const isJumuah =
    now.getDay() === 5 ? !times || now < times.maghrib : now.getDay() === 4 && !!times && now >= times.maghrib
  const quickLinks = isJumuah
    ? [...QUICK_LINKS].sort((a, b) => Number(b.surahId === 18 && !b.ayah) - Number(a.surahId === 18 && !a.ayah))
    : QUICK_LINKS

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-[calc(env(safe-area-inset-bottom)+2.5rem)] space-y-7">
      {/* Slim icon row (replaces the reader header on home) */}
      <div className="flex items-center justify-between gap-2">
        <span
          className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#0F5132] dark:bg-jade-fill text-[#FAF8F5] dark:text-night-ink dark:ring-1 dark:ring-jade/30 text-base font-semibold select-none"
          aria-hidden="true"
        >
          ح
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenBookmarks}
            aria-label={t.bookmarksAria(bookmarksCount)}
            title={t.bookmarksTitle}
            className={iconBtn}
          >
            <Bookmark className="w-4 h-4" />
            {bookmarksCount > 0 && (
              <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#0F5132] dark:bg-jade-fill text-white text-[10px] font-bold leading-4 text-center tabular-nums">
                {bookmarksCount > 99 ? '99+' : bookmarksCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onToggleLang}
            aria-label={t.appLanguage}
            title={t.appLanguage}
            className={`${iconBtn} text-xs font-semibold`}
          >
            {uiLang === 'en' ? 'EN' : 'BM'}
          </button>
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? t.switchToLight : t.switchToDark}
            title={darkMode ? t.lightModeTitle : t.darkModeTitle}
            className={`${iconBtn} dark:text-gold-bright`}
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t.readingSettings}
            title={t.readingSettings}
            className={iconBtn}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Hero Greeting */}
      <div className="text-center space-y-1.5 pt-2 sm:pt-6">
        <p
          lang="ar"
          dir="rtl"
          aria-label={t.homeGreeting}
          className="font-jawi text-xl font-medium leading-relaxed text-emerald-700 dark:text-emerald-400"
        >
          السلام عليكم
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-stone-900 dark:text-night-ink">
          {t.homeTitle}
        </h1>
        <p className="text-sm text-stone-500 dark:text-night-muted">{todayLabel}</p>
      </div>

      {/* Surah & Ayah Search */}
      <div>
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            searchOptions[0]?.onSelect()
          }}
          className="relative"
        >
          <Search className="w-4 h-4 text-stone-400 dark:text-night-subtle absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="home-search-input"
            name="homeSearch"
            type="search"
            inputMode="search"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.homeSearchPlaceholder}
            aria-label={t.homeSearchAria}
            className="w-full h-12 pl-11 pr-11 rounded-2xl border border-stone-200 dark:border-night-border bg-white dark:bg-night-surface text-sm text-stone-900 dark:text-night-ink placeholder:text-stone-400 dark:placeholder:text-night-subtle shadow-sm focus:outline-none focus:border-[#0F5132] dark:focus:border-jade"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={t.clearSearchAria}
              className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-9 h-9 rounded-xl text-stone-400 dark:text-night-subtle hover:text-stone-700 dark:hover:text-night-ink"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </form>

        {searchActive && (
          <div className="mt-2 rounded-2xl border border-stone-200/90 dark:border-night-border bg-white dark:bg-night-surface overflow-hidden">
            {target?.outOfRange && (
              <p className="px-4 py-3 text-sm text-amber-800 dark:text-amber-200 bg-amber-50/80 dark:bg-amber-950/25">
                {t.homeAyahOutOfRange(target.surah.nameSimple, target.surah.versesCount)}
              </p>
            )}
            {searchOptions.length > 0 ? (
              <ul className="divide-y divide-stone-200/70 dark:divide-night-divider">
                {searchOptions.map((opt, idx) => (
                  <li key={opt.key}>
                    <button
                      type="button"
                      onClick={opt.onSelect}
                      className={`w-full min-h-[48px] px-4 py-2.5 flex items-center justify-between gap-3 text-left text-sm transition-colors hover:bg-stone-100 dark:hover:bg-night-hover ${
                        idx === 0
                          ? 'font-semibold text-[#0F5132] dark:text-jade-soft'
                          : 'text-stone-800 dark:text-night-body'
                      }`}
                    >
                      <span className="truncate tabular-nums">{opt.label}</span>
                      <ArrowRight className="w-4 h-4 shrink-0 opacity-60" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              !target?.outOfRange && (
                <p className="px-4 py-3 text-sm text-stone-500 dark:text-night-muted">
                  {surahs.length === 0 ? t.loadingSurahs : t.homeNoResults}
                </p>
              )
            )}
          </div>
        )}
      </div>

      {/* Quick access */}
      <nav aria-label={t.homeQuickLinks} className="-mt-3">
        <div className="flex gap-2 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap pb-1">
          {quickLinks.map((link) => {
            const surah = surahs.find((s) => s.id === link.surahId)
            const isKahfFriday = isJumuah && link.surahId === 18 && !link.ayah
            const label = isKahfFriday
              ? t.homeFridayKahf
              : link.labelKey
                ? t[link.labelKey]
                : (surah?.nameSimple ?? `Surah ${link.surahId}`)
            return (
              <button
                key={`${link.surahId}:${link.ayah ?? 0}`}
                type="button"
                onClick={() => onGoToVerse(link.surahId, link.ayah)}
                className={`shrink-0 min-h-[40px] px-3.5 rounded-full border text-xs font-medium whitespace-nowrap transition-colors ${
                  isKahfFriday
                    ? 'border-amber-400/70 bg-amber-50 text-amber-900 dark:border-gold-accent/50 dark:bg-gold-accent/15 dark:text-gold-bright'
                    : 'border-stone-200 dark:border-night-border bg-white/70 dark:bg-night-surface text-stone-700 dark:text-night-body hover:bg-stone-100 dark:hover:bg-night-hover'
                }`}
              >
                {label}
              </button>
            )
          })}
        </div>
      </nav>

      {/* Continue Reading + Prayer Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => (lastRead ? onResumeRecent(lastRead) : onReadQuran())}
          className="group text-left rounded-3xl border border-stone-200/90 dark:border-night-border bg-white dark:bg-night-surface p-6 shadow-sm hover:shadow-md hover:border-emerald-300 dark:hover:border-emerald-700 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-stone-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all" />
          </div>
          <p className="mt-5 text-xs font-medium text-stone-500 dark:text-night-muted">
            {lastRead ? t.homeContinueReading : t.homeStartReading}
          </p>
          <h2 className="mt-0.5 text-lg font-semibold text-stone-900 dark:text-night-ink truncate">
            {lastRead ? lastRead.surahName : t.homeReadQuran}
          </h2>
          <p className="mt-1 text-sm text-stone-500 dark:text-night-muted tabular-nums">
            {lastRead
              ? t.homeRecentPosition(lastRead.verseKey, lastRead.pageNumber)
              : t.homeStartReadingDesc}
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenPrayerTimes}
          className="group text-left rounded-3xl border border-stone-200/90 dark:border-night-border bg-white dark:bg-night-surface p-6 shadow-sm hover:shadow-md hover:border-emerald-300 dark:hover:border-emerald-700 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-stone-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all" />
          </div>
          <h2 className="mt-5 text-lg font-semibold text-stone-900 dark:text-night-ink">
            {t.homePrayerTitle}
          </h2>
          <p className="mt-1 text-sm text-stone-500 dark:text-night-muted">{t.homePrayerDesc}</p>
        </button>
      </div>

      {/* Daily goal & khatam */}
      <button
        type="button"
        onClick={onOpenGoals}
        className="w-full text-left rounded-3xl border border-stone-200/90 dark:border-night-border bg-white dark:bg-night-surface p-5 shadow-sm hover:shadow-md hover:border-emerald-300 dark:hover:border-emerald-700 transition-all"
      >
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Target className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-stone-500 dark:text-night-muted">{t.homeGoalTitle}</p>
            <p className="text-sm font-semibold text-stone-900 dark:text-night-ink tabular-nums">
              {t.homeGoalToday(todayPages, goal)}
            </p>
          </div>
          <div className="flex flex-col items-end gap-0.5 shrink-0 text-xs tabular-nums">
            <span className="inline-flex items-center gap-1 font-semibold text-stone-800 dark:text-night-body">
              <Flame className={`w-3.5 h-3.5 ${streak > 0 ? 'text-amber-500' : 'text-stone-300 dark:text-night-border'}`} />
              {t.homeGoalStreak(streak)}
            </span>
            <span className="text-stone-500 dark:text-night-muted">{t.homeKhatamPct(khatamPct)}</span>
          </div>
        </div>
        {goal > 0 && (
          <div className="mt-3 h-1.5 rounded-full bg-stone-200 dark:bg-night-well overflow-hidden" aria-hidden="true">
            <div
              className="h-full rounded-full bg-[#0F5132] dark:bg-jade-fill transition-[width] duration-500"
              style={{ width: `${goalPct}%` }}
            />
          </div>
        )}
      </button>

      {/* Recently Read */}
      {olderRecent.length > 0 && (
        <section aria-label={t.homeRecentTitle}>
          <h2 className="flex items-center gap-1.5 text-xs font-semibold text-stone-500 dark:text-night-muted mb-2">
            <History className="w-3.5 h-3.5" />
            {t.homeRecentTitle}
          </h2>
          <ul className="rounded-2xl border border-stone-200/90 dark:border-night-border bg-white/70 dark:bg-night-surface divide-y divide-stone-200/70 dark:divide-night-divider">
            {olderRecent.map((item) => (
              <li key={item.surahId} className="flex items-center gap-1 pr-1.5">
                <button
                  type="button"
                  onClick={() => onResumeRecent(item)}
                  className="flex-1 min-w-0 min-h-[52px] pl-4 pr-2 py-2 flex items-center justify-between gap-3 text-left rounded-2xl hover:bg-stone-100/70 dark:hover:bg-night-hover transition-colors"
                >
                  <span className="text-sm font-medium text-stone-900 dark:text-night-ink truncate">
                    {item.surahName}
                  </span>
                  <span className="text-xs text-stone-500 dark:text-night-muted tabular-nums shrink-0">
                    {t.homeRecentPosition(item.verseKey, item.pageNumber)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveRecent(item.surahId)}
                  aria-label={t.homeRecentRemove(item.surahName)}
                  title={t.homeRecentRemove(item.surahName)}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-stone-400 dark:text-night-subtle hover:text-stone-700 dark:hover:text-night-ink hover:bg-stone-200/60 dark:hover:bg-night-hover shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Next Prayer Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-emerald-800 to-emerald-950 text-white p-6 sm:p-7 shadow-lg shadow-emerald-950/15">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-emerald-200/90 text-xs font-medium">
              <MapPin className="w-3.5 h-3.5" />
              <span>
                {prayerPrefs.useGeolocation ? t.prayerGpsLocation : `${zone.code} · ${zone.name}`}
              </span>
            </div>
            {nextPrayer ? (
              <div className="flex items-baseline gap-2.5 pt-1">
                <span className="text-2xl sm:text-3xl font-semibold tracking-tight">
                  {prayerNames[nextPrayer.name] ?? nextPrayer.name}
                </span>
                <span className="text-xl sm:text-2xl font-medium text-emerald-200 tabular-nums">
                  {formatPrayerTime(nextPrayer.time)}
                </span>
              </div>
            ) : (
              <p className="text-lg font-medium pt-1 text-emerald-100">{t.homeAllPrayersDone}</p>
            )}
            {nextPrayer && (
              <p className="text-xs text-emerald-200/80">
                {t.homeNextPrayerIn(formatCountdown(nextPrayer.time, now))}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenPrayerTimes}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white/15 hover:bg-white/25 backdrop-blur-sm px-4 py-2.5 text-sm font-medium text-white transition-colors cursor-pointer self-start sm:self-center"
          >
            <Clock className="w-4 h-4" />
            {t.homeViewAllTimes}
          </button>
        </div>
      </div>

      {/* Verse of the Day */}
      <VerseOfDayCard
        uiLang={uiLang}
        surahs={surahs}
        dateKey={now.toDateString()}
        playingAyahKey={playingAyahKey}
        onPlayAyah={onPlayAyah}
        onReadInContext={onGoToVerse}
      />

      {/* Browse all surahs */}
      <div className="text-center">
        <button
          type="button"
          onClick={onOpenSurahSheet}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl text-sm font-medium text-[#0F5132] dark:text-jade-soft hover:bg-stone-200/60 dark:hover:bg-night-hover transition-colors"
        >
          <List className="w-4 h-4" />
          {t.homeBrowseSurahs}
        </button>
      </div>
    </div>
  )
}

interface VerseOfDayCardProps {
  uiLang: UiLang
  surahs: SurahMeta[]
  /** Changes once per local day so the verse rolls over at midnight. */
  dateKey: string
  playingAyahKey: string | null
  onPlayAyah: (verseKey: string) => void
  onReadInContext: (surahId: number, ayah?: number) => void
}

function VerseOfDayCard({
  uiLang,
  surahs,
  dateKey,
  playingAyahKey,
  onPlayAyah,
  onReadInContext,
}: VerseOfDayCardProps) {
  const t = getUiStrings(uiLang)
  const verseKey = useMemo(() => getVerseOfDayKey(new Date(dateKey)), [dateKey])
  // Result is tagged with its key so a stale verse never shows after the day rolls over
  const [loaded, setLoaded] = useState<{ key: string; verse: AyahData | null } | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetchVerseByKey(verseKey)
      .then((v) => {
        if (!cancelled) setLoaded({ key: verseKey, verse: v })
      })
      .catch(() => {
        if (!cancelled) setLoaded({ key: verseKey, verse: null })
      })
    return () => {
      cancelled = true
    }
  }, [verseKey])

  const current = loaded?.key === verseKey ? loaded : null
  if (current && !current.verse) return null // fetch failed: hide silently
  const verse = current?.verse ?? null

  const [surahId, ayahNumber] = verseKey.split(':').map(Number)
  const surahName = surahs.find((s) => s.id === surahId)?.nameSimple ?? `Surah ${surahId}`
  const translation = verse
    ? uiLang === 'ms'
      ? verse.malay || verse.english
      : verse.english || verse.malay
    : ''
  const isPlaying = playingAyahKey === verseKey

  const handleCopy = async () => {
    if (!verse) return
    try {
      await navigator.clipboard.writeText(
        [verse.arabic, translation, `— ${surahName} (${verseKey})`].filter(Boolean).join('\n\n'),
      )
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  }

  const actionBtn =
    'inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl text-xs font-semibold transition-colors'

  return (
    <section
      aria-label={t.verseOfDayTitle}
      className="rounded-3xl border border-stone-200/90 dark:border-night-border bg-white dark:bg-night-surface p-6 sm:p-7 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-700 dark:text-gold-bright">
          {t.verseOfDayTitle}
        </p>
        <span className="text-xs text-stone-500 dark:text-night-muted tabular-nums">
          {surahName} · {verseKey}
        </span>
      </div>

      {verse ? (
        <>
          <p
            dir="rtl"
            className="mt-5 font-quran text-2xl sm:text-3xl leading-[2.1] text-right text-stone-900 dark:text-night-ink"
          >
            {verse.arabic}
          </p>
          {translation && (
            <p className="mt-4 text-[15px] leading-relaxed text-stone-700 dark:text-night-body">
              {translation}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onPlayAyah(verseKey)}
              aria-label={isPlaying ? t.pauseAyah(verseKey) : t.listenAyah(verseKey)}
              className={`${actionBtn} ${
                isPlaying
                  ? 'bg-[#0F5132] dark:bg-jade-fill text-white'
                  : 'bg-[#0F5132]/10 dark:bg-jade-fill/20 text-[#0F5132] dark:text-jade-soft hover:bg-[#0F5132]/20 dark:hover:bg-jade-fill/30'
              }`}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              {t.verseOfDayListen}
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className={`${actionBtn} border border-stone-200 dark:border-night-border text-stone-700 dark:text-night-body hover:bg-stone-100 dark:hover:bg-night-hover`}
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[#0F5132] dark:text-jade" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copied ? t.verseOfDayCopied : t.verseOfDayCopy}
            </button>
            <button
              type="button"
              onClick={() => onReadInContext(surahId, ayahNumber)}
              className={`${actionBtn} ml-auto text-[#0F5132] dark:text-jade-soft hover:bg-stone-100 dark:hover:bg-night-hover`}
            >
              {t.verseOfDayReadInContext}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </>
      ) : (
        <div className="mt-5 space-y-3 animate-pulse" aria-hidden="true">
          <div className="h-7 rounded-lg bg-stone-200/70 dark:bg-night-card ml-auto w-11/12" />
          <div className="h-7 rounded-lg bg-stone-200/70 dark:bg-night-card ml-auto w-2/3" />
          <div className="h-4 rounded bg-stone-200/60 dark:bg-night-card w-full mt-5" />
          <div className="h-4 rounded bg-stone-200/60 dark:bg-night-card w-4/5" />
        </div>
      )}
    </section>
  )
}
