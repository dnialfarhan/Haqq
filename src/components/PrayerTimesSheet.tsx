import { useEffect, useState } from 'react'
import { Bell, BellOff, MapPin, Navigation } from 'lucide-react'
import { BottomSheet } from './BottomSheet'
import { MALAYSIA_ZONES, getZoneByCode } from '../data/malaysiaZones'
import { getUiStrings } from '../i18n/translations'
import type { UiLang } from '../types/quran'
import {
  type DailyPrayerTimes,
  type NotifiablePrayer,
  type PrayerNotificationPrefs,
  formatPrayerTime,
  getNextPrayer,
  getPrayerTimesForDate,
  savePrayerPrefs,
} from '../services/prayerService'
import {
  isPushSupported,
  showLocalTestNotification,
  subscribeToPushNotifications,
  syncPushSubscription,
  unsubscribeFromPushNotifications,
} from '../services/pushService'

interface PrayerTimesSheetProps {
  open: boolean
  onClose: () => void
  uiLang: UiLang
  prefs: PrayerNotificationPrefs
  onUpdatePrefs: (next: PrayerNotificationPrefs) => void
}

export function PrayerTimesSheet({
  open,
  onClose,
  uiLang,
  prefs,
  onUpdatePrefs,
}: PrayerTimesSheetProps) {
  const t = getUiStrings(uiLang)
  const prayerLabels: { key: NotifiablePrayer | 'sunrise'; label: string; notifiable: boolean }[] = [
    { key: 'fajr', label: t.prayerNameFajr, notifiable: true },
    { key: 'sunrise', label: t.prayerNameSunrise, notifiable: false },
    { key: 'dhuhr', label: t.prayerNameDhuhr, notifiable: true },
    { key: 'asr', label: t.prayerNameAsr, notifiable: true },
    { key: 'maghrib', label: t.prayerNameMaghrib, notifiable: true },
    { key: 'isha', label: t.prayerNameIsha, notifiable: true },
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

  const applyPrefs = (next: PrayerNotificationPrefs) => {
    savePrayerPrefs(next)
    onUpdatePrefs(next)
    if (next.enabled) void syncPushSubscription(next)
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
        const next: PrayerNotificationPrefs = {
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

  const handleTogglePush = async () => {
    setBusy(true)
    setStatusMsg(null)
    if (!prefs.enabled) {
      const result = await subscribeToPushNotifications(prefs)
      if (result.ok) {
        const next = { ...prefs, enabled: true }
        savePrayerPrefs(next)
        onUpdatePrefs(next)
        setStatusMsg(t.prayerStatusPushOn)
      } else {
        setStatusMsg(result.reason ?? t.prayerStatusPushError)
      }
    } else {
      await unsubscribeFromPushNotifications()
      const next = { ...prefs, enabled: false }
      savePrayerPrefs(next)
      onUpdatePrefs(next)
      setStatusMsg(t.prayerStatusPushOff)
    }
    setBusy(false)
  }

  const handleTogglePrayer = (prayer: NotifiablePrayer) => {
    const next: PrayerNotificationPrefs = {
      ...prefs,
      prayers: {
        ...prefs.prayers,
        [prayer]: !prefs.prayers[prayer],
      },
    }
    applyPrefs(next)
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
            const isNotifiable = item.notifiable
            const prayerEnabled = isNotifiable && prefs.prayers[item.key as NotifiablePrayer]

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

                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold tabular-nums text-stone-900 dark:text-night-ink">
                    {timeVal ? formatPrayerTime(timeVal) : '--:--'}
                  </span>
                  {isNotifiable && prefs.enabled && (
                    <button
                      type="button"
                      onClick={() => handleTogglePrayer(item.key as NotifiablePrayer)}
                      aria-label={`Toggle ${item.label} notification`}
                      className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                        prayerEnabled
                          ? 'text-emerald-700 bg-emerald-100 dark:text-emerald-300 dark:bg-emerald-900/50'
                          : 'text-stone-400 bg-stone-100 dark:text-night-muted dark:bg-night-card'
                      }`}
                    >
                      {prayerEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {/* Push Notification Controls */}
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-stone-900 dark:text-night-ink">
                {t.prayerPushTitle}
              </p>
              <p className="text-xs text-stone-500 dark:text-night-muted">
                {isPushSupported()
                  ? t.prayerPushSupported
                  : t.prayerPushUnsupported}
              </p>
            </div>
            <button
              type="button"
              onClick={handleTogglePush}
              disabled={busy || !isPushSupported()}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                prefs.enabled
                  ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                  : 'bg-stone-200 dark:bg-night-card text-stone-800 dark:text-night-ink hover:bg-stone-300 dark:hover:bg-night-hover'
              }`}
            >
              {prefs.enabled ? t.prayerPushEnabled : t.prayerPushEnable}
            </button>
          </div>

          {prefs.enabled && (
            <button
              type="button"
              onClick={() => void showLocalTestNotification()}
              className="w-full py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors cursor-pointer"
            >
              {t.prayerSendTest}
            </button>
          )}

          {statusMsg && (
            <p className="text-xs text-stone-600 dark:text-night-muted">{statusMsg}</p>
          )}
        </div>
      </div>
    </BottomSheet>
  )
}
