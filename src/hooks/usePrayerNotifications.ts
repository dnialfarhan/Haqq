import { useEffect } from 'react'
import {
  getPrayerTimesForDate,
  type DailyPrayerTimes,
  type NotifiablePrayer,
  type PrayerNotificationPrefs,
} from '../services/prayerService'
import { showPrayerNotification } from '../services/pushService'

const TICK_MS = 20_000
/** Don't fire a notification if we're more than this late (e.g. device was asleep). */
const GRACE_MS = 5 * 60_000
const NOTIFIED_KEY_PREFIX = 'haqq_notified_'

const PRAYER_LABELS: Record<NotifiablePrayer, string> = {
  fajr: 'Subuh (Fajr)',
  dhuhr: 'Zohor (Dhuhr)',
  asr: 'Asar (Asr)',
  maghrib: 'Maghrib',
  isha: 'Isyak (Isha)',
}

const PRAYER_ORDER: NotifiablePrayer[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']

function dateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function hhmm(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

/** Atomically-ish claim a notification slot so reloads / multiple tabs don't double-fire. */
function claimSlot(key: string): boolean {
  try {
    if (localStorage.getItem(key)) return false
    localStorage.setItem(key, String(Date.now()))
    return true
  } catch {
    return true
  }
}

function pruneOldSlots(todayKey: string): void {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i)
      if (k?.startsWith(NOTIFIED_KEY_PREFIX) && !k.startsWith(`${NOTIFIED_KEY_PREFIX}${todayKey}`)) {
        localStorage.removeItem(k)
      }
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Fires azan notifications while the app (or installed PWA) is running.
 * Background delivery when the app is closed requires the push worker.
 */
export function usePrayerNotifications(prefs: PrayerNotificationPrefs): void {
  useEffect(() => {
    if (!prefs.enabled) return
    if (!('Notification' in window) || Notification.permission !== 'granted') return

    let cancelled = false
    let times: DailyPrayerTimes | null = null
    let loadingKey: string | null = null

    const ensureTimes = async (now: Date) => {
      const key = dateKey(now)
      if (times?.date === key || loadingKey === key) return
      loadingKey = key
      try {
        const loaded = await getPrayerTimesForDate(now, prefs)
        if (!cancelled) {
          times = loaded
          pruneOldSlots(key)
        }
      } finally {
        loadingKey = null
      }
    }

    const check = async () => {
      const now = new Date()
      await ensureTimes(now)
      if (cancelled || !times || times.date !== dateKey(now)) return

      const reminderMs = Math.max(0, prefs.reminderMinutes) * 60_000
      for (const prayer of PRAYER_ORDER) {
        if (!prefs.prayers[prayer]) continue
        const prayerTime = times[prayer]
        const fireAt = prayerTime.getTime() - reminderMs
        const late = now.getTime() - fireAt
        if (late < 0 || late > GRACE_MS) continue

        const slot = `${NOTIFIED_KEY_PREFIX}${times.date}_${prayer}`
        if (!claimSlot(slot)) continue

        const label = PRAYER_LABELS[prayer]
        const body =
          prefs.reminderMinutes > 0
            ? `${label} in ${prefs.reminderMinutes} minutes (${hhmm(prayerTime)}) for ${times.zoneCode}.`
            : `It is now ${label} time (${hhmm(prayerTime)}) for ${times.zoneCode}.`
        await showPrayerNotification(`Haqq — ${label}`, body, `haqq-${prayer}-${times.date}`)
      }
    }

    void check()
    const id = window.setInterval(() => void check(), TICK_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      cancelled = true
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [prefs])
}
