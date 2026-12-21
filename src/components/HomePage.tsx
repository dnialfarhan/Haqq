import { useEffect, useState } from 'react'
import { BookOpen, Clock, ArrowRight, MapPin, Moon, Sun, Bookmark, Play } from 'lucide-react'
import {
  type DailyPrayerTimes,
  type PrayerNotificationPrefs,
  formatPrayerTime,
  getNextPrayer,
  getPrayerTimesForDate,
} from '../services/prayerService'
import { getZoneByCode } from '../data/malaysiaZones'
import { getUiStrings } from '../i18n/translations'
import type { BookmarkItem, SurahMeta, UiLang, ViewMode } from '../types/quran'

interface HomePageProps {
  uiLang: UiLang
  darkMode: boolean
  prayerPrefs: PrayerNotificationPrefs
  viewMode: ViewMode
  lastSurah?: SurahMeta
  lastSurahId: number
  lastAyahNumber: number
  lastPageNumber: number
  hasReadingHistory: boolean
  bookmarks: BookmarkItem[]
  onToggleDarkMode: () => void
  onToggleUiLang: () => void
  onContinueReading: () => void
  onBrowseSurahs: () => void
  onOpenPrayerTimes: () => void
  onGoToBookmark: (item: BookmarkItem) => void
  onOpenBookmarks: () => void
}

function formatCountdown(target: Date, now: Date): string {
  const diffMs = Math.max(0, target.getTime() - now.getTime())
  const totalMinutes = Math.floor(diffMs / 60000)
  const hours = Math.floor(totalMinutes / 60)
  const mins = totalMinutes % 60
  if (hours > 0) return `${hours}h ${mins}m`
  return `${mins}m`
}

const iconBtn =
  'inline-flex items-center justify-center w-11 h-11 rounded-xl border border-stone-200/90 dark:border-night-border dark:bg-night-surface/60 text-stone-600 dark:text-night-body hover:bg-stone-200/50 dark:hover:bg-night-hover transition-colors'

