import { Check, Minus, Plus, Sun, Moon, BookOpen, Globe } from 'lucide-react'
import {
  BISMILLAH_TEXT,
  QARIS,
  type TranslationLang,
  type UiLang,
  type ViewMode,
} from '../types/quran'
import { getUiStrings } from '../i18n/translations'
import { BottomSheet } from './BottomSheet'

interface SettingsSheetProps {
  open: boolean
  onClose: () => void
  uiLang: UiLang
  onChangeUiLang: (lang: UiLang) => void
  viewMode: ViewMode
  onChangeViewMode: (mode: ViewMode) => void
  translationLang: TranslationLang
  onChangeTranslationLang: (lang: TranslationLang) => void
  arabicSize: number
  onChangeArabicSize: (size: number) => void
  selectedQariId: string
  onChangeQariId: (qariId: string) => void
  darkMode: boolean
  onChangeDarkMode: (dark: boolean) => void
  tajweedEnabled: boolean
  onChangeTajweedEnabled: (enabled: boolean) => void
  waqafEnabled: boolean
  onChangeWaqafEnabled: (enabled: boolean) => void
  onOpenTajweedGuide: () => void
}

export function SettingsSheet({
  open,
  onClose,
  uiLang,
  onChangeUiLang,
  viewMode,
  onChangeViewMode,
  translationLang,
  onChangeTranslationLang,
  arabicSize,
  onChangeArabicSize,
  selectedQariId,
  onChangeQariId,
  darkMode,
  onChangeDarkMode,
  tajweedEnabled,
  onChangeTajweedEnabled,
  waqafEnabled,
  onChangeWaqafEnabled,
  onOpenTajweedGuide,
}: SettingsSheetProps) {
  const t = getUiStrings(uiLang)
  const translationChoices: TranslationLang[] = ['en', 'ms', 'both', 'off']

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t.settingsTitle}
      subtitle={t.settingsSubtitle}
      closeLabel={t.closeLabel(t.settingsTitle)}
    >
      <div className="space-y-6">
        {/* App Interface Language */}
        <section>
          <h3 className="text-xs font-semibold text-stone-500 dark:text-stone-400 mb-2 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5" />
            <span>{t.appLanguage}</span>
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { value: 'en', label: 'English', hint: 'Default' },
                { value: 'ms', label: 'Bahasa Melayu', hint: 'Antaramuka BM' },
              ] as const
            ).map((opt) => {
              const active = uiLang === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangeUiLang(opt.value)}
                  className={`min-h-[48px] px-3.5 py-2 rounded-xl border text-left transition-colors ${
                    active
                      ? 'border-[#0F5132] bg-[#0F5132]/10 dark:border-emerald-400 dark:bg-emerald-500/15'
                      : 'border-stone-200 dark:border-stone-800 bg-white/60 dark:bg-[#1D201E] hover:bg-stone-100 dark:hover:bg-stone-800/70'
                  }`}
                >
                  <div className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                    {opt.label}
                  </div>
                  <div className="text-[11px] text-stone-500 dark:text-stone-400">
                    {opt.hint}
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        {/* Reading Mode */}
        <section>
          <h3 className="text-xs font-semibold text-stone-500 dark:text-stone-400 mb-2">
            {t.displayMode}
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { value: 'ayah', label: t.modeAyahLabel, hint: t.modeAyahHint },
                { value: 'mushaf', label: t.modeMushafLabel, hint: t.modeMushafHint },
              ] as const
            ).map((opt) => {
              const active = viewMode === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangeViewMode(opt.value)}
                  className={`min-h-[52px] px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
                    active
                      ? 'border-[#0F5132] bg-[#0F5132]/10 dark:border-emerald-400 dark:bg-emerald-500/15'
                      : 'border-stone-200 dark:border-stone-800 bg-white/60 dark:bg-[#1D201E] hover:bg-stone-100 dark:hover:bg-stone-800/70'
                  }`}
                >
                  <div className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                    {opt.label}
                  </div>
                  <div className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                    {opt.hint}
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        {/* Arabic Font Size with live preview */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-semibold text-stone-500 dark:text-stone-400">
              {t.arabicFontSize}
            </h3>
            <span className="text-xs font-medium text-stone-700 dark:text-stone-300 tabular-nums">
              {arabicSize}px
            </span>
          </div>

          <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white/80 dark:bg-[#1D201E] p-3.5">
            {tajweedEnabled ? (
              <p
                dir="rtl"
                style={{ fontSize: `${Math.min(arabicSize, 36)}px` }}
                className="font-quran tajweed-enabled text-center leading-[2] text-stone-900 dark:text-stone-100 py-2 overflow-hidden"
                dangerouslySetInnerHTML={{
                  __html:
                    'بِسْمِ <tajweed class=ham_wasl>ٱ</tajweed>للَّهِ <tajweed class=ham_wasl>ٱ</tajweed><tajweed class=laam_shamsiyah>ل</tajweed>رَّحْمَ<tajweed class=madda_normal>ـٰ</tajweed>نِ <tajweed class=ham_wasl>ٱ</tajweed><tajweed class=laam_shamsiyah>ل</tajweed>رَّح<tajweed class=madda_permissible>ِي</tajweed>مِ',
                }}
              />
            ) : (
              <p
                dir="rtl"
                style={{ fontSize: `${Math.min(arabicSize, 36)}px` }}
                className="font-quran text-center leading-[2] text-stone-900 dark:text-stone-100 py-2 overflow-hidden"
              >
                {BISMILLAH_TEXT}
              </p>
            )}

            <div className="mt-3 flex items-center gap-3">
              <button
                type="button"
                onClick={() => onChangeArabicSize(Math.max(22, arabicSize - 2))}
                disabled={arabicSize <= 22}
                aria-label={t.decreaseFontAria}
                className="inline-flex items-center justify-center w-11 h-11 rounded-xl border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 disabled:opacity-40 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors shrink-0"
              >
                <Minus className="w-4 h-4" />
              </button>

              <input
                id="arabic-font-size"
                name="arabicFontSize"
                type="range"
                min={22}
                max={44}
                step={2}
                value={arabicSize}
                onChange={(e) => onChangeArabicSize(Number(e.target.value))}
                aria-label={t.arabicFontAria}
                className="haqq-range flex-1 h-11"
              />

              <button
                type="button"
                onClick={() => onChangeArabicSize(Math.min(44, arabicSize + 2))}
                disabled={arabicSize >= 44}
                aria-label={t.increaseFontAria}
                className="inline-flex items-center justify-center w-11 h-11 rounded-xl border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 disabled:opacity-40 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Translation Language */}
        <section>
          <h3 className="text-xs font-semibold text-stone-500 dark:text-stone-400 mb-2">
            {t.translationHeading}
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {translationChoices.map((value) => {
              const opt = t.translationOptions[value]
              const active = translationLang === value
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => onChangeTranslationLang(value)}
                  className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition-colors ${
                    active
                      ? 'border-[#0F5132] bg-[#0F5132]/10 dark:border-emerald-400 dark:bg-emerald-500/15'
                      : 'border-stone-200 dark:border-stone-800 bg-white/60 dark:bg-[#1D201E] hover:bg-stone-100 dark:hover:bg-stone-800/70'
                  }`}
                >
                  <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                    {opt.label}
                  </div>
                  <div className="text-[11px] text-stone-500 dark:text-stone-400">
                    {opt.desc}
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        {/* Tajweed & Waqaf Ibtida' + Color Guide button */}
        <section>
          <h3 className="text-xs font-semibold text-stone-500 dark:text-stone-400 mb-2">
            {t.tajweedWaqafHeading}
          </h3>
          <div className="divide-y divide-stone-200/70 dark:divide-stone-800/70 rounded-xl border border-stone-200 dark:border-stone-800 bg-white/80 dark:bg-[#1D201E] overflow-hidden">
            <button
              type="button"
              role="switch"
              aria-checked={tajweedEnabled}
              onClick={() => onChangeTajweedEnabled(!tajweedEnabled)}
              className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-stone-100/70 dark:hover:bg-stone-800/50 transition-colors"
            >
              <div className="min-w-0">
                <div className="text-sm font-medium text-stone-900 dark:text-stone-100">
                  {t.tajweedToggleTitle}
                </div>
                <div className="text-[11px] text-stone-500 dark:text-stone-400">
                  {t.tajweedToggleDesc}
                </div>
              </div>
              <span
                className={`inline-flex w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                  tajweedEnabled ? 'bg-[#0F5132] dark:bg-emerald-500' : 'bg-stone-300 dark:bg-stone-700'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                    tajweedEnabled ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={waqafEnabled}
              onClick={() => onChangeWaqafEnabled(!waqafEnabled)}
              className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-stone-100/70 dark:hover:bg-stone-800/50 transition-colors"
            >
              <div className="min-w-0">
                <div className="text-sm font-medium text-stone-900 dark:text-stone-100">
                  {t.waqafToggleTitle}
                </div>
                <div className="text-[11px] text-stone-500 dark:text-stone-400">
                  {t.waqafToggleDesc}
                </div>
              </div>
              <span
                className={`inline-flex w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                  waqafEnabled ? 'bg-[#0F5132] dark:bg-emerald-500' : 'bg-stone-300 dark:bg-stone-700'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                    waqafEnabled ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose()
                onOpenTajweedGuide()
              }}
              className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left text-[#0F5132] dark:text-emerald-300 hover:bg-[#0F5132]/8 dark:hover:bg-emerald-500/10 transition-colors"
            >
              <span className="text-xs font-semibold flex items-center gap-2">
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>{t.openTajweedGuide}</span>
              </span>
              <span className="text-[11px] font-medium opacity-80">→</span>
            </button>
          </div>
        </section>

        {/* Qari Selector */}
        <section>
          <h3 className="text-xs font-semibold text-stone-500 dark:text-stone-400 mb-2">
            {t.reciterHeading}
          </h3>
          <div className="divide-y divide-stone-200/70 dark:divide-stone-800/70 rounded-xl border border-stone-200 dark:border-stone-800 bg-white/80 dark:bg-[#1D201E] overflow-hidden">
            {QARIS.map((q) => {
              const active = q.id === selectedQariId
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onChangeQariId(q.id)}
                  className={`w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors ${
                    active
                      ? 'bg-[#0F5132]/8 dark:bg-emerald-500/12'
                      : 'hover:bg-stone-100/80 dark:hover:bg-stone-800/60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-stone-900 dark:text-stone-100 truncate">
                      {q.name}
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-stone-400">
                      {q.label}
                    </div>
                  </div>
                  {active && (
                    <Check className="w-4 h-4 text-[#0F5132] dark:text-emerald-400 shrink-0" />
                  )}
                </button>
              )
            })}
          </div>
        </section>

        {/* Theme */}
        <section>
          <h3 className="text-xs font-semibold text-stone-500 dark:text-stone-400 mb-2">
            {t.themeHeading}
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChangeDarkMode(false)}
              className={`min-h-[48px] px-3.5 py-2 rounded-xl border flex items-center gap-2.5 transition-colors ${
                !darkMode
                  ? 'border-[#0F5132] bg-[#0F5132]/10 text-[#0F5132]'
                  : 'border-stone-200 dark:border-stone-800 bg-white/60 dark:bg-[#1D201E] text-stone-700 dark:text-stone-300'
              }`}
            >
              <Sun className="w-4 h-4 shrink-0" />
              <span className="text-sm font-medium">{t.themeLight}</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeDarkMode(true)}
              className={`min-h-[48px] px-3.5 py-2 rounded-xl border flex items-center gap-2.5 transition-colors ${
                darkMode
                  ? 'border-emerald-400 bg-emerald-500/15 text-emerald-300'
                  : 'border-stone-200 dark:border-stone-800 bg-white/60 dark:bg-[#1D201E] text-stone-700 dark:text-stone-300'
              }`}
            >
              <Moon className="w-4 h-4 shrink-0" />
              <span className="text-sm font-medium">{t.themeDark}</span>
            </button>
          </div>
        </section>
      </div>
    </BottomSheet>
  )
}
