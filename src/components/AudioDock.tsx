import { Play, Pause, Loader2, SlidersHorizontal, X } from 'lucide-react'
import type { QariOption, UiLang, ViewMode } from '../types/quran'
import { getUiStrings } from '../i18n/translations'

interface AudioDockProps {
  isPlaying: boolean
  audioLoading: boolean
  hasAudioSession: boolean
  currentTime: number
  duration: number
  currentQari: QariOption
  surahName: string
  viewMode: ViewMode
  uiLang: UiLang
  onToggleAudio: () => void
  onSeek: (time: number) => void
  onStopAudio: () => void
  onChangeViewMode: (mode: ViewMode) => void
  onOpenSettings: () => void
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

export function AudioDock({
  isPlaying,
  audioLoading,
  hasAudioSession,
  currentTime,
  duration,
  currentQari,
  surahName,
  viewMode,
  uiLang,
  onToggleAudio,
  onSeek,
  onStopAudio,
  onChangeViewMode,
  onOpenSettings,
}: AudioDockProps) {
  const t = getUiStrings(uiLang)
  const showScrubber = hasAudioSession && (isPlaying || currentTime > 0 || duration > 0)

  return (
    <>
      {/* Mobile Thumb-First Dock (< md) */}
      <div className="md:hidden fixed inset-x-0 bottom-0 z-30 border-t border-stone-200/90 dark:border-night-border bg-[#FAF8F5]/95 dark:bg-night-canvas/94 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
        {showScrubber && (
          <div className="px-4 pt-2.5 pb-1 border-b border-stone-200/70 dark:border-night-divider">
            <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-night-muted">
              <span className="truncate font-medium text-stone-700 dark:text-night-body">
                {surahName} · {currentQari.shortName}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <span className="tabular-nums">
                  {formatTime(currentTime)} / {formatTime(duration)}
                </span>
                <button
                  type="button"
                  onClick={onStopAudio}
                  aria-label={t.stopAudioAria}
                  className="inline-flex items-center justify-center w-9 h-9 -mr-1 rounded-lg text-stone-400 dark:text-night-subtle hover:text-stone-700 dark:hover:text-night-ink"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <input
              id="mobile-audio-scrubber"
              name="audioScrubber"
              type="range"
              min={0}
              max={duration > 0 ? duration : 100}
              step={1}
              value={Math.min(currentTime, duration > 0 ? duration : 100)}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label={t.audioScrubberAria}
              className="haqq-range w-full h-7"
            />
          </div>
        )}

        <div className="px-3 h-14 flex items-center justify-between gap-2">
          {/* Play/Pause Pill */}
          <button
            type="button"
            onClick={onToggleAudio}
            disabled={audioLoading}
            aria-label={isPlaying ? t.pauseSurah : t.playSurah(currentQari.name)}
            className={`min-h-[44px] px-3.5 rounded-xl flex items-center gap-2 text-xs font-semibold transition-colors shrink-0 ${
              isPlaying
                ? 'bg-[#0F5132] dark:bg-jade-fill dark:hover:bg-jade-fill-hover text-white'
                : 'bg-stone-200/70 dark:bg-night-card text-stone-800 dark:text-night-ink hover:bg-stone-200 dark:hover:bg-night-hover'
            }`}
          >
            {audioLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4" />
            )}
            <span className="max-w-[92px] truncate">
              {audioLoading ? t.loadingShort : isPlaying ? t.pauseShort : currentQari.shortName}
            </span>
          </button>

          {/* Ayat / Mushaf Segmented Switcher */}
          <div
            className="flex items-center rounded-xl border border-stone-200 dark:border-night-border p-0.5 bg-stone-100/80 dark:bg-night-well"
            role="group"
            aria-label={t.readingModeAria}
          >
            <button
              type="button"
              onClick={() => onChangeViewMode('ayah')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors ${
                viewMode === 'ayah'
                  ? 'bg-white dark:bg-night-card text-stone-900 dark:text-night-ink shadow-xs dark:ring-1 dark:ring-white/[0.06]'
                  : 'text-stone-500 dark:text-night-muted'
              }`}
            >
              {t.ayatMode}
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('mushaf')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors ${
                viewMode === 'mushaf'
                  ? 'bg-white dark:bg-night-card text-stone-900 dark:text-night-ink shadow-xs dark:ring-1 dark:ring-white/[0.06]'
                  : 'text-stone-500 dark:text-night-muted'
              }`}
            >
              {t.mushafMode}
            </button>
          </div>

          {/* Reading Settings Button */}
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t.readingSettings}
            className="inline-flex items-center justify-center w-11 h-11 rounded-xl border border-stone-200 dark:border-night-border dark:bg-night-surface/70 text-stone-700 dark:text-night-body hover:bg-stone-100 dark:hover:bg-night-hover transition-colors shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Desktop Floating Mini-Player when audio active (md+) */}
      {showScrubber && (
        <div className="hidden md:block fixed bottom-5 left-1/2 -translate-x-1/2 z-30 w-full max-w-md px-4">
          <div className="rounded-2xl border border-stone-200/90 dark:border-night-border bg-[#FAF8F5]/95 dark:bg-night-surface/95 backdrop-blur-md shadow-[0_12px_32px_rgba(0,0,0,0.12)] dark:shadow-[0_16px_40px_rgba(0,0,0,0.5)] px-4 py-2.5 flex items-center gap-3">
            <button
              type="button"
              onClick={onToggleAudio}
              disabled={audioLoading}
              aria-label={isPlaying ? t.pauseSurah : t.playSurah(currentQari.name)}
              className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#0F5132] dark:bg-jade-fill text-white hover:bg-[#0B3D26] dark:hover:bg-jade-fill-hover transition-colors shrink-0"
            >
              {audioLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4" />
              )}
            </button>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-stone-800 dark:text-night-ink truncate">
                  {surahName} · {currentQari.shortName}
                </span>
                <span className="text-[11px] text-stone-500 dark:text-night-muted tabular-nums shrink-0">
                  {formatTime(currentTime)} / {formatTime(duration)}
                </span>
              </div>
              <input
                id="desktop-audio-scrubber"
                name="audioScrubberDesktop"
                type="range"
                min={0}
                max={duration > 0 ? duration : 100}
                step={1}
                value={Math.min(currentTime, duration > 0 ? duration : 100)}
                onChange={(e) => onSeek(Number(e.target.value))}
                aria-label={t.audioScrubberAria}
                className="haqq-range w-full h-5"
              />
            </div>

            <button
              type="button"
              onClick={onStopAudio}
              aria-label={t.closeAudioAria}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-stone-400 dark:text-night-subtle hover:text-stone-700 dark:hover:text-night-ink hover:bg-stone-200/60 dark:hover:bg-night-hover transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </>
  )
}
