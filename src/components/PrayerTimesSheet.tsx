import { useEffect, useState } from 'react'
import { MapPin, Navigation } from 'lucide-react'
import { BottomSheet } from './BottomSheet'
import { MALAYSIA_ZONES, getZoneByCode } from '../data/malaysiaZones'
import { getUiStrings } from '../i18n/translations'
import type { UiLang } from '../types/quran'
import {
  type DailyPrayerTimes,
  type PrayerPrefs,
  formatPrayerTime,
  getNextPrayer,
  getPrayerTimesForDate,
  savePrayerPrefs,
} from '../services/prayerService'

interface PrayerTimesSheetProps {
  open: boolean
  onClose: () => void
  uiLang: UiLang
  prefs: PrayerPrefs
  onUpdatePrefs: (next: PrayerPrefs) => void
}

export function PrayerTimesSheet({
  open,
  onClose,
  uiLang,
  prefs,
  onUpdatePrefs,
}: PrayerTimesSheetProps) {
  const t = getUiStrings(uiLang)
  const prayerLabels: { key: 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'; label: string }[] = [
    { key: 'fajr', label: t.prayerNameFajr },
    { key: 'sunrise', label: t.prayerNameSunrise },
    { key: 'dhuhr', label: t.prayerNameDhuhr },
    { key: 'asr', label: t.prayerNameAsr },
    { key: 'maghrib', label: t.prayerNameMaghrib },
    { key: 'isha', label: t.prayerNameIsha },
  ]
  const [times, setTimes] = useState<DailyPrayerTimes | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    getPrayerTimesForDate(new Date(), prefs).then((res) => {
      if (!cancelled) setTimes(res)
    })
    return () => {
      cancelled = true
    }
  }, [open, prefs])

  const nextPrayer = times ? getNextPrayer(times) : null
  const currentZone = getZoneByCode(prefs.zoneCode)

  const applyPrefs = (next: PrayerPrefs) => {
    savePrayerPrefs(next)
    onUpdatePrefs(next)
  }

  const handleZoneChange = (zoneCode: string) => {
    applyPrefs({ ...prefs, zoneCode, useGeolocation: false })
  }

  const handleUseGps = () => {
    if (!('geolocation' in navigator)) {
      setStatusMsg(t.prayerStatusGpsUnavailable)
      return
    }
    setBusy(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next: PrayerPrefs = {
          ...prefs,
          useGeolocation: true,
          coords: { lat: pos.coords.latitude, lng: pos.coords.longitude },
        }
        applyPrefs(next)
        setStatusMsg(t.prayerStatusGpsOk)
        setBusy(false)
      },
      () => {
        setStatusMsg(t.prayerStatusGpsFail)
        setBusy(false)
      },
    )
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t.prayerSheetTitle}
      subtitle={prefs.useGeolocation ? t.prayerGpsLocation : `${currentZone.code} — ${currentZone.name}`}
      closeLabel={t.closeLabel(t.prayerSheetTitle)}
    >
      <div className="space-y-5">
        {/* Zone & Location */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-medium text-stone-500 dark:text-night-muted flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              {t.prayerZoneLabel}
            </label>
            <button
              type="button"
              onClick={handleUseGps}
              disabled={busy}
              className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Navigation className="w-3 h-3" />
              {t.prayerUseGps}
            </button>
          </div>
          <select
            value={prefs.zoneCode}
            onChange={(e) => handleZoneChange(e.target.value)}
            className="w-full rounded-xl border border-stone-200 dark:border-night-border bg-white dark:bg-night-card px-3 py-2 text-sm text-stone-900 dark:text-night-ink"
          >
            {MALAYSIA_ZONES.map((z) => (
              <option key={z.code} value={z.code}>
                {z.code} — {z.name} ({z.state})
              </option>
            ))}
          </select>
        </div>

        {/* Prayer Times List */}
        <div className="rounded-2xl border border-stone-200 dark:border-night-border divide-y divide-stone-100 dark:divide-night-divider overflow-hidden">
          {prayerLabels.map((item) => {
            const timeVal = times ? times[item.key] : null
            const isNext = nextPrayer?.name === item.key

            return (
              <div
                key={item.key}
                className={`flex items-center justify-between px-4 py-3 ${
                  isNext
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/40'
                    : 'bg-white dark:bg-night-surface'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`text-sm font-medium ${
                      isNext
                        ? 'text-emerald-800 dark:text-emerald-300'
                        : 'text-stone-800 dark:text-night-body'
                    }`}
                  >
                    {item.label}
                  </span>
                  {isNext && (
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                      {t.prayerNextBadge}
                    </span>
                  )}
                </div>

                <span className="text-sm font-semibold tabular-nums text-stone-900 dark:text-night-ink">
                  {timeVal ? formatPrayerTime(timeVal) : '--:--'}
                </span>
              </div>
            )
          })}
        </div>

        {statusMsg && (
          <p className="text-xs text-stone-600 dark:text-night-muted">{statusMsg}</p>
        )}
      </div>
    </BottomSheet>
  )
}
