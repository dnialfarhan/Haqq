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
      className="mt-8 rounded-2xl border border-stone-200/80 dark:border-stone-800/80 bg-white/70 dark:bg-[#191C1A]/80 p-4 sm:p-5 space-y-4"
    >
      {waqafEnabled && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2.5">
            <span className="mt-1 w-3 h-3 rounded-sm bg-emerald-500/40 border border-emerald-600/50 shrink-0" />
            <p className="text-[11px] sm:text-xs leading-relaxed text-stone-700 dark:text-stone-300">
              <strong className="font-semibold text-stone-900 dark:text-stone-100">
                {t.waqafGreenStrong}
              </strong>{' '}
              {t.waqafGreenDesc}
            </p>
          </div>
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2.5">
            <span className="mt-1 w-3 h-3 rounded-sm bg-rose-500/40 border border-rose-600/50 shrink-0" />
            <p className="text-[11px] sm:text-xs leading-relaxed text-stone-700 dark:text-stone-300">
              <strong className="font-semibold text-stone-900 dark:text-stone-100">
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
            <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">
              {t.tajweedLegendLabel}
            </span>
            {TAJWEED_RULES.map((rule) => (
              <span
                key={rule.id}
                className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs text-stone-600 dark:text-stone-300"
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
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-[#0F5132]/30 dark:border-emerald-500/35 bg-[#0F5132]/8 dark:bg-emerald-500/12 text-[#0F5132] dark:text-emerald-300 text-xs font-semibold hover:bg-[#0F5132]/15 dark:hover:bg-emerald-500/20 transition-colors shrink-0"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>{t.tajweedGuideBtn}</span>
        </button>
      </div>
    </section>
  )
}
