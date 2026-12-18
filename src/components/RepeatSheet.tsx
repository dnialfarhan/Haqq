import { useState } from 'react'
import { Minus, Plus, Repeat } from 'lucide-react'
import { QARIS, type RepeatPlan, type SurahMeta, type UiLang } from '../types/quran'
import { getUiStrings } from '../i18n/translations'
import { BottomSheet } from './BottomSheet'

interface RepeatSheetProps {
  open: boolean
  onClose: () => void
  /** Ayah the sheet was opened from, e.g. "2:255". */
  originVerseKey: string | null
  surahs: SurahMeta[]
  uiLang: UiLang
  onStart: (plan: RepeatPlan) => void
}

const PER_AYAH_CHOICES = [1, 2, 3, 5, 7, 10]
const LOOP_CHOICES = [1, 2, 3, 5, 0] // 0 = until stopped
const MUALLIM_ID = QARIS.find((q) => q.id === 'husary_muallim')?.recitationId

export function RepeatSheet(props: RepeatSheetProps) {
  // Remount the form whenever the sheet opens on a different ayah, so defaults reset cleanly.
  if (!props.open || !props.originVerseKey) return null
  return <RepeatSheetForm key={props.originVerseKey} {...props} originVerseKey={props.originVerseKey} />
}

function RepeatSheetForm({
  open,
  onClose,
  originVerseKey,
  surahs,
  uiLang,
  onStart,
}: RepeatSheetProps & { originVerseKey: string }) {
  const t = getUiStrings(uiLang)
  const [surahId, originAyah] = originVerseKey.split(':').map(Number)
  const surah = surahs.find((s) => s.id === surahId)
  const max = surah?.versesCount ?? originAyah

  const [fromAyah, setFromAyah] = useState(originAyah)
  const [toAyah, setToAyah] = useState(originAyah)
  const [perAyah, setPerAyah] = useState(3)
  const [rangeLoops, setRangeLoops] = useState(1)
  const [useMuallim, setUseMuallim] = useState(false)

  const clamp = (n: number) => Math.min(max, Math.max(1, n))
  const setFrom = (n: number) => {
    const v = clamp(n)
    setFromAyah(v)
    if (toAyah < v) setToAyah(v)
  }
  const setTo = (n: number) => {
    const v = clamp(n)
    setToAyah(v)
    if (fromAyah > v) setFromAyah(v)
  }

  const ayahCount = toAyah - fromAyah + 1
  const totalPlays = rangeLoops === 0 ? null : ayahCount * perAyah * rangeLoops

  const chip = (active: boolean) =>
    `min-w-[44px] min-h-[38px] px-3 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
      active
        ? 'bg-[#0F5132] dark:bg-jade-fill text-white'
        : 'bg-stone-200/60 dark:bg-night-card text-stone-700 dark:text-night-body hover:bg-stone-200 dark:hover:bg-night-hover'
    }`

  const stepper = (label: string, value: number, onChange: (n: number) => void, id: string) => (
    <div>
      <label htmlFor={id} className="block text-[11px] font-medium text-stone-500 dark:text-night-muted mb-1">
        {label}
      </label>
      <div className="flex items-center rounded-xl border border-stone-200 dark:border-night-border bg-white dark:bg-night-canvas overflow-hidden">
        <button
          type="button"
          onClick={() => onChange(value - 1)}
          disabled={value <= 1}
          aria-label={`${label} −1`}
          className="w-11 h-11 inline-flex items-center justify-center text-stone-600 dark:text-night-body disabled:opacity-30 hover:bg-stone-100 dark:hover:bg-night-hover"
        >
          <Minus className="w-4 h-4" />
        </button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={1}
          max={max}
          value={value}
          onChange={(e) => {
            const n = Number(e.target.value)
            if (Number.isFinite(n) && n >= 1) onChange(n)
          }}
          className="flex-1 min-w-0 h-11 text-center text-sm font-semibold tabular-nums bg-transparent text-stone-900 dark:text-night-ink focus:outline-none"
        />
        <button
          type="button"
          onClick={() => onChange(value + 1)}
          disabled={value >= max}
          aria-label={`${label} +1`}
          className="w-11 h-11 inline-flex items-center justify-center text-stone-600 dark:text-night-body disabled:opacity-30 hover:bg-stone-100 dark:hover:bg-night-hover"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>
    </div>
  )

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t.repeatTitle}
      subtitle={`${surah?.nameSimple ?? `Surah ${surahId}`} · ${t.ayahCount(max)}`}
      closeLabel={t.closeLabel(t.repeatTitle)}
    >
      <div className="space-y-6">
        <section>
          <h3 className="text-xs font-semibold text-stone-500 dark:text-night-muted mb-2">{t.repeatRange}</h3>
          <div className="grid grid-cols-2 gap-3">
            {stepper(t.repeatFrom, fromAyah, setFrom, 'repeat-from')}
            {stepper(t.repeatTo, toAyah, setTo, 'repeat-to')}
          </div>
        </section>

        <section>
          <h3 className="text-xs font-semibold text-stone-500 dark:text-night-muted mb-2">{t.repeatPerAyah}</h3>
          <div className="flex flex-wrap gap-1.5">
            {PER_AYAH_CHOICES.map((n) => (
              <button key={n} type="button" onClick={() => setPerAyah(n)} className={chip(perAyah === n)}>
                {n}×
              </button>
            ))}
          </div>
        </section>

        <section>
          <h3 className="text-xs font-semibold text-stone-500 dark:text-night-muted mb-2">{t.repeatRangeLoops}</h3>
          <div className="flex flex-wrap gap-1.5">
            {LOOP_CHOICES.map((n) => (
              <button key={n} type="button" onClick={() => setRangeLoops(n)} className={chip(rangeLoops === n)}>
                {n === 0 ? '∞' : `${n}×`}
              </button>
            ))}
          </div>
        </section>

        {MUALLIM_ID !== undefined && (
          <button
            type="button"
            role="switch"
            aria-checked={useMuallim}
            onClick={() => setUseMuallim((v) => !v)}
            className="w-full min-h-[54px] px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-night-border bg-white/80 dark:bg-night-card flex items-center justify-between gap-3 text-left"
          >
            <div className="min-w-0">
              <div className="text-sm font-medium text-stone-900 dark:text-night-ink">{t.repeatMuallimTitle}</div>
              <div className="text-[11px] text-stone-500 dark:text-night-muted">{t.repeatMuallimDesc}</div>
            </div>
            <span
              className={`inline-flex w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                useMuallim ? 'bg-[#0F5132] dark:bg-jade-fill' : 'bg-stone-300 dark:bg-night-border'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  useMuallim ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </span>
          </button>
        )}

        <div className="pt-1">
          <p className="text-xs text-stone-500 dark:text-night-muted mb-2 tabular-nums">
            {t.repeatSummary(`${surahId}:${fromAyah}`, `${surahId}:${toAyah}`, totalPlays)}
          </p>
          <button
            type="button"
            onClick={() => {
              onStart({
                surahId,
                fromAyah,
                toAyah,
                perAyah,
                rangeLoops,
                recitationId: useMuallim ? MUALLIM_ID : undefined,
              })
              onClose()
            }}
            className="w-full min-h-[48px] rounded-xl bg-[#0F5132] dark:bg-jade-fill text-white text-sm font-semibold hover:bg-[#0B3D26] dark:hover:bg-jade-fill-hover transition-colors inline-flex items-center justify-center gap-2"
          >
            <Repeat className="w-4 h-4" />
            {t.repeatStart}
          </button>
        </div>
      </div>
    </BottomSheet>
  )
}
