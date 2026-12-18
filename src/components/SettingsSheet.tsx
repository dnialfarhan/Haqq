import { useEffect, useState } from 'react'
import { Check, Download, Minus, Plus, Sun, Moon, BookOpen, Globe } from 'lucide-react'
import {
  BISMILLAH_TEXT,
  QARIS,
  type TranslationLang,
  type UiLang,
  type ViewMode,
  type ReadingTheme,
} from '../types/quran'
import { getUiStrings } from '../i18n/translations'
import { downloadAllSurahsForOffline, getOfflineSurahCount } from '../services/qulService'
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
  readingTheme: ReadingTheme
  onChangeReadingTheme: (theme: ReadingTheme) => void
  tajweedEnabled: boolean
  onChangeTajweedEnabled: (enabled: boolean) => void
  waqafEnabled: boolean
  onChangeWaqafEnabled: (enabled: boolean) => void
  onOpenTajweedGuide: () => void
  transliterationEnabled: boolean
  onChangeTransliterationEnabled: (enabled: boolean) => void
  keepAwake: boolean
  onChangeKeepAwake: (enabled: boolean) => void
  onOpenGoals: () => void
}

function SwitchRow({
  checked,
  onToggle,
  title,
  desc,
}: {
  checked: boolean
  onToggle: () => void
  title: string
  desc: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-stone-100/70 dark:hover:bg-night-hover/70 transition-colors"
    >
      <div className="min-w-0">
        <div className="text-sm font-medium text-stone-900 dark:text-night-ink">{title}</div>
        <div className="text-[11px] text-stone-500 dark:text-night-muted">{desc}</div>
      </div>
      <span
        className={`inline-flex w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
          checked ? 'bg-[#0F5132] dark:bg-jade-fill' : 'bg-stone-300 dark:bg-night-border'
        }`}
      >
        <span
          className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </span>
    </button>
  )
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
  readingTheme,
  onChangeReadingTheme,
  tajweedEnabled,
  onChangeTajweedEnabled,
  waqafEnabled,
  onChangeWaqafEnabled,
  onOpenTajweedGuide,
  transliterationEnabled,
  onChangeTransliterationEnabled,
  keepAwake,
  onChangeKeepAwake,
  onOpenGoals,
}: SettingsSheetProps) {
  const t = getUiStrings(uiLang)
  const [offlineCount, setOfflineCount] = useState(0)
  const [downloadingOffline, setDownloadingOffline] = useState(false)
  const [offlineError, setOfflineError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    void getOfflineSurahCount().then(setOfflineCount)
  }, [open])

  const handleDownloadOffline = async () => {
    if (downloadingOffline) return
    setDownloadingOffline(true)
    setOfflineError(null)
    try {
      await downloadAllSurahsForOffline((done) => {
        setOfflineCount((prev) => Math.max(prev, done))
      })
      const count = await getOfflineSurahCount()
      setOfflineCount(count)
    } catch {
      setOfflineError(
        uiLang === 'ms'
          ? 'Gagal memuat turun. Semak sambungan internet anda.'
          : 'Download failed. Check your internet connection.',
      )
    } finally {
      setDownloadingOffline(false)
    }
  }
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
          <h3 className="text-xs font-semibold text-stone-500 dark:text-night-muted mb-2 flex items-center gap-1.5">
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
                      ? 'border-[#0F5132] bg-[#0F5132]/10 dark:border-jade/70 dark:bg-jade-fill/20'
                      : 'border-stone-200 dark:border-night-border bg-white/60 dark:bg-night-card hover:bg-stone-100 dark:hover:bg-night-hover'
                  }`}
                >
                  <div className="text-sm font-semibold text-stone-900 dark:text-night-ink">
                    {opt.label}
                  </div>
                  <div className="text-[11px] text-stone-500 dark:text-night-muted">
                    {opt.hint}
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        {/* Reading Mode */}
        <section>
          <h3 className="text-xs font-semibold text-stone-500 dark:text-night-muted mb-2">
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
                      ? 'border-[#0F5132] bg-[#0F5132]/10 dark:border-jade/70 dark:bg-jade-fill/20'
                      : 'border-stone-200 dark:border-night-border bg-white/60 dark:bg-night-card hover:bg-stone-100 dark:hover:bg-night-hover'
                  }`}
                >
                  <div className="text-sm font-semibold text-stone-900 dark:text-night-ink">
                    {opt.label}
                  </div>
                  <div className="text-[11px] text-stone-500 dark:text-night-muted mt-0.5">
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
            <h3 className="text-xs font-semibold text-stone-500 dark:text-night-muted">
              {t.arabicFontSize}
            </h3>
            <span className="text-xs font-medium text-stone-700 dark:text-night-body tabular-nums">
              {arabicSize}px
            </span>
          </div>

          <div className="rounded-xl border border-stone-200 dark:border-night-border bg-white/80 dark:bg-night-card p-3.5">
            {tajweedEnabled ? (
              <p
                dir="rtl"
                style={{ fontSize: `${Math.min(arabicSize, 36)}px` }}
                className="font-quran tajweed-enabled text-center leading-[2] text-stone-900 dark:text-night-ink py-2 overflow-hidden"
                dangerouslySetInnerHTML={{
                  __html:
                    'بِسْمِ <tajweed class=ham_wasl>ٱ</tajweed>للَّهِ <tajweed class=ham_wasl>ٱ</tajweed><tajweed class=laam_shamsiyah>ل</tajweed>رَّحْمَ<tajweed class=madda_normal>ـٰ</tajweed>نِ <tajweed class=ham_wasl>ٱ</tajweed><tajweed class=laam_shamsiyah>ل</tajweed>رَّح<tajweed class=madda_permissible>ِي</tajweed>مِ',
                }}
              />
            ) : (
              <p
                dir="rtl"
                style={{ fontSize: `${Math.min(arabicSize, 36)}px` }}
                className="font-quran text-center leading-[2] text-stone-900 dark:text-night-ink py-2 overflow-hidden"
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
                className="inline-flex items-center justify-center w-11 h-11 rounded-xl border border-stone-200 dark:border-night-border dark:bg-night-surface text-stone-700 dark:text-night-body disabled:opacity-40 hover:bg-stone-100 dark:hover:bg-night-hover transition-colors shrink-0"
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
                className="inline-flex items-center justify-center w-11 h-11 rounded-xl border border-stone-200 dark:border-night-border dark:bg-night-surface text-stone-700 dark:text-night-body disabled:opacity-40 hover:bg-stone-100 dark:hover:bg-night-hover transition-colors shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Translation Language */}
        <section>
          <h3 className="text-xs font-semibold text-stone-500 dark:text-night-muted mb-2">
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
                      ? 'border-[#0F5132] bg-[#0F5132]/10 dark:border-jade/70 dark:bg-jade-fill/20'
                      : 'border-stone-200 dark:border-night-border bg-white/60 dark:bg-night-card hover:bg-stone-100 dark:hover:bg-night-hover'
                  }`}
                >
                  <div className="text-xs font-semibold text-stone-900 dark:text-night-ink">
                    {opt.label}
                  </div>
                  <div className="text-[11px] text-stone-500 dark:text-night-muted">
                    {opt.desc}
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        {/* Tajweed & Waqaf Ibtida' + Color Guide button */}
        <section>
          <h3 className="text-xs font-semibold text-stone-500 dark:text-night-muted mb-2">
            {t.tajweedWaqafHeading}
          </h3>
          <div className="divide-y divide-stone-200/70 dark:divide-night-divider rounded-xl border border-stone-200 dark:border-night-border bg-white/80 dark:bg-night-card overflow-hidden">
            <button
              type="button"
              role="switch"
              aria-checked={tajweedEnabled}
              onClick={() => onChangeTajweedEnabled(!tajweedEnabled)}
              className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-stone-100/70 dark:hover:bg-night-hover/70 transition-colors"
            >
              <div className="min-w-0">
                <div className="text-sm font-medium text-stone-900 dark:text-night-ink">
                  {t.tajweedToggleTitle}
                </div>
                <div className="text-[11px] text-stone-500 dark:text-night-muted">
                  {t.tajweedToggleDesc}
                </div>
              </div>
              <span
                className={`inline-flex w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                  tajweedEnabled ? 'bg-[#0F5132] dark:bg-jade-fill' : 'bg-stone-300 dark:bg-night-border'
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
              className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-stone-100/70 dark:hover:bg-night-hover/70 transition-colors"
            >
              <div className="min-w-0">
                <div className="text-sm font-medium text-stone-900 dark:text-night-ink">
                  {t.waqafToggleTitle}
                </div>
                <div className="text-[11px] text-stone-500 dark:text-night-muted">
                  {t.waqafToggleDesc}
                </div>
              </div>
              <span
                className={`inline-flex w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                  waqafEnabled ? 'bg-[#0F5132] dark:bg-jade-fill' : 'bg-stone-300 dark:bg-night-border'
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
              className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left text-[#0F5132] dark:text-jade-soft hover:bg-[#0F5132]/8 dark:hover:bg-jade-fill/15 transition-colors"
            >
              <span className="text-xs font-semibold flex items-center gap-2">
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>{t.openTajweedGuide}</span>
              </span>
              <span className="text-[11px] font-medium opacity-80">→</span>
            </button>
          </div>
        </section>

        {/* Reading aids */}
        <section>
          <h3 className="text-xs font-semibold text-stone-500 dark:text-night-muted mb-2">
            {t.readingAidsHeading}
          </h3>
          <div className="divide-y divide-stone-200/70 dark:divide-night-divider rounded-xl border border-stone-200 dark:border-night-border bg-white/80 dark:bg-night-card overflow-hidden">
            <SwitchRow
              checked={transliterationEnabled}
              onToggle={() => onChangeTransliterationEnabled(!transliterationEnabled)}
              title={t.transliterationTitle}
              desc={t.transliterationDesc}
            />
            <SwitchRow
              checked={keepAwake}
              onToggle={() => onChangeKeepAwake(!keepAwake)}
              title={t.keepAwakeTitle}
              desc={t.keepAwakeDesc}
            />
            <button
              type="button"
              onClick={() => {
                onClose()
                onOpenGoals()
              }}
              className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left text-[#0F5132] dark:text-jade-soft hover:bg-[#0F5132]/8 dark:hover:bg-jade-fill/15 transition-colors"
            >
              <span className="text-xs font-semibold">{t.goalTitle}</span>
              <span className="text-[11px] font-medium opacity-80">→</span>
            </button>
          </div>
        </section>

        {/* Qari Selector */}
        <section>
          <h3 className="text-xs font-semibold text-stone-500 dark:text-night-muted mb-2">
            {t.reciterHeading}
          </h3>
          <div className="divide-y divide-stone-200/70 dark:divide-night-divider rounded-xl border border-stone-200 dark:border-night-border bg-white/80 dark:bg-night-card overflow-hidden">
            {QARIS.map((q) => {
              const active = q.id === selectedQariId
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onChangeQariId(q.id)}
                  className={`w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors ${
                    active
                      ? 'bg-[#0F5132]/8 dark:bg-jade-fill/20'
                      : 'hover:bg-stone-100/80 dark:hover:bg-night-hover/70'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-stone-900 dark:text-night-ink truncate">
                      {q.name}
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-night-muted">
                      {q.label}
                    </div>
                  </div>
                  {active && (
                    <Check className="w-4 h-4 text-[#0F5132] dark:text-jade shrink-0" />
                  )}
                </button>
              )
            })}
          </div>
        </section>

        {/* Theme */}
        <section>
          <h3 className="text-xs font-semibold text-stone-500 dark:text-night-muted mb-2">
            {t.themeHeading}
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChangeDarkMode(false)}
              className={`min-h-[48px] px-3.5 py-2 rounded-xl border flex items-center gap-2.5 transition-colors ${
                !darkMode
                  ? 'border-[#0F5132] bg-[#0F5132]/10 text-[#0F5132]'
                  : 'border-stone-200 dark:border-night-border bg-white/60 dark:bg-night-card text-stone-700 dark:text-night-body hover:dark:bg-night-hover'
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
                  ? 'border-jade/70 bg-jade-fill/20 text-jade-soft'
                  : 'border-stone-200 dark:border-night-border bg-white/60 dark:bg-night-card text-stone-700 dark:text-night-body'
              }`}
            >
              <Moon className="w-4 h-4 shrink-0" />
              <span className="text-sm font-medium">{t.themeDark}</span>
            </button>
          </div>
        </section>

        {/* Reading Surface Theme */}
        <section>
          <h3 className="text-xs font-semibold text-stone-500 dark:text-night-muted mb-2">
            {uiLang === 'ms' ? 'Gaya Paparan' : 'Reading Style'}
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                {
                  value: 'vanilla',
                  label: 'Vanilla',
                  desc: uiLang === 'ms' ? 'Bersih & minimal' : 'Clean & minimal',
                },
                {
                  value: 'mushaf',
                  label: uiLang === 'ms' ? 'Kertas Mushaf' : 'Mushaf Paper',
                  desc: uiLang === 'ms' ? 'Tekstur kertas & bingkai' : 'Paper & Quranic border',
                },
              ] as const
            ).map((opt) => {
              const active = readingTheme === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangeReadingTheme(opt.value)}
                  className={`min-h-[54px] px-3.5 py-2 rounded-xl border text-left transition-colors ${
                    active
                      ? 'border-[#0F5132] bg-[#0F5132]/10 dark:border-jade/70 dark:bg-jade-fill/20'
                      : 'border-stone-200 dark:border-night-border bg-white/60 dark:bg-night-card hover:bg-stone-100 dark:hover:bg-night-hover'
                  }`}
                >
                  <div className="text-sm font-medium text-stone-900 dark:text-night-ink">
                    {opt.label}
                  </div>
                  <div className="text-[11px] text-stone-500 dark:text-night-muted">
                    {opt.desc}
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        {/* Offline Quran */}
        <section>
          <h3 className="text-xs font-semibold text-stone-500 dark:text-night-muted mb-2">
            {uiLang === 'ms' ? 'Bacaan Luar Talian' : 'Offline Reading'}
          </h3>
          <div className="rounded-xl border border-stone-200 dark:border-night-border bg-white/80 dark:bg-night-card p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-medium text-stone-900 dark:text-night-ink">
                  {uiLang === 'ms' ? 'Simpan Al-Quran (114 Surah)' : 'Save Al-Quran (114 Surahs)'}
                </div>
                <div className="text-[11px] text-stone-500 dark:text-night-muted">
                  {offlineCount >= 114
                    ? uiLang === 'ms'
                      ? 'Semua 114 surah sedia untuk dibaca luar talian'
                      : 'All 114 surahs ready for offline reading'
                    : uiLang === 'ms'
                      ? `${offlineCount} / 114 surah disimpan`
                      : `${offlineCount} / 114 surahs saved`}
                </div>
              </div>
              <button
                type="button"
                disabled={downloadingOffline || offlineCount >= 114}
                onClick={handleDownloadOffline}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F5132] text-white dark:bg-jade-fill hover:bg-[#0c4228] dark:hover:bg-jade-fill-hover disabled:opacity-60 transition-colors shrink-0"
              >
                {offlineCount >= 114 ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    {uiLang === 'ms' ? 'Selesai' : 'Saved'}
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    {downloadingOffline
                      ? `${offlineCount}/114`
                      : uiLang === 'ms'
                        ? 'Muat Turun'
                        : 'Download'}
                  </>
                )}
              </button>
            </div>
            {offlineError && (
              <p className="text-[11px] text-red-600 dark:text-red-400">{offlineError}</p>
            )}
          </div>
        </section>
      </div>
    </BottomSheet>
  )
}
