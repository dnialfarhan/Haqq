import type { ReadingProgress } from '../types/quran'
import { TOTAL_PAGES } from '../data/mushafPages'

const PROGRESS_KEY = 'haqq_progress_v1'
const KEEP_DAYS = 120

export const GOAL_PRESETS = [1, 2, 4, 5, 10, 20] as const

export function dateKey(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function addDays(d: Date, n: number): Date {
  const copy = new Date(d)
  copy.setDate(copy.getDate() + n)
  return copy
}

function defaults(): ReadingProgress {
  return {
    goalPagesPerDay: 2,
    khatamPages: [],
    khatamCount: 0,
    khatamStartedAt: Date.now(),
    days: {},
  }
}

const validPage = (p: unknown): p is number =>
  typeof p === 'number' && Number.isInteger(p) && p >= 1 && p <= TOTAL_PAGES

export function loadProgress(): ReadingProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY)
    if (!raw) return defaults()
    const parsed = JSON.parse(raw) as Partial<ReadingProgress>
    const base = defaults()
    const days: Record<string, number[]> = {}
    if (parsed.days && typeof parsed.days === 'object') {
      for (const [k, v] of Object.entries(parsed.days)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Array.isArray(v)) days[k] = v.filter(validPage)
      }
    }
    return {
      goalPagesPerDay:
        typeof parsed.goalPagesPerDay === 'number' && parsed.goalPagesPerDay >= 0
          ? Math.min(60, Math.round(parsed.goalPagesPerDay))
          : base.goalPagesPerDay,
      khatamPages: Array.isArray(parsed.khatamPages)
        ? parsed.khatamPages.filter(validPage)
        : base.khatamPages,
      khatamCount: typeof parsed.khatamCount === 'number' ? parsed.khatamCount : 0,
      khatamStartedAt:
        typeof parsed.khatamStartedAt === 'number' ? parsed.khatamStartedAt : base.khatamStartedAt,
      days,
    }
  } catch {
    return defaults()
  }
}

export function saveProgress(p: ReadingProgress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(p))
  } catch {
    // Ignore storage errors
  }
}

/** Record a page as read today. Returns the same object when nothing changed. */
export function markPageRead(p: ReadingProgress, page: number, now: Date = new Date()): ReadingProgress {
  if (!validPage(page)) return p
  const today = dateKey(now)
  const todayPages = p.days[today] ?? []
  const inToday = todayPages.includes(page)
  const inKhatam = p.khatamPages.includes(page)
  if (inToday && inKhatam) return p

  const cutoff = dateKey(addDays(now, -KEEP_DAYS))
  const days: Record<string, number[]> = {}
  for (const [k, v] of Object.entries(p.days)) if (k >= cutoff) days[k] = v
  days[today] = inToday ? todayPages : [...todayPages, page]

  return {
    ...p,
    days,
    khatamPages: inKhatam ? p.khatamPages : [...p.khatamPages, page],
  }
}

export function startNewKhatam(p: ReadingProgress, completed: boolean): ReadingProgress {
  return {
    ...p,
    khatamPages: [],
    khatamCount: completed ? p.khatamCount + 1 : p.khatamCount,
    khatamStartedAt: Date.now(),
  }
}

export function pagesOn(p: ReadingProgress, d: Date): number {
  return p.days[dateKey(d)]?.length ?? 0
}

/** A day "counts" when the goal is met (or any page read if there is no goal). */
function dayMet(p: ReadingProgress, d: Date): boolean {
  return pagesOn(p, d) >= Math.max(1, p.goalPagesPerDay)
}

/** Consecutive met days ending today (today only counts once met; an unmet today doesn't break it). */
export function currentStreak(p: ReadingProgress, now: Date = new Date()): number {
  let streak = 0
  let cursor = dayMet(p, now) ? now : addDays(now, -1)
  while (dayMet(p, cursor)) {
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
}

export interface DaySummary {
  key: string
  date: Date
  pages: number
  met: boolean
}

export function lastNDays(p: ReadingProgress, n: number, now: Date = new Date()): DaySummary[] {
  return Array.from({ length: n }, (_, i) => {
    const date = addDays(now, i - (n - 1))
    return { key: dateKey(date), date, pages: pagesOn(p, date), met: dayMet(p, date) }
  })
}

export function khatamEtaDays(p: ReadingProgress): number | null {
  if (p.goalPagesPerDay <= 0) return null
  const remaining = TOTAL_PAGES - p.khatamPages.length
  return Math.ceil(remaining / p.goalPagesPerDay)
}
