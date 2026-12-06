import { BookOpen } from 'lucide-react'
import type { UiLang } from '../types/quran'
import { TAJWEED_RULES, getUiStrings } from '../i18n/translations'

interface TajweedLegendProps {
  tajweedEnabled: boolean
  waqafEnabled: boolean
  uiLang: UiLang
  onOpenGuide: () => void
}

export function TajweedLegend({
  tajweedEnabled,
  waqafEnabled,
  uiLang,
  onOpenGuide,
}: TajweedLegendProps) {
  if (!tajweedEnabled && !waqafEnabled) return null
  const t = getUiStrings(uiLang)

  return (
    <section
      aria-label={t.legendAria}
      className="mt-8 rounded-2xl border border-stone-200/80 dark:border-night-border bg-white/70 dark:bg-night-surface p-4 sm:p-5 space-y-4"
    >
      {waqafEnabled && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/25 dark:border-jade/25 bg-emerald-500/10 dark:bg-jade-fill/15 px-3 py-2.5">
            <span className="mt-1 w-3 h-3 rounded-sm bg-emerald-500/40 dark:bg-jade/45 border border-emerald-600/50 dark:border-jade/60 shrink-0" />
            <p className="text-[11px] sm:text-xs leading-relaxed text-stone-700 dark:text-night-body">
              <strong className="font-semibold text-stone-900 dark:text-night-ink">
                {t.waqafGreenStrong}
              </strong>{' '}
              {t.waqafGreenDesc}
            </p>
          </div>
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/25 dark:border-rose-400/25 bg-rose-500/10 dark:bg-rose-500/12 px-3 py-2.5">
            <span className="mt-1 w-3 h-3 rounded-sm bg-rose-500/40 dark:bg-rose-400/45 border border-rose-600/50 dark:border-rose-400/60 shrink-0" />
            <p className="text-[11px] sm:text-xs leading-relaxed text-stone-700 dark:text-night-body">
              <strong className="font-semibold text-stone-900 dark:text-night-ink">
                {t.waqafRedStrong}
              </strong>{' '}
              {t.waqafRedDesc}
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {tajweedEnabled ? (
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 flex-1 min-w-0">
            <span className="text-xs font-semibold text-stone-600 dark:text-night-body">
              {t.tajweedLegendLabel}
            </span>
            {TAJWEED_RULES.map((rule) => (
              <span
                key={rule.id}
                className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs text-stone-600 dark:text-night-muted"
              >
                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${rule.dotClass}`} />
                {rule.name[uiLang]}
              </span>
            ))}
          </div>
        ) : (
          <span />
        )}

        <button
          type="button"
          onClick={onOpenGuide}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-[#0F5132]/30 dark:border-jade/35 bg-[#0F5132]/8 dark:bg-jade-fill/18 text-[#0F5132] dark:text-jade-soft text-xs font-semibold hover:bg-[#0F5132]/15 dark:hover:bg-jade-fill/28 transition-colors shrink-0"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>{t.tajweedGuideBtn}</span>
        </button>
      </div>
    </section>
  )
}
