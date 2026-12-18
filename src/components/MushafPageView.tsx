import { useState, useRef, useEffect, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Bookmark, Volume2, Play, Pause, X, BookText, Repeat } from 'lucide-react'
import {
  BISMILLAH_TEXT,
  type AyahData,
  type MushafPageData,
  type MushafWord,
  type SurahMeta,
  type TranslationLang,
  type UiLang,
  type ReadingTheme,
} from '../types/quran'
import { getWaqafSpansForWords, getWaqafTypeAtWord } from '../data/waqafIbtida'
import { getUiStrings } from '../i18n/translations'
import { normalizeHafsChars, normalizeTajweedHtml } from '../utils/tajweed'
import { AyahEndMarker } from './AyahEndMarker'

interface MushafPageViewProps {
  pageData: MushafPageData
  surahs: SurahMeta[]
  arabicSize: number
  translationLang: TranslationLang
  uiLang: UiLang
  tajweedEnabled: boolean
  waqafEnabled: boolean
  readingTheme?: ReadingTheme
  bookmarkedKeys: Set<string>
  activeWordKey?: string | null
  playingAyahKey?: string | null
  /** Verse to scroll to and briefly highlight (e.g. after a search jump). */
  focusVerseKey?: string | null
  isPlayingPage?: boolean
  onWordClick: (verseKey: string, wordPosition: number, plainWord: string) => void
  onPlayAyah: (verseKey: string) => void
  onTogglePlayPage: () => void
  onToggleBookmark: (ayah: AyahData, surahId: number, surahName: string) => void
  onChangePage: (pageNumber: number) => void
  onOpenTafsir?: (verseKey: string) => void
  onRepeat?: (verseKey: string) => void
}

type WaqafGroup = {
  type: 'repeat' | 'continue' | null
  items: MushafWord[]
}

function groupWordsByWaqaf(
  words: MushafWord[],
  waqafEnabled: boolean,
  waqafByVerse: Map<string, ReturnType<typeof getWaqafSpansForWords>>,
): WaqafGroup[] {
  const grouped: WaqafGroup[] = []
  for (const w of words) {
    const spans = !w.isEnd && waqafEnabled ? waqafByVerse.get(w.verseKey) || [] : []
    const wType = !w.isEnd && waqafEnabled ? getWaqafTypeAtWord(spans, w.position) : null
    const prev = grouped[grouped.length - 1]
    if (prev && prev.type === wType) {
      prev.items.push(w)
    } else {
      grouped.push({ type: wType, items: [w] })
    }
  }
  return grouped
}

