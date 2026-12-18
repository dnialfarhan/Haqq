import { useState } from 'react'
import { Check, Flame, RotateCcw, Trophy } from 'lucide-react'
import type { ReadingProgress, UiLang } from '../types/quran'
import { getUiStrings } from '../i18n/translations'
import { TOTAL_PAGES } from '../data/mushafPages'
import {
  GOAL_PRESETS,
  currentStreak,
  khatamEtaDays,
  lastNDays,
  pagesOn,
} from '../utils/progress'
import { BottomSheet } from './BottomSheet'

interface GoalSheetProps {
  open: boolean
  onClose: () => void
  uiLang: UiLang
  progress: ReadingProgress
  onChangeGoal: (pagesPerDay: number) => void
  onNewKhatam: (completed: boolean) => void
}

export function GoalSheet(props: GoalSheetProps) {
  // Mount the body only while open, so the clock and confirm state are fresh on every open
  if (!props.open) return null
  return <GoalSheetBody {...props} />
}

function GoalSheetBody({ open, onClose, uiLang, progress, onChangeGoal, onNewKhatam }: GoalSheetProps) {
  const t = getUiStrings(uiLang)
  const [confirmReset, setConfirmReset] = useState(false)
  const [now] = useState(() => new Date())
  const today = pagesOn(progress, now)
  const goal = progress.goalPagesPerDay
  const streak = currentStreak(progress, now)
  const khatamRead = progress.khatamPages.length
  const khatamPct = Math.floor((khatamRead / TOTAL_PAGES) * 100)
  const khatamDone = khatamRead >= TOTAL_PAGES
  const eta = khatamEtaDays(progress)
  const week = lastNDays(progress, 7, now)
  const weekdayFmt = new Intl.DateTimeFormat(uiLang === 'ms' ? 'ms-MY' : 'en-MY', { weekday: 'narrow' })

  const handleClose = () => {
    setConfirmReset(false)
    onClose()
  }

  return (
    <BottomSheet
      open={open}
      onClose={handleClose}
      title={t.goalTitle}
      subtitle={t.goalSubtitle}
      closeLabel={t.closeLabel(t.goalTitle)}
    >
      <div className="space-y-6">
        {/* Today + streak */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-stone-200/90 dark:border-night-border bg-white/80 dark:bg-night-card p-4">
            <p className="text-[11px] font-medium text-stone-500 dark:text-night-muted">{t.goalToday}</p>
            <p className="mt-1 text-2xl font-semibold text-stone-900 dark:text-night-ink tabular-nums">
              {today}
              {goal > 0 && <span className="text-base font-medium text-stone-400 dark:text-night-subtle"> / {goal}</span>}
            </p>
            <p className="text-[11px] text-stone-500 dark:text-night-muted">{t.goalPagesUnit}</p>
          </div>
          <div className="rounded-2xl border border-stone-200/90 dark:border-night-border bg-white/80 dark:bg-night-card p-4">
            <p className="text-[11px] font-medium text-stone-500 dark:text-night-muted">{t.goalStreak}</p>
            <p className="mt-1 text-2xl font-semibold text-stone-900 dark:text-night-ink tabular-nums inline-flex items-center gap-1.5">
              <Flame className={`w-5 h-5 ${streak > 0 ? 'text-amber-500' : 'text-stone-300 dark:text-night-border'}`} />
              {streak}
            </p>
            <p className="text-[11px] text-stone-500 dark:text-night-muted">{t.goalStreakUnit(streak)}</p>
          </div>
        </div>

        {/* Last 7 days */}
        <section>
          <h3 className="text-xs font-semibold text-stone-500 dark:text-night-muted mb-2">{t.goalLast7}</h3>
          <ol className="grid grid-cols-7 gap-1.5">
            {week.map((d, i) => (
              <li key={d.key} className="flex flex-col items-center gap-1">
                <span
                  title={t.goalDayTitle(d.pages)}
                  className={`w-9 h-9 rounded-full inline-flex items-center justify-center text-[11px] font-semibold tabular-nums ${
                    d.met
                      ? 'bg-[#0F5132] dark:bg-jade-fill text-white'
                      : d.pages > 0
                        ? 'bg-[#0F5132]/15 dark:bg-jade-fill/25 text-[#0F5132] dark:text-jade-soft'
                        : 'bg-stone-200/70 dark:bg-night-card text-stone-400 dark:text-night-subtle'
                  } ${i === week.length - 1 ? 'ring-2 ring-offset-2 ring-offset-[#FAF8F5] dark:ring-offset-night-surface ring-[#0F5132]/40 dark:ring-jade/40' : ''}`}
                >
                  {d.met ? <Check className="w-4 h-4" /> : d.pages}
                </span>
                <span className="text-[10px] text-stone-500 dark:text-night-muted">{weekdayFmt.format(d.date)}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* Daily goal */}
        <section>
          <h3 className="text-xs font-semibold text-stone-500 dark:text-night-muted mb-2">{t.goalDaily}</h3>
          <div className="grid grid-cols-3 gap-1.5">
            {GOAL_PRESETS.map((n) => {
              const active = goal === n
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => onChangeGoal(n)}
                  aria-pressed={active}
                  className={`min-h-[56px] px-2 py-2 rounded-xl border text-left transition-colors ${
                    active
                      ? 'border-[#0F5132] bg-[#0F5132]/10 dark:border-jade/70 dark:bg-jade-fill/20'
                      : 'border-stone-200 dark:border-night-border bg-white/70 dark:bg-night-card hover:bg-stone-100 dark:hover:bg-night-hover'
                  }`}
                >
                  <div className="text-sm font-semibold text-stone-900 dark:text-night-ink tabular-nums">
                    {t.goalPagesPerDay(n)}
                  </div>
                  <div className="text-[10px] text-stone-500 dark:text-night-muted tabular-nums">
                    {t.goalKhatamIn(Math.ceil(TOTAL_PAGES / n))}
                  </div>
                </button>
              )
            })}
          </div>
          <button
            type="button"
            onClick={() => onChangeGoal(0)}
            aria-pressed={goal === 0}
            className={`mt-1.5 w-full min-h-[40px] rounded-xl text-xs font-medium transition-colors ${
              goal === 0
                ? 'bg-stone-200 dark:bg-night-hover text-stone-900 dark:text-night-ink'
                : 'text-stone-500 dark:text-night-muted hover:bg-stone-200/60 dark:hover:bg-night-hover'
            }`}
          >
            {t.goalNone}
          </button>
        </section>

        {/* Khatam */}
        <section>
          <h3 className="text-xs font-semibold text-stone-500 dark:text-night-muted mb-2 flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5" />
            {t.khatamTitle}
            {progress.khatamCount > 0 && (
              <span className="ml-auto font-medium normal-case">{t.khatamCompletedCount(progress.khatamCount)}</span>
            )}
          </h3>
          <div className="rounded-2xl border border-stone-200/90 dark:border-night-border bg-white/80 dark:bg-night-card p-4">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-semibold text-stone-900 dark:text-night-ink tabular-nums">
                {t.khatamPagesRead(khatamRead, TOTAL_PAGES)}
              </span>
              <span className="text-sm font-semibold text-[#0F5132] dark:text-jade-soft tabular-nums">{khatamPct}%</span>
            </div>
            <div
              className="mt-2 h-2 rounded-full bg-stone-200 dark:bg-night-well overflow-hidden"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={TOTAL_PAGES}
              aria-valuenow={khatamRead}
              aria-label={t.khatamTitle}
            >
              <div
                className="h-full rounded-full bg-[#0F5132] dark:bg-jade-fill transition-[width] duration-500"
                style={{ width: `${Math.max(khatamRead > 0 ? 1.5 : 0, (khatamRead / TOTAL_PAGES) * 100)}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-stone-500 dark:text-night-muted">
              {khatamDone ? t.khatamDone : eta !== null ? t.khatamEta(eta) : t.khatamNoGoal}
            </p>

            {khatamDone ? (
              <button
                type="button"
                onClick={() => onNewKhatam(true)}
                className="mt-3 w-full min-h-[44px] rounded-xl bg-[#0F5132] dark:bg-jade-fill text-white text-xs font-semibold"
              >
                {t.khatamStartNew}
              </button>
            ) : confirmReset ? (
              <div className="mt-3 flex items-center gap-2">
                <span className="flex-1 text-[11px] text-stone-600 dark:text-night-body">{t.khatamResetConfirm}</span>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[38px] px-3 rounded-lg text-xs font-medium text-stone-600 dark:text-night-body hover:bg-stone-200/60 dark:hover:bg-night-hover"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNewKhatam(false)
                    setConfirmReset(false)
                  }}
                  className="min-h-[38px] px-3 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold"
                >
                  {t.khatamReset}
                </button>
              </div>
            ) : (
              khatamRead > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="mt-3 inline-flex items-center gap-1.5 min-h-[36px] px-2.5 -ml-2.5 rounded-lg text-[11px] font-medium text-stone-500 dark:text-night-muted hover:bg-stone-200/60 dark:hover:bg-night-hover"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {t.khatamReset}
                </button>
              )
            )}
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-stone-500 dark:text-night-muted">{t.goalHowCounted}</p>
        </section>
      </div>
    </BottomSheet>
  )
}
