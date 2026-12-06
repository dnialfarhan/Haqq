import { useState, useRef, useEffect, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Bookmark, Volume2, Play, Pause, X } from 'lucide-react'
import {
  BISMILLAH_TEXT,
  type AyahData,
  type MushafPageData,
  type MushafWord,
  type SurahMeta,
  type TranslationLang,
  type UiLang,
} from '../types/quran'
import { getWaqafSpansForWords, getWaqafTypeAtWord } from '../data/waqafIbtida'
import { getUiStrings } from '../i18n/translations'
import { normalizeTajweedHtml } from '../utils/tajweed'
import { AyahEndMarker } from './AyahEndMarker'

interface MushafPageViewProps {
  pageData: MushafPageData
  surahs: SurahMeta[]
  arabicSize: number
  translationLang: TranslationLang
  uiLang: UiLang
  tajweedEnabled: boolean
  waqafEnabled: boolean
  bookmarkedKeys: Set<string>
  activeWordKey?: string | null
  playingAyahKey?: string | null
  isPlayingPage?: boolean
  onWordClick: (verseKey: string, wordPosition: number, plainWord: string) => void
  onPlayAyah: (verseKey: string) => void
  onTogglePlayPage: () => void
  onToggleBookmark: (ayah: AyahData, surahId: number, surahName: string) => void
  onChangePage: (pageNumber: number) => void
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
  bookmarkedKeys,
  activeWordKey,
  playingAyahKey,
  isPlayingPage = false,
  onWordClick,
  onPlayAyah,
  onTogglePlayPage,
  onToggleBookmark,
  onChangePage,
}: MushafPageViewProps) {
  const t = getUiStrings(uiLang)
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
    const html =
      tajweedEnabled && w.tajweedHtml ? normalizeTajweedHtml(w.tajweedHtml) : null

    return (
      <button
        key={key}
        type="button"
        onClick={() => onWordClick(w.verseKey, w.position, w.textUthmani)}
        title={t.wordClickTitle}
        className={`inline p-0 m-0 border-0 bg-transparent font-inherit text-inherit leading-normal cursor-pointer rounded-sm transition-colors hover:bg-amber-500/15 dark:hover:bg-amber-300/15 ${
          isActiveWord
            ? 'bg-amber-400/30 dark:bg-amber-300/25 underline decoration-2 decoration-amber-600 dark:decoration-amber-300 underline-offset-4'
            : isPlayingAyah
              ? 'bg-[#0F5132]/10 dark:bg-emerald-500/15'
              : ''
        }`}
        {...(html
          ? { dangerouslySetInnerHTML: { __html: html } }
          : { children: w.textUthmani })}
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
    <div className="my-3.5 first:mt-0 text-center py-2.5 px-4 rounded-xl border border-[#0F5132]/20 dark:border-emerald-500/25 bg-[#0F5132]/6 dark:bg-emerald-500/10">
      <p className="font-quran text-2xl sm:text-3xl text-stone-900 dark:text-stone-100 leading-tight">
        سورة {surah.nameArabic}
      </p>
      <p dir="ltr" className="text-xs text-stone-600 dark:text-stone-300 mt-0.5 tabular-nums">
        {surah.nameSimple} · {(uiLang === 'en' ? surah.nameEnglish : surah.nameMalay) || surah.nameMalay} ({t.ayahCount(surah.versesCount)})
      </p>
      {surah.bismillahPre && surah.id !== 1 && surah.id !== 9 && (
        <p className="font-quran text-xl sm:text-2xl text-stone-800 dark:text-stone-200 mt-1.5">
          {BISMILLAH_TEXT}
        </p>
      )}
    </div>
  )

  return (
    <div className="space-y-5">
      {/* Page Top Bar (Juz + Surah + Play Page + Quick Page Arrows) */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-stone-200/80 dark:border-stone-800/80">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#0F5132]/12 dark:bg-emerald-500/15 text-[#0F5132] dark:text-emerald-300 text-xs font-semibold tabular-nums shrink-0">
            {t.juzLabel(pageData.juzNumber)}
          </span>
          <span className="text-xs sm:text-sm font-medium text-stone-700 dark:text-stone-300 truncate">
            {pageSurahs.map((s) => s.nameSimple).join(' · ') || t.pageLabel(pageData.pageNumber)}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {showTranslations && (
            <div
              className="flex items-center rounded-xl border border-stone-200/90 dark:border-stone-800 p-0.5 bg-stone-100/80 dark:bg-stone-900/70"
              role="group"
              aria-label="Mushaf view toggle"
            >
              <button
                type="button"
                onClick={() => setPageTab('ayah')}
                className={`px-2.5 h-8 rounded-lg text-xs font-semibold transition-colors ${
                  pageTab === 'ayah'
                    ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-xs'
                    : 'text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
                }`}
              >
                {uiLang === 'en' ? 'Ayah' : 'Ayat'}
              </button>
              <button
                type="button"
                onClick={() => setPageTab('translation')}
                className={`px-2.5 h-8 rounded-lg text-xs font-semibold transition-colors ${
                  pageTab === 'translation'
                    ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-xs'
                    : 'text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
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
                ? 'border-[#0F5132] bg-[#0F5132] text-white'
                : 'border-stone-200/90 dark:border-stone-800 bg-white/70 dark:bg-[#191C1A] text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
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
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-stone-200/90 dark:border-stone-800 bg-white/70 dark:bg-[#191C1A] text-stone-700 dark:text-stone-200 disabled:opacity-35 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={pageData.pageNumber >= 604}
            onClick={() => onChangePage(pageData.pageNumber + 1)}
            aria-label={t.nextPageAria}
            title={t.nextPageAria}
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-stone-200/90 dark:border-stone-800 bg-white/70 dark:bg-[#191C1A] text-stone-700 dark:text-stone-200 disabled:opacity-35 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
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
            className="mushaf-page-frame rounded-2xl border border-stone-200/90 dark:border-stone-800/90 ring-1 ring-inset ring-stone-200/40 dark:ring-stone-800/40 bg-[#FFFDF8] dark:bg-[#161A17] px-4 py-5 sm:px-7 sm:py-7 shadow-[0_2px_16px_rgba(0,0,0,0.03)]"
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
                    className={`font-quran leading-[2.35] text-stone-900 dark:text-stone-100 ${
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
          <div className="mt-6 pt-4 border-t border-stone-200/70 dark:border-stone-800/70 flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={pageData.pageNumber <= 1}
              onClick={() => onChangePage(pageData.pageNumber - 1)}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl border border-stone-200 dark:border-stone-800 text-xs font-medium text-stone-700 dark:text-stone-200 disabled:opacity-40 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{t.prevBtn}</span>
            </button>
            <span className="text-xs font-semibold text-stone-500 dark:text-stone-400 tabular-nums">
              {t.pageLabel(pageData.pageNumber)}
            </span>
            <button
              type="button"
              disabled={pageData.pageNumber >= 604}
              onClick={() => onChangePage(pageData.pageNumber + 1)}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl border border-stone-200 dark:border-stone-800 text-xs font-medium text-stone-700 dark:text-stone-200 disabled:opacity-40 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
            >
              <span>{t.nextBtn}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </section>
        ) : (
          <section
            aria-label={t.pageTranslationsTitle(pageData.pageNumber)}
            className="rounded-2xl border border-stone-200/80 dark:border-stone-800/80 bg-white/75 dark:bg-[#191C1A]/75 divide-y divide-stone-200/70 dark:divide-stone-800/70"
          >
            <div className="px-4 py-3 flex items-center justify-between">
              <h2 className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                {t.pageTranslationsTitle(pageData.pageNumber)}
              </h2>
              <span className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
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
                    isPlayingThis ? 'bg-[#0F5132]/8 dark:bg-emerald-500/12' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0F5132] dark:text-emerald-400 tabular-nums">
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
                            ? 'text-white bg-[#0F5132] dark:bg-emerald-500 dark:text-stone-950'
                            : 'text-stone-400 hover:text-[#0F5132] dark:hover:text-emerald-400 hover:bg-stone-200/50 dark:hover:bg-stone-800/60'
                        }`}
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(v, surahId, surahName)}
                        aria-label={
                          bookmarked ? t.removeBookmarkAyah(v.verseKey) : t.bookmarkAyah(v.verseKey)
                        }
                        className={`inline-flex items-center justify-center w-10 h-10 rounded-xl transition-colors ${
                          bookmarked
                            ? 'text-[#0F5132] dark:text-emerald-400 bg-[#0F5132]/10 dark:bg-emerald-500/15'
                            : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-200/50 dark:hover:bg-stone-800/60'
                        }`}
                      >
                        <Bookmark className="w-4 h-4" fill={bookmarked ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                  </div>

                  {(translationLang === 'ms' || translationLang === 'both') && (
                    <p className="text-[14px] leading-relaxed text-stone-700 dark:text-stone-200">
                      {v.malay}
                    </p>
                  )}
                  {(translationLang === 'en' || translationLang === 'both') && (
                    <p className="text-[13px] leading-relaxed text-stone-500 dark:text-stone-400">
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
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl border border-stone-200 dark:border-stone-800 text-xs font-medium text-stone-700 dark:text-stone-200 disabled:opacity-40 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>{t.prevBtn}</span>
              </button>
              <span className="text-xs font-semibold text-stone-500 dark:text-stone-400 tabular-nums">
                {t.pageLabel(pageData.pageNumber)}
              </span>
              <button
                type="button"
                disabled={pageData.pageNumber >= 604}
                onClick={() => onChangePage(pageData.pageNumber + 1)}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl border border-stone-200 dark:border-stone-800 text-xs font-medium text-stone-700 dark:text-stone-200 disabled:opacity-40 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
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
          className="md:hidden fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-25 p-3.5 rounded-2xl border border-[#0F5132]/30 dark:border-emerald-500/35 bg-[#FAF8F5]/97 dark:bg-[#191C1A]/97 backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.14)] animate-sheet-up"
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-xs font-semibold text-[#0F5132] dark:text-emerald-400 tabular-nums">
              {peekVerse.verseKey}
            </span>
            <button
              type="button"
              onClick={() => setPeekVerseKey(null)}
              aria-label="Tutup terjemahan"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {(translationLang === 'ms' || translationLang === 'both' || translationLang === 'off') && (
            <p className="text-xs leading-relaxed text-stone-700 dark:text-stone-200">
              {peekVerse.malay}
            </p>
          )}
          {(translationLang === 'en' || translationLang === 'both') && (
            <p className="mt-1 text-[11px] leading-relaxed text-stone-500 dark:text-stone-400">
              {peekVerse.english}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
