import { Volume2, Pause } from 'lucide-react'
import type { UiLang } from '../types/quran'
import { TAJWEED_RULES, getUiStrings } from '../i18n/translations'
import { normalizeTajweedHtml } from '../utils/tajweed'
import { BottomSheet } from './BottomSheet'

interface TajweedGuideSheetProps {
  open: boolean
  onClose: () => void
  uiLang: UiLang
  playingAyahKey?: string | null
  onPlayExample?: (verseKey: string) => void
}

export function TajweedGuideSheet({
  open,
  onClose,
  uiLang,
  playingAyahKey,
  onPlayExample,
}: TajweedGuideSheetProps) {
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
          <h3 className="text-xs font-semibold text-stone-500 dark:text-night-muted mb-2.5">
            {t.waqafSectionTitle}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="flex items-start justify-between gap-2.5 rounded-xl border border-emerald-500/25 dark:border-jade/25 bg-emerald-500/10 dark:bg-jade-fill/15 px-3.5 py-3">
              <div className="flex items-start gap-2.5">
                <span className="mt-1 w-3 h-3 rounded-sm bg-emerald-500/45 dark:bg-jade/45 border border-emerald-600/60 dark:border-jade/60 shrink-0" />
                <p className="text-xs leading-relaxed text-stone-700 dark:text-night-body">
                  <strong className="font-semibold text-stone-900 dark:text-night-ink">
                    {t.waqafGreenStrong}
                  </strong>{' '}
                  {t.waqafGreenDesc}
                </p>
              </div>
              {onPlayExample && (
                <button
                  type="button"
                  onClick={() => onPlayExample('2:6')}
                  aria-label={t.listenAyah('2:6')}
                  title={t.listenAyah('2:6')}
                  className={`inline-flex items-center justify-center w-9 h-9 rounded-lg shrink-0 transition-colors ${
                    playingAyahKey === '2:6'
                      ? 'bg-[#0F5132] dark:bg-jade-fill text-white'
                      : 'text-emerald-700 dark:text-jade-soft hover:bg-emerald-500/15 dark:hover:bg-jade-fill/25'
                  }`}
                >
                  {playingAyahKey === '2:6' ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
              )}
            </div>
            <div className="flex items-start justify-between gap-2.5 rounded-xl border border-rose-500/25 dark:border-rose-400/25 bg-rose-500/10 dark:bg-rose-500/12 px-3.5 py-3">
              <div className="flex items-start gap-2.5">
                <span className="mt-1 w-3 h-3 rounded-sm bg-rose-500/45 dark:bg-rose-400/45 border border-rose-600/60 dark:border-rose-400/60 shrink-0" />
                <p className="text-xs leading-relaxed text-stone-700 dark:text-night-body">
                  <strong className="font-semibold text-stone-900 dark:text-night-ink">
                    {t.waqafRedStrong}
                  </strong>{' '}
                  {t.waqafRedDesc}
                </p>
              </div>
              {onPlayExample && (
                <button
                  type="button"
                  onClick={() => onPlayExample('2:9')}
                  aria-label={t.listenAyah('2:9')}
                  title={t.listenAyah('2:9')}
                  className={`inline-flex items-center justify-center w-9 h-9 rounded-lg shrink-0 transition-colors ${
                    playingAyahKey === '2:9'
                      ? 'bg-rose-600 text-white'
                      : 'text-rose-700 dark:text-rose-300 hover:bg-rose-500/15'
                  }`}
                >
                  {playingAyahKey === '2:9' ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Detailed Tajweed Rules */}
        <section>
          <h3 className="text-xs font-semibold text-stone-500 dark:text-night-muted mb-2.5">
            {t.tajweedSectionTitle}
          </h3>
          <ul className="space-y-2.5">
            {TAJWEED_RULES.map((rule) => (
              <li
                key={rule.id}
                className="rounded-xl border border-stone-200/90 dark:border-night-border bg-white/85 dark:bg-night-card p-3.5 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${rule.dotClass}`} />
                    <div className="min-w-0">
                      <h4 className="text-sm font-semibold text-stone-900 dark:text-night-ink leading-snug">
                        {rule.name[uiLang]}
                      </h4>
                      <span
                        className={`inline-block mt-1 px-2 py-0.5 rounded-md border text-[11px] font-medium ${rule.badgeClass}`}
                      >
                        {rule.timing[uiLang]}
                      </span>
                    </div>
                  </div>

                  {/* Live Tajweed Arabic Example + Audio */}
                  <div className="flex items-center gap-2 shrink-0 pl-2">
                    <div className="text-right">
                      <div
                        dir="rtl"
                        className="font-quran tajweed-enabled text-2xl leading-[1.6] text-stone-900 dark:text-night-ink"
                        dangerouslySetInnerHTML={{
                          __html: normalizeTajweedHtml(rule.exampleHtml),
                        }}
                      />
                      <div className="text-[10px] text-stone-500 dark:text-night-subtle tabular-nums">
                        {t.exampleLabel} · {rule.exampleRef}
                      </div>
                    </div>
                    {onPlayExample && (
                      <button
                        type="button"
                        onClick={() => onPlayExample(rule.exampleRef)}
                        aria-label={t.listenAyah(rule.exampleRef)}
                        title={t.listenAyah(rule.exampleRef)}
                        className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors shrink-0 ${
                          playingAyahKey === rule.exampleRef
                            ? 'border-[#0F5132] bg-[#0F5132] dark:border-jade-fill dark:bg-jade-fill text-white'
                            : 'border-stone-200 dark:border-night-border text-stone-500 dark:text-night-body hover:text-[#0F5132] dark:hover:text-jade hover:bg-stone-100 dark:hover:bg-night-hover'
                        }`}
                      >
                        {playingAyahKey === rule.exampleRef ? (
                          <Pause className="w-3.5 h-3.5" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-stone-600 dark:text-night-muted">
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
