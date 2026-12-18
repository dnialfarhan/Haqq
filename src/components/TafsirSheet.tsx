import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Loader2, RotateCcw } from 'lucide-react'
import type { AyahData, SurahMeta, UiLang } from '../types/quran'
import { getUiStrings } from '../i18n/translations'
import { TAFSIRS, getTafsirSource } from '../data/tafsirs'
import { fetchTafsir, fetchVerseByKey, type TafsirResult } from '../services/qulService'
import { BottomSheet } from './BottomSheet'

interface TafsirSheetProps {
  open: boolean
  onClose: () => void
  verseKey: string | null
  surahs: SurahMeta[]
  uiLang: UiLang
  tafsirId: number
  onChangeTafsirId: (id: number) => void
  onChangeVerse: (verseKey: string) => void
}

type Loaded = { key: string; verse: AyahData | null; tafsir: TafsirResult | null; failed: boolean }

export function TafsirSheet({
  open,
  onClose,
  verseKey,
  surahs,
  uiLang,
  tafsirId,
  onChangeTafsirId,
  onChangeVerse,
}: TafsirSheetProps) {
  const t = getUiStrings(uiLang)
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [retryNonce, setRetryNonce] = useState(0)
  const requestKey = verseKey ? `${tafsirId}|${verseKey}|${retryNonce}` : null

  useEffect(() => {
    if (!open || !verseKey || !requestKey) return
    let cancelled = false
    Promise.allSettled([fetchVerseByKey(verseKey), fetchTafsir(tafsirId, verseKey)]).then(
      ([v, tf]) => {
        if (cancelled) return
        setLoaded({
          key: requestKey,
          verse: v.status === 'fulfilled' ? v.value : null,
          tafsir: tf.status === 'fulfilled' ? tf.value : null,
          failed: tf.status === 'rejected',
        })
      },
    )
    return () => {
      cancelled = true
    }
  }, [open, verseKey, tafsirId, requestKey])

  const current = loaded?.key === requestKey ? loaded : null
  const [surahId, ayah] = (verseKey ?? '1:1').split(':').map(Number)
  const surah = surahs.find((s) => s.id === surahId)
  const versesCount = surah?.versesCount ?? ayah
  const source = getTafsirSource(tafsirId)
  const translation = current?.verse
    ? uiLang === 'ms'
      ? current.verse.malay || current.verse.english
      : current.verse.english || current.verse.malay
    : ''

  const navBtn =
    'inline-flex items-center gap-1 min-h-[40px] px-3 rounded-xl border border-stone-200 dark:border-night-border text-xs font-medium text-stone-700 dark:text-night-body disabled:opacity-35 hover:bg-stone-100 dark:hover:bg-night-hover transition-colors'

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t.tafsirTitle(`${surah?.nameSimple ?? `Surah ${surahId}`} ${verseKey ?? ''}`)}
      subtitle={`${source.name} · ${source.author}`}
      closeLabel={t.closeLabel(t.tafsirLabel)}
    >
      <div className="space-y-5">
        {/* Source chips */}
        <div className="flex gap-1.5 overflow-x-auto -mx-1 px-1 pb-1" role="tablist" aria-label={t.tafsirSourceAria}>
          {TAFSIRS.map((src) => {
            const active = src.id === tafsirId
            return (
              <button
                key={src.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeTafsirId(src.id)}
                className={`shrink-0 min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#0F5132] dark:bg-jade-fill text-white'
                    : 'bg-stone-200/60 dark:bg-night-card text-stone-600 dark:text-night-body hover:bg-stone-200 dark:hover:bg-night-hover'
                }`}
              >
                {src.name}
                <span className="ml-1 opacity-70 uppercase text-[10px]">{src.lang}</span>
              </button>
            )
          })}
        </div>

        {/* The ayah itself */}
        {current?.verse && (
          <div className="rounded-xl border border-stone-200/90 dark:border-night-border bg-white/80 dark:bg-night-card p-4">
            <p dir="rtl" className="font-quran text-2xl leading-[2.1] text-right text-stone-900 dark:text-night-ink">
              {current.verse.arabic}
            </p>
            {translation && (
              <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-night-muted">{translation}</p>
            )}
          </div>
        )}

        {/* Tafsir body */}
        {!current ? (
          <div className="py-10 flex justify-center text-stone-400 dark:text-night-subtle">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        ) : current.failed || !current.tafsir ? (
          <div className="py-8 text-center">
            <p className="text-sm text-stone-600 dark:text-night-muted">{t.tafsirLoadError}</p>
            <button
              type="button"
              onClick={() => setRetryNonce((n) => n + 1)}
              className="mt-3 inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-stone-200 dark:border-night-border text-xs font-medium text-stone-700 dark:text-night-body hover:bg-stone-100 dark:hover:bg-night-hover"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.retry}
            </button>
          </div>
        ) : current.tafsir.html ? (
          <article
            lang={source.lang}
            dir={source.lang === 'ar' ? 'rtl' : undefined}
            className={`text-[15px] leading-relaxed text-stone-700 dark:text-night-body space-y-3 [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:text-stone-900 dark:[&_h3]:text-night-ink [&_h3]:pt-2 [&_b]:font-semibold [&_strong]:font-semibold [&_blockquote]:border-l-2 [&_blockquote]:border-stone-300 dark:[&_blockquote]:border-night-border [&_blockquote]:pl-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 ${
              source.lang === 'ar' ? 'text-lg leading-loose text-right' : ''
            }`}
            dangerouslySetInnerHTML={{ __html: current.tafsir.html }}
          />
        ) : (
          <div className="py-6 text-center">
            <p className="text-sm text-stone-600 dark:text-night-muted">{t.tafsirGrouped}</p>
            {ayah > 1 && (
              <button
                type="button"
                onClick={() => onChangeVerse(`${surahId}:${ayah - 1}`)}
                className="mt-3 inline-flex items-center gap-1 min-h-[40px] px-3.5 rounded-xl text-xs font-semibold text-[#0F5132] dark:text-jade-soft hover:bg-stone-200/60 dark:hover:bg-night-hover"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                {t.tafsirSeePrevious}
              </button>
            )}
          </div>
        )}

        {/* Prev / next ayah */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-200/70 dark:border-night-divider">
          <button
            type="button"
            disabled={ayah <= 1}
            onClick={() => onChangeVerse(`${surahId}:${ayah - 1}`)}
            className={navBtn}
          >
            <ChevronLeft className="w-4 h-4" />
            {t.prevAyah}
          </button>
          <span className="text-xs text-stone-500 dark:text-night-muted tabular-nums">
            {ayah} / {versesCount}
          </span>
          <button
            type="button"
            disabled={ayah >= versesCount}
            onClick={() => onChangeVerse(`${surahId}:${ayah + 1}`)}
            className={navBtn}
          >
            {t.nextAyah}
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </BottomSheet>
  )
}
