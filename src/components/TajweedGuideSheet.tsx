import type { UiLang } from '../types/quran'
import { TAJWEED_RULES, getUiStrings } from '../i18n/translations'
import { normalizeTajweedHtml } from '../utils/tajweed'
import { BottomSheet } from './BottomSheet'

interface TajweedGuideSheetProps {
  open: boolean
  onClose: () => void
  uiLang: UiLang
}

export function TajweedGuideSheet({ open, onClose, uiLang }: TajweedGuideSheetProps) {
  const t = getUiStrings(uiLang)

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t.tajweedGuideTitle}
      subtitle={t.tajweedGuideSubtitle}
      closeLabel={t.closeLabel(t.tajweedGuideTitle)}
    >
      <div className="space-y-6">
        {/* Waqaf & Ibtida' Section */}
        <section>
          <h3 className="text-xs font-semibold text-stone-500 dark:text-stone-400 mb-2.5">
            {t.waqafSectionTitle}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-3">
              <span className="mt-1 w-3 h-3 rounded-sm bg-emerald-500/45 border border-emerald-600/60 shrink-0" />
              <p className="text-xs leading-relaxed text-stone-700 dark:text-stone-300">
                <strong className="font-semibold text-stone-900 dark:text-stone-100">
                  {t.waqafGreenStrong}
                </strong>{' '}
                {t.waqafGreenDesc}
              </p>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-3">
              <span className="mt-1 w-3 h-3 rounded-sm bg-rose-500/45 border border-rose-600/60 shrink-0" />
              <p className="text-xs leading-relaxed text-stone-700 dark:text-stone-300">
                <strong className="font-semibold text-stone-900 dark:text-stone-100">
                  {t.waqafRedStrong}
                </strong>{' '}
                {t.waqafRedDesc}
              </p>
            </div>
          </div>
        </section>

        {/* Detailed Tajweed Rules */}
        <section>
          <h3 className="text-xs font-semibold text-stone-500 dark:text-stone-400 mb-2.5">
            {t.tajweedSectionTitle}
          </h3>
          <ul className="space-y-2.5">
            {TAJWEED_RULES.map((rule) => (
              <li
                key={rule.id}
                className="rounded-xl border border-stone-200/90 dark:border-stone-800 bg-white/85 dark:bg-[#1D201E] p-3.5 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${rule.dotClass}`} />
                    <div className="min-w-0">
                      <h4 className="text-sm font-semibold text-stone-900 dark:text-stone-100 leading-snug">
                        {rule.name[uiLang]}
                      </h4>
                      <span
                        className={`inline-block mt-1 px-2 py-0.5 rounded-md border text-[11px] font-medium ${rule.badgeClass}`}
                      >
                        {rule.timing[uiLang]}
                      </span>
                    </div>
                  </div>

                  {/* Live Tajweed Arabic Example */}
                  <div className="text-right shrink-0 pl-2">
                    <div
                      dir="rtl"
                      className="font-quran tajweed-enabled text-2xl leading-[1.6] text-stone-900 dark:text-stone-100"
                      dangerouslySetInnerHTML={{
                        __html: normalizeTajweedHtml(rule.exampleHtml),
                      }}
                    />
                    <div className="text-[10px] text-stone-500 dark:text-stone-400 tabular-nums">
                      {t.exampleLabel} · {rule.exampleRef}
                    </div>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-300">
                  {rule.description[uiLang]}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </BottomSheet>
  )
}