export function HomePage({
  uiLang,
  darkMode,
  prayerPrefs,
  viewMode,
  lastSurah,
  lastSurahId,
  lastAyahNumber,
  lastPageNumber,
  hasReadingHistory,
  bookmarks,
  onToggleDarkMode,
  onToggleUiLang,
  onContinueReading,
  onBrowseSurahs,
  onOpenPrayerTimes,
  onGoToBookmark,
  onOpenBookmarks,
}: HomePageProps) {
  const t = getUiStrings(uiLang)
  const [times, setTimes] = useState<DailyPrayerTimes | null>(null)
  const [now, setNow] = useState(() => new Date())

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

  const isMushaf = viewMode === 'mushaf'
  const totalAyahs = lastSurah?.versesCount ?? 0
  const ayah = totalAyahs ? Math.min(lastAyahNumber, totalAyahs) : lastAyahNumber
  const progress = isMushaf
    ? lastPageNumber / 604
    : totalAyahs
      ? ayah / totalAyahs
      : 0
  const recentBookmarks = bookmarks.slice(0, 3)

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 pt-6 sm:pt-10 pb-12 space-y-8">
      {/* Inline quick controls (the reader header is hidden on Home) */}
      <div className="flex justify-end gap-1.5 -mb-4 sm:-mb-6">
        <button
          type="button"
          onClick={onToggleUiLang}
          aria-label={t.homeToggleLang}
          title={t.homeToggleLang}
          className={`${iconBtn} w-auto px-3 text-xs font-semibold`}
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
      </div>

      {/* Hero Greeting */}
      <div className="text-center space-y-2.5 pt-6 sm:pt-0">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-400">
          {t.homeGreeting}
        </p>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900 dark:text-night-ink">
          {t.homeTitle}
        </h1>
        <p className="text-sm text-stone-500 dark:text-night-muted">{todayLabel}</p>
      </div>

      {/* Continue where you left off */}
      {hasReadingHistory && (
        <button
          type="button"
          onClick={onContinueReading}
          className="group w-full text-left rounded-3xl border border-emerald-200/80 dark:border-emerald-900/70 bg-white dark:bg-night-surface p-5 sm:p-6 shadow-sm hover:shadow-md hover:border-emerald-300 dark:hover:border-emerald-700 transition-all cursor-pointer"
        >
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            {t.homeContinueTitle}
          </p>
          <div className="mt-3 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-lg font-semibold text-stone-900 dark:text-night-ink truncate tabular-nums">
                {lastSurahId}. {lastSurah?.nameSimple ?? `Surah ${lastSurahId}`}
              </p>
              <p className="mt-0.5 text-sm text-stone-500 dark:text-night-muted tabular-nums">
                {isMushaf
                  ? t.homeContinuePage(lastPageNumber)
                  : totalAyahs
                    ? t.homeContinueAyah(ayah, totalAyahs)
                    : ''}
              </p>
            </div>
            {lastSurah?.nameArabic && (
              <p dir="rtl" className="font-quran text-3xl sm:text-4xl text-stone-900 dark:text-night-ink shrink-0">
                {lastSurah.nameArabic}
              </p>
            )}
          </div>
          <div className="mt-4 flex items-center gap-3">
            <div
              className="h-1.5 flex-1 rounded-full bg-stone-200/80 dark:bg-night-well overflow-hidden"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
            >
              <div
                className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500 transition-[width]"
                style={{ width: `${Math.max(2, progress * 100)}%` }}
              />
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F5132] dark:bg-jade-fill text-white px-3.5 py-2 text-xs font-semibold group-hover:bg-[#0B3D26] dark:group-hover:bg-jade-fill-hover transition-colors">
              <Play className="w-3.5 h-3.5" />
              {t.homeContinueBtn}
            </span>
          </div>
        </button>
      )}

      {/* Next Prayer Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-emerald-800 to-emerald-950 text-white p-6 sm:p-7 shadow-lg shadow-emerald-950/15">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-emerald-200/90 text-xs font-medium">
              <MapPin className="w-3.5 h-3.5" />
              <span>{prayerPrefs.useGeolocation ? t.prayerGpsLocation : `${zone.code} · ${zone.name}`}</span>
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

      {/* Primary Action Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={onBrowseSurahs}
          className="group text-left rounded-3xl border border-stone-200/90 dark:border-night-border bg-white dark:bg-night-surface p-6 shadow-sm hover:shadow-md hover:border-emerald-300 dark:hover:border-emerald-700 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-stone-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all" />
          </div>
          <h2 className="mt-5 text-lg font-semibold text-stone-900 dark:text-night-ink">
            {t.homeBrowseSurahs}
          </h2>
          <p className="mt-1 text-sm text-stone-500 dark:text-night-muted">{t.homeBrowseDesc}</p>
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

      {/* Recent Bookmarks */}
      {recentBookmarks.length > 0 && (
        <section aria-label={t.homeRecentBookmarks}>
          <div className="flex items-center justify-between mb-2.5 px-1">
            <h2 className="text-sm font-semibold text-stone-800 dark:text-night-body">
              {t.homeRecentBookmarks}
            </h2>
            {bookmarks.length > 3 && (
              <button
                type="button"
                onClick={onOpenBookmarks}
                className="min-h-[36px] px-2 -mr-2 rounded-lg text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-stone-200/50 dark:hover:bg-night-hover"
              >
                {t.homeViewAll} ({bookmarks.length})
              </button>
            )}
          </div>
          <ul className="rounded-2xl border border-stone-200/90 dark:border-night-border bg-white dark:bg-night-surface divide-y divide-stone-200/70 dark:divide-night-divider overflow-hidden">
            {recentBookmarks.map((b) => (
              <li key={b.verseKey}>
                <button
                  type="button"
                  onClick={() => onGoToBookmark(b)}
                  className="w-full min-h-[56px] px-4 py-3 flex items-center gap-3 text-left hover:bg-stone-50 dark:hover:bg-night-hover transition-colors"
                >
                  <Bookmark className="w-4 h-4 text-emerald-700 dark:text-emerald-400 fill-current shrink-0" />
                  <span className="text-sm font-medium text-stone-900 dark:text-night-ink truncate">
                    {b.surahName}
                  </span>
                  <span className="text-xs text-stone-500 dark:text-night-muted tabular-nums shrink-0">
                    {b.verseKey}
                  </span>
                  <span
                    dir="rtl"
                    className="font-quran text-lg text-stone-600 dark:text-night-muted truncate flex-1 min-w-0 text-left"
                  >
                    {b.arabic}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