export function MushafPageView({
  pageData,
  surahs,
  arabicSize,
  translationLang,
  uiLang,
  tajweedEnabled,
  waqafEnabled,
  readingTheme = 'vanilla',
  bookmarkedKeys,
  activeWordKey,
  playingAyahKey,
  focusVerseKey = null,
  isPlayingPage = false,
  onWordClick,
  onPlayAyah,
  onTogglePlayPage,
  onToggleBookmark,
  onChangePage,
  onOpenTafsir,
  onRepeat,
}: MushafPageViewProps) {
  const t = getUiStrings(uiLang)
  const iconBtnClass =
    'inline-flex items-center justify-center w-10 h-10 rounded-xl transition-colors text-stone-400 dark:text-night-subtle hover:text-[#0F5132] dark:hover:text-jade hover:bg-stone-200/50 dark:hover:bg-night-hover'
  const renderStudyButtons = (verseKey: string) => (
    <>
      {onOpenTafsir && (
        <button
          type="button"
          onClick={() => onOpenTafsir(verseKey)}
          aria-label={t.tafsirBtn(verseKey)}
          title={t.tafsirBtn(verseKey)}
          className={iconBtnClass}
        >
          <BookText className="w-4 h-4" />
        </button>
      )}
      {onRepeat && (
        <button
          type="button"
          onClick={() => onRepeat(verseKey)}
          aria-label={t.repeatBtn(verseKey)}
          title={t.repeatBtn(verseKey)}
          className={iconBtnClass}
        >
          <Repeat className="w-4 h-4" />
        </button>
      )}
    </>
  )
  const showTranslations = translationLang !== 'off'
  const [pageTab, setPageTab] = useState<'ayah' | 'translation'>('ayah')
  const [peekVerseKey, setPeekVerseKey] = useState<string | null>(null)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)

  const pageSurahs = pageData.surahIds
    .map((id) => surahs.find((s) => s.id === id))
    .filter((s): s is SurahMeta => Boolean(s))

  // Clear mobile peek when page changes
  useEffect(() => {
    setPeekVerseKey(null)
  }, [pageData.pageNumber])

  // Sync-scroll active playing ayah in desktop translation sidebar
  useEffect(() => {
    if (!playingAyahKey) return
    const el = document.getElementById(`mushaf-trans-${playingAyahKey}`)
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [playingAyahKey])

  // Scroll the focused verse into view (pick the visible layout: mobile or desktop)
  useEffect(() => {
    if (!focusVerseKey) return
    const id = requestAnimationFrame(() => {
      const candidates = document.querySelectorAll<HTMLElement>(
        `[data-verse-key="${focusVerseKey}"]`,
      )
      const visible = Array.from(candidates).find((el) => el.offsetParent !== null)
      visible?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
    return () => cancelAnimationFrame(id)
  }, [focusVerseKey, pageData.pageNumber])

  // Precompute Waqaf spans per verse on this page
  const waqafByVerse = new Map<string, ReturnType<typeof getWaqafSpansForWords>>()
  if (waqafEnabled) {
    for (const v of pageData.verses) {
      const words = v.arabic.split(/\s+/).filter(Boolean)
      waqafByVerse.set(v.verseKey, getWaqafSpansForWords(v.verseKey, words))
    }
  }

  // Group lines into continuous Surah sections for mobile (< md)
  const flowingSections: { surahStartId?: number; words: MushafWord[] }[] = []
  for (const line of pageData.lines) {
    if (line.surahStartId) {
      flowingSections.push({ surahStartId: line.surahStartId, words: [...line.words] })
    } else {
      const last = flowingSections[flowingSections.length - 1]
      if (last) {
        last.words.push(...line.words)
      } else {
        flowingSections.push({ words: [...line.words] })
      }
    }
  }

  const peekVerse = peekVerseKey
    ? pageData.verses.find((v) => v.verseKey === peekVerseKey) ?? null
    : null

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0]
    touchStartRef.current = { x: touch.clientX, y: touch.clientY }
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return
    const touch = e.changedTouches[0]
    const dx = touch.clientX - touchStartRef.current.x
    const dy = touch.clientY - touchStartRef.current.y
    touchStartRef.current = null

    // Only trigger page turn on clear horizontal swipe
    if (Math.abs(dx) > 65 && Math.abs(dy) < 45) {
      if (dx < 0 && pageData.pageNumber < 604) {
        onChangePage(pageData.pageNumber + 1)
      } else if (dx > 0 && pageData.pageNumber > 1) {
        onChangePage(pageData.pageNumber - 1)
      }
    }
  }

  const renderWordButton = (w: MushafWord, key: string) => {
    const wordKey = `${w.verseKey}:${w.position}`
    const isActiveWord = activeWordKey === wordKey
    const isPlayingAyah = playingAyahKey === w.verseKey
    const isFocused = focusVerseKey === w.verseKey
    const html =
      tajweedEnabled && w.tajweedHtml ? normalizeTajweedHtml(w.tajweedHtml) : null

    return (
      <button
        key={key}
        type="button"
        onClick={() => onWordClick(w.verseKey, w.position, w.textUthmani)}
        title={t.wordClickTitle}
        data-verse-key={w.verseKey}
        className={`inline p-0 m-0 border-0 bg-transparent font-inherit text-inherit leading-normal cursor-pointer rounded-sm transition-colors hover:bg-amber-500/15 dark:hover:bg-gold-accent/15 ${
          isActiveWord
            ? 'bg-amber-400/30 dark:bg-gold-accent/25 underline decoration-2 decoration-amber-600 dark:decoration-gold-bright underline-offset-4'
            : isPlayingAyah
              ? 'bg-[#0F5132]/10 dark:bg-jade-fill/22'
              : isFocused
                ? 'bg-amber-300/35 dark:bg-gold-accent/25'
                : ''
        }`}
        {...(html
          ? { dangerouslySetInnerHTML: { __html: html } }
          : { children: normalizeHafsChars(w.textUthmani) })}
      />
    )
  }

  const renderAyahEnd = (w: MushafWord, key: string) => (
    <AyahEndMarker
      key={key}
      digit={w.textUthmani}
      bookmarked={bookmarkedKeys.has(w.verseKey)}
      isPlaying={playingAyahKey === w.verseKey}
      onClick={() => {
        onPlayAyah(w.verseKey)
        setPeekVerseKey(w.verseKey)
      }}
      title={t.listenAyah(w.verseKey)}
    />
  )

  const renderWordGroups = (groupedWords: WaqafGroup[]) =>
    groupedWords.map((group, gIdx) => {
      const elements: ReactNode[] = []
      for (let wIdx = 0; wIdx < group.items.length; wIdx++) {
        const w = group.items[wIdx]
        const nextW = group.items[wIdx + 1]

        if (!w.isEnd && nextW?.isEnd) {
          const isLastOfGroup = wIdx + 1 === group.items.length - 1
          elements.push(
            <span key={`${w.id}-${wIdx}-end`}>
              <span className="whitespace-nowrap">
                {renderWordButton(w, `${w.id}-btn`)}
                {renderAyahEnd(nextW, `${nextW.id}-end`)}
              </span>
              {!isLastOfGroup ? ' ' : ''}
            </span>,
          )
          wIdx += 1
          continue
        }

        const isLastOfGroup = wIdx === group.items.length - 1
        if (w.isEnd) {
          elements.push(
            <span key={`${w.id}-${wIdx}`}>
              {renderAyahEnd(w, `${w.id}-end`)}
              {!isLastOfGroup ? ' ' : ''}
            </span>,
          )
          continue
        }

        elements.push(
          <span key={`${w.id}-${wIdx}`}>
            {renderWordButton(w, `${w.id}-btn`)}
            {!isLastOfGroup ? ' ' : ''}
          </span>,
        )
      }

      const trailingSpace = gIdx < groupedWords.length - 1 ? ' ' : ''

      if (group.type === 'repeat') {
        return (
          <span key={gIdx}>
            <span className="waqaf-repeat">{elements}</span>
            {trailingSpace}
          </span>
        )
      }
      if (group.type === 'continue') {
        return (
          <span key={gIdx}>
            <span className="waqaf-continue">{elements}</span>
            {trailingSpace}
          </span>
        )
      }
      return (
        <span key={gIdx}>
          {elements}
          {trailingSpace}
        </span>
      )
    })

  const renderSurahBanner = (surah: SurahMeta) => (
    <div className="my-3.5 first:mt-0 text-center py-2.5 px-4 rounded-xl border border-[#0F5132]/20 dark:border-gold-accent/28 bg-[#0F5132]/6 dark:bg-gradient-to-b dark:from-[#1B251F] dark:to-[#151C18]">
      <p className="font-quran text-2xl sm:text-3xl text-stone-900 dark:text-night-ink leading-tight">
        سورة {surah.nameArabic}
      </p>
      <p dir="ltr" className="text-xs text-stone-600 dark:text-night-muted mt-0.5 tabular-nums">
        {surah.nameSimple} · {(uiLang === 'en' ? surah.nameEnglish : surah.nameMalay) || surah.nameMalay} ({t.ayahCount(surah.versesCount)})
      </p>
      {surah.bismillahPre && surah.id !== 1 && surah.id !== 9 && (
        <p className="font-quran text-xl sm:text-2xl text-stone-800 dark:text-night-body mt-1.5">
          {BISMILLAH_TEXT}
        </p>
      )}
    </div>
  )

  return (
    <div className="space-y-5">
      {/* Page Top Bar (Juz + Surah + Play Page + Quick Page Arrows) */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-stone-200/80 dark:border-night-divider">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#0F5132]/12 dark:bg-jade-fill/22 text-[#0F5132] dark:text-jade-soft text-xs font-semibold tabular-nums shrink-0">
            {t.juzLabel(pageData.juzNumber)}
          </span>
          <span className="text-xs sm:text-sm font-medium text-stone-700 dark:text-night-body truncate">
            {pageSurahs.map((s) => s.nameSimple).join(' · ') || t.pageLabel(pageData.pageNumber)}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {showTranslations && (
            <div
              className="flex items-center rounded-xl border border-stone-200/90 dark:border-night-border p-0.5 bg-stone-100/80 dark:bg-night-well"
              role="group"
              aria-label="Mushaf view toggle"
            >
              <button
                type="button"
                onClick={() => setPageTab('ayah')}
                className={`px-2.5 h-8 rounded-lg text-xs font-semibold transition-colors ${
                  pageTab === 'ayah'
                    ? 'bg-white dark:bg-night-card text-stone-900 dark:text-night-ink shadow-xs dark:ring-1 dark:ring-white/[0.06]'
                    : 'text-stone-500 dark:text-night-muted hover:text-stone-800 dark:hover:text-night-ink'
                }`}
              >
                {uiLang === 'en' ? 'Ayah' : 'Ayat'}
              </button>
              <button
                type="button"
                onClick={() => setPageTab('translation')}
                className={`px-2.5 h-8 rounded-lg text-xs font-semibold transition-colors ${
                  pageTab === 'translation'
                    ? 'bg-white dark:bg-night-card text-stone-900 dark:text-night-ink shadow-xs dark:ring-1 dark:ring-white/[0.06]'
                    : 'text-stone-500 dark:text-night-muted hover:text-stone-800 dark:hover:text-night-ink'
                }`}
              >
                {uiLang === 'en' ? 'Translation' : 'Terjemahan'}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onTogglePlayPage}
            className={`inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border text-xs font-semibold transition-colors ${
              isPlayingPage
                ? 'border-[#0F5132] bg-[#0F5132] dark:border-jade-fill dark:bg-jade-fill dark:hover:bg-jade-fill-hover text-white'
                : 'border-stone-200/90 dark:border-night-border bg-white/70 dark:bg-night-surface text-stone-700 dark:text-night-body hover:bg-stone-100 dark:hover:bg-night-hover'
            }`}
          >
            {isPlayingPage ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">
              {isPlayingPage
                ? uiLang === 'en' ? 'Pause Page' : 'Jeda Halaman'
                : uiLang === 'en' ? 'Play Page' : 'Mainkan Halaman'}
            </span>
          </button>

          <button
            type="button"
            disabled={pageData.pageNumber <= 1}
            onClick={() => onChangePage(pageData.pageNumber - 1)}
            aria-label={t.prevPageAria}
            title={t.prevPageAria}
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-stone-200/90 dark:border-night-border bg-white/70 dark:bg-night-surface text-stone-700 dark:text-night-body disabled:opacity-35 hover:bg-stone-100 dark:hover:bg-night-hover transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={pageData.pageNumber >= 604}
            onClick={() => onChangePage(pageData.pageNumber + 1)}
            aria-label={t.nextPageAria}
            title={t.nextPageAria}
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-stone-200/90 dark:border-night-border bg-white/70 dark:bg-night-surface text-stone-700 dark:text-night-body disabled:opacity-35 hover:bg-stone-100 dark:hover:bg-night-hover transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Centered Mushaf Book-Page or Page Translations */}
      <div className="max-w-2xl mx-auto">
        {pageTab === 'ayah' || !showTranslations ? (
          <section
            aria-label={`Mushaf ${t.pageLabel(pageData.pageNumber)}`}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className={`mushaf-page-frame rounded-2xl px-4 py-5 sm:px-7 sm:py-7 ${
              readingTheme === 'mushaf'
                ? 'mushaf-paper-card mushaf-inner-frame md:p-8'
                : 'border border-stone-200/90 dark:border-night-border ring-1 ring-inset ring-stone-200/40 dark:ring-white/[0.03] bg-[#FFFDF8] dark:bg-night-surface shadow-[0_2px_16px_rgba(0,0,0,0.03)] dark:shadow-[0_6px_28px_rgba(0,0,0,0.38)]'
            }`}
          >
          {/* Unified Flowing Mushaf Page (respects arabicSize slider & natural Quran.com spacing) */}
          <div
            dir="rtl"
            className={`space-y-5 ${tajweedEnabled ? 'tajweed-enabled' : ''}`}
          >
            {flowingSections.map((sec, sIdx) => {
              const startingSurah = sec.surahStartId
                ? surahs.find((s) => s.id === sec.surahStartId)
                : undefined
              const grouped = groupWordsByWaqaf(sec.words, waqafEnabled, waqafByVerse)
              const isFatihah = pageData.pageNumber === 1

              return (
                <div key={sIdx}>
                  {startingSurah && renderSurahBanner(startingSurah)}
                  <p
                    style={{
                      fontSize: `clamp(${Math.max(20, Math.round(arabicSize * 0.82))}px, 4.5vw, ${arabicSize}px)`,
                      wordSpacing: '0.04em',
                    }}
                    className={`font-quran leading-[2.35] text-stone-900 dark:text-night-ink ${
                      isFatihah ? 'text-center' : 'text-right sm:text-justify'
                    }`}
                  >
                    {renderWordGroups(grouped)}
                  </p>
                </div>
              )
            })}
          </div>

          {/* Bottom Page Footer */}
          <div className="mt-6 pt-4 border-t border-stone-200/70 dark:border-night-divider flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={pageData.pageNumber <= 1}
              onClick={() => onChangePage(pageData.pageNumber - 1)}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl border border-stone-200 dark:border-night-border dark:bg-night-card text-xs font-medium text-stone-700 dark:text-night-body disabled:opacity-40 hover:bg-stone-100 dark:hover:bg-night-hover transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{t.prevBtn}</span>
            </button>
            <span className="text-xs font-semibold text-stone-500 dark:text-night-muted tabular-nums">
              {t.pageLabel(pageData.pageNumber)}
            </span>
            <button
              type="button"
              disabled={pageData.pageNumber >= 604}
              onClick={() => onChangePage(pageData.pageNumber + 1)}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl border border-stone-200 dark:border-night-border dark:bg-night-card text-xs font-medium text-stone-700 dark:text-night-body disabled:opacity-40 hover:bg-stone-100 dark:hover:bg-night-hover transition-colors"
            >
              <span>{t.nextBtn}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </section>
        ) : (
          <section
            aria-label={t.pageTranslationsTitle(pageData.pageNumber)}
            className="rounded-2xl border border-stone-200/80 dark:border-night-border bg-white/75 dark:bg-night-surface divide-y divide-stone-200/70 dark:divide-night-divider"
          >
            <div className="px-4 py-3 flex items-center justify-between">
              <h2 className="text-xs font-semibold text-stone-600 dark:text-night-body">
                {t.pageTranslationsTitle(pageData.pageNumber)}
              </h2>
              <span className="text-[11px] text-stone-500 dark:text-night-muted tabular-nums">
                {t.ayahCount(pageData.verses.length)}
              </span>
            </div>

            {pageData.verses.map((v) => {
              const [surahStr] = v.verseKey.split(':')
              const surahId = Number(surahStr)
              const surahName = surahs.find((s) => s.id === surahId)?.nameSimple || `Surah ${surahId}`
              const bookmarked = bookmarkedKeys.has(v.verseKey)
              const isPlayingThis = playingAyahKey === v.verseKey

              return (
                <div
                  key={v.verseKey}
                  id={`mushaf-trans-${v.verseKey}`}
                  className={`px-4 py-3.5 space-y-1.5 transition-colors ${
                    isPlayingThis ? 'bg-[#0F5132]/8 dark:bg-jade-fill/18' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0F5132] dark:text-jade-soft tabular-nums">
                      {surahName} {v.verseKey}
                    </span>
                    <div className="flex items-center gap-0.5 -mr-2">
                      <button
                        type="button"
                        onClick={() => onPlayAyah(v.verseKey)}
                        aria-label={t.listenAyah(v.verseKey)}
                        title={t.listenAyah(v.verseKey)}
                        className={`inline-flex items-center justify-center w-10 h-10 rounded-xl transition-colors ${
                          isPlayingThis
                            ? 'text-white bg-[#0F5132] dark:bg-jade-fill'
                            : 'text-stone-400 dark:text-night-subtle hover:text-[#0F5132] dark:hover:text-jade hover:bg-stone-200/50 dark:hover:bg-night-hover'
                        }`}
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                      {renderStudyButtons(v.verseKey)}
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(v, surahId, surahName)}
                        aria-label={
                          bookmarked ? t.removeBookmarkAyah(v.verseKey) : t.bookmarkAyah(v.verseKey)
                        }
                        className={`inline-flex items-center justify-center w-10 h-10 rounded-xl transition-colors ${
                          bookmarked
                            ? 'text-[#0F5132] dark:text-jade bg-[#0F5132]/10 dark:bg-jade-fill/20'
                            : 'text-stone-400 dark:text-night-subtle hover:text-stone-700 dark:hover:text-night-ink hover:bg-stone-200/50 dark:hover:bg-night-hover'
                        }`}
                      >
                        <Bookmark className="w-4 h-4" fill={bookmarked ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                  </div>

                  {(translationLang === 'ms' || translationLang === 'both') && (
                    <p className="text-[14px] leading-relaxed text-stone-700 dark:text-night-body">
                      {v.malay}
                    </p>
                  )}
                  {(translationLang === 'en' || translationLang === 'both') && (
                    <p className="text-[13px] leading-relaxed text-stone-500 dark:text-night-muted">
                      {v.english}
                    </p>
                  )}
                </div>
              )
            })}

            {/* Bottom Page Footer */}
            <div className="px-4 py-4 flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={pageData.pageNumber <= 1}
                onClick={() => onChangePage(pageData.pageNumber - 1)}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl border border-stone-200 dark:border-night-border dark:bg-night-card text-xs font-medium text-stone-700 dark:text-night-body disabled:opacity-40 hover:bg-stone-100 dark:hover:bg-night-hover transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>{t.prevBtn}</span>
              </button>
              <span className="text-xs font-semibold text-stone-500 dark:text-night-muted tabular-nums">
                {t.pageLabel(pageData.pageNumber)}
              </span>
              <button
                type="button"
                disabled={pageData.pageNumber >= 604}
                onClick={() => onChangePage(pageData.pageNumber + 1)}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl border border-stone-200 dark:border-night-border dark:bg-night-card text-xs font-medium text-stone-700 dark:text-night-body disabled:opacity-40 hover:bg-stone-100 dark:hover:bg-night-hover transition-colors"
              >
                <span>{t.nextBtn}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}
      </div>

      {/* Mobile Quick-Peek Translation Card when tapping an Ayah Medallion */}
      {peekVerse && (
        <div
          role="region"
          aria-label={`Terjemahan ${peekVerse.verseKey}`}
          className="md:hidden fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-25 p-3.5 rounded-2xl border border-[#0F5132]/30 dark:border-jade/35 bg-[#FAF8F5]/97 dark:bg-night-surface/97 backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.14)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.5)] animate-sheet-up"
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-xs font-semibold text-[#0F5132] dark:text-jade-soft tabular-nums">
              {peekVerse.verseKey}
            </span>
            <div className="ml-auto flex items-center -my-1">{renderStudyButtons(peekVerse.verseKey)}</div>
            <button
              type="button"
              onClick={() => setPeekVerseKey(null)}
              aria-label="Tutup terjemahan"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-stone-400 dark:text-night-subtle hover:text-stone-700 dark:hover:text-night-ink"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {(translationLang === 'ms' || translationLang === 'both' || translationLang === 'off') && (
            <p className="text-xs leading-relaxed text-stone-700 dark:text-night-body">
              {peekVerse.malay}
            </p>
          )}
          {(translationLang === 'en' || translationLang === 'both') && (
            <p className="mt-1 text-[11px] leading-relaxed text-stone-500 dark:text-night-muted">
              {peekVerse.english}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
