import {
  CalculationMethod,
  Coordinates,
  Madhab,
  PrayerTimes,
} from 'adhan'
import { getZoneByCode } from '../data/malaysiaZones'

export type PrayerName = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'

export type NotifiablePrayer = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'

export interface DailyPrayerTimes {
  date: string // YYYY-MM-DD
  zoneCode: string
  source: 'jakim' | 'adhan'
  fajr: Date
  sunrise: Date
  dhuhr: Date
  asr: Date
  maghrib: Date
  isha: Date
}

export interface PrayerNotificationPrefs {
  enabled: boolean
  zoneCode: string
  useGeolocation: boolean
  coords?: { lat: number; lng: number }
  prayers: Record<NotifiablePrayer, boolean>
  reminderMinutes: number // 0 = at azan time, 5/10 = before azan
}

export const DEFAULT_PRAYER_PREFS: PrayerNotificationPrefs = {
  enabled: false,
  zoneCode: 'WLY01',
  useGeolocation: false,
  prayers: {
    fajr: true,
    dhuhr: true,
    asr: true,
    maghrib: true,
    isha: true,
  },
  reminderMinutes: 0,
}

const PREFS_STORAGE_KEY = 'haqq_prayer_prefs_v1'
const JAKIM_CACHE_KEY = 'haqq_jakim_cache_v1'

export function loadPrayerPrefs(): PrayerNotificationPrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY)
    if (!raw) return DEFAULT_PRAYER_PREFS
    const parsed = JSON.parse(raw)
    return {
      ...DEFAULT_PRAYER_PREFS,
      ...parsed,
      prayers: {
        ...DEFAULT_PRAYER_PREFS.prayers,
        ...(parsed.prayers ?? {}),
      },
    }
  } catch {
    return DEFAULT_PRAYER_PREFS
  }
}

export function savePrayerPrefs(prefs: PrayerNotificationPrefs): void {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs))
  } catch {
    // ignore storage errors
  }
}

function formatDateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * Calculate prayer times offline using `adhan` with JAKIM-compatible angles
 * (Fajr 20°, Isha 18°, Shafi'i).
 */
export function calculateOfflinePrayerTimes(
  date: Date,
  lat: number,
  lng: number,
  zoneCode: string,
): DailyPrayerTimes {
  const coords = new Coordinates(lat, lng)
  const params = CalculationMethod.Singapore() // Fajr 20°, Isha 18° (matches JAKIM)
  params.madhab = Madhab.Shafi

  const pt = new PrayerTimes(coords, date, params)
  return {
    date: formatDateKey(date),
    zoneCode,
    source: 'adhan',
    fajr: pt.fajr,
    sunrise: pt.sunrise,
    dhuhr: pt.dhuhr,
    asr: pt.asr,
    maghrib: pt.maghrib,
    isha: pt.isha,
  }
}

interface JakimDayEntry {
  date: string // YYYY-MM-DD
  fajr: string // HH:mm:ss
  syuruk: string
  dhuhr: string
  asr: string
  maghrib: string
  isha: string
}

function parseJakimTime(dateStr: string, timeStr: string): Date {
  // e-Solat returns HH:mm:ss in Malaysia Time (UTC+8)
  const [y, m, d] = dateStr.split('-').map(Number)
  const [hh, mm, ss] = timeStr.split(':').map(Number)
  return new Date(y, m - 1, d, hh, mm, ss || 0)
}

function getCachedJakimDay(zoneCode: string, dateKey: string): DailyPrayerTimes | null {
  try {
    const raw = localStorage.getItem(`${JAKIM_CACHE_KEY}_${zoneCode}`)
    if (!raw) return null
    const entries: JakimDayEntry[] = JSON.parse(raw)
    const hit = entries.find((e) => e.date === dateKey)
    if (!hit) return null
    return {
      date: dateKey,
      zoneCode,
      source: 'jakim',
      fajr: parseJakimTime(dateKey, hit.fajr),
      sunrise: parseJakimTime(dateKey, hit.syuruk),
      dhuhr: parseJakimTime(dateKey, hit.dhuhr),
      asr: parseJakimTime(dateKey, hit.asr),
      maghrib: parseJakimTime(dateKey, hit.maghrib),
      isha: parseJakimTime(dateKey, hit.isha),
    }
  } catch {
    return null
  }
}

export async function getPrayerTimesForDate(
  date: Date,
  prefs: PrayerNotificationPrefs,
): Promise<DailyPrayerTimes> {
  const dateKey = formatDateKey(date)
  const zone = getZoneByCode(prefs.zoneCode)
  const lat = prefs.useGeolocation && prefs.coords ? prefs.coords.lat : zone.lat
  const lng = prefs.useGeolocation && prefs.coords ? prefs.coords.lng : zone.lng

  // If using manual zone, check JAKIM cache first
  if (!prefs.useGeolocation) {
    const cached = getCachedJakimDay(zone.code, dateKey)
    if (cached) return cached

    // Try fetching current month from JAKIM e-Solat API when online
    if (navigator.onLine) {
      try {
        const res = await fetch(
          `https://www.e-solat.gov.my/index.php?r=esolatApi/takwimsolat&period=month&zone=${encodeURIComponent(zone.code)}`,
        )
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data?.prayerTime)) {
            const normalized: JakimDayEntry[] = data.prayerTime.map((item: Record<string, string>) => {
              // item.date is e.g. "07-Dec-2026"
              const parsedDate = new Date(item.date)
              const iso = Number.isNaN(parsedDate.getTime()) ? dateKey : formatDateKey(parsedDate)
              return {
                date: iso,
                fajr: item.fajr,
                syuruk: item.syuruk,
                dhuhr: item.dhuhr,
                asr: item.asr,
                maghrib: item.maghrib,
                isha: item.isha,
              }
            })
            localStorage.setItem(`${JAKIM_CACHE_KEY}_${zone.code}`, JSON.stringify(normalized))
            const fresh = getCachedJakimDay(zone.code, dateKey)
            if (fresh) return fresh
          }
        }
      } catch {
        // Fallback to offline adhan calculation
      }
    }
  }

  return calculateOfflinePrayerTimes(date, lat, lng, zone.code)
}

export function getNextPrayer(
  times: DailyPrayerTimes,
  now: Date = new Date(),
): { name: NotifiablePrayer; time: Date } | null {
  const list: { name: NotifiablePrayer; time: Date }[] = [
    { name: 'fajr', time: times.fajr },
    { name: 'dhuhr', time: times.dhuhr },
    { name: 'asr', time: times.asr },
    { name: 'maghrib', time: times.maghrib },
    { name: 'isha', time: times.isha },
  ]
  return list.find((p) => p.time.getTime() > now.getTime()) ?? null
}

export function formatPrayerTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}
