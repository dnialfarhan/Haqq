import { useEffect, useState } from 'react'
import { BookOpen, Clock, ArrowRight, MapPin } from 'lucide-react'
import {
  type DailyPrayerTimes,
  type PrayerNotificationPrefs,
  formatPrayerTime,
  getNextPrayer,
  getPrayerTimesForDate,
} from '../services/prayerService'
import { getZoneByCode } from '../data/malaysiaZones'
import { getUiStrings } from '../i18n/translations'
import type { UiLang } from '../types/quran'

interface HomePageProps {
  uiLang: UiLang
  prayerPrefs: PrayerNotificationPrefs
  lastSurahName?: string
  lastPageNumber: number
  onReadQuran: () => void
  onOpenPrayerTimes: () => void
}

function formatCountdown(target: Date, now: Date): string {
  const diffMs = Math.max(0, target.getTime() - now.getTime())
  const totalMinutes = Math.floor(diffMs / 60000)
  const hours = Math.floor(totalMinutes / 60)
  const mins = totalMinutes % 60
  if (hours > 0) return `${hours}h ${mins}m`
  return `${mins}m`
}

export function HomePage({
  uiLang,
  prayerPrefs,
  lastSurahName,
  lastPageNumber,
  onReadQuran,
  onOpenPrayerTimes,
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

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-10 sm:py-16 space-y-8">
      {/* Hero Greeting */}
      <div className="text-center space-y-2.5">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-400">
          {t.homeGreeting}
        </p>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900 dark:text-night-ink">
          {t.homeTitle}
        </h1>
        <p className="text-sm text-stone-500 dark:text-night-muted">
          {todayLabel}
        </p>
      </div>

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
              <p className="text-lg font-medium pt-1 text-emerald-100">
                {t.homeAllPrayersDone}
              </p>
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
          onClick={onReadQuran}
          className="group text-left rounded-3xl border border-stone-200/90 dark:border-night-border bg-white dark:bg-night-surface p-6 shadow-sm hover:shadow-md hover:border-emerald-300 dark:hover:border-emerald-700 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-stone-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all" />
          </div>
          <h2 className="mt-5 text-lg font-semibold text-stone-900 dark:text-night-ink">
            {t.homeReadQuran}
          </h2>
          <p className="mt-1 text-sm text-stone-500 dark:text-night-muted">
            {lastSurahName
              ? t.homeContinueSurah(lastSurahName, lastPageNumber)
              : t.homeOpenMushaf(lastPageNumber)}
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
          <p className="mt-1 text-sm text-stone-500 dark:text-night-muted">
            {t.homePrayerDesc}
          </p>
        </button>
      </div>
    </div>
  )
}
