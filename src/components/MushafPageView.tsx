import type { CSSProperties, ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Bookmark, Volume2 } from 'lucide-react'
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
  onWordClick: (verseKey: string, wordPosition: number, plainWord: string) => void
  onPlayAyah: (verseKey: string) => void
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
  onWordClick,
  onPlayAyah,
  onToggleBookmark,
  onChangePage,
}: MushafPageViewProps) {
  const t = getUiStrings(uiLang)
  const showTranslations = translationLang !== 'off'
  const pageSurahs = pageData.surahIds
    .map((id) => surahs.find((s) => s.id === id))
    .filter((s): s is SurahMeta => Boolean(s))

  // Precompute Waqaf spans per verse on this page
  const waqafByVerse = new Map<string, ReturnType<typeof getWaqafSpansForWords>>()
  if (waqafEnabled) {
    for (const v of pageData.verses) {
      const words = v.arabic.split(/\s+/).filter(Boolean)
      waqafByVerse.set(v.verseKey, getWaqafSpansForWords(v.verseKey, words))
    }
  }

  // Group lines into continuous Surah sections for phone reflow & large desktop sizes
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

  // Scale font cleanly with user's arabicSize slider (22px - 44px)
  const mobileFontSize = Math.max(20, Math.round(arabicSize * 0.92))
  const desktopFontSize = Math.max(20, Math.round(arabicSize * 0.88))
  const useStrictFifteenLines = desktopFontSize <= 26

  const renderWordButton = (w: MushafWord, key: string) => {
    const wordKey = `${w.verseKey}:${w.position}`
    const isActiveWord = activeWordKey === wordKey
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
            ? 'bg-amber-400/28 dark:bg-amber-300/22 underline decoration-2 decoration-amber-600 dark:decoration-amber-300 underline-offset-4'
            : ''
        }`}
        {...(html
          ? { dangerouslySetInnerHTML: { __html: html } }
          : { children: w.textUthmani })}
      />
    )
  }

  const renderWordGroups = (groupedWords: WaqafGroup[]) =>
    groupedWords.map((group, gIdx) => {
      const elements: ReactNode[] = []
      for (let wIdx = 0; wIdx < group.items.length; wIdx++) {
        const w = group.items[wIdx]
        const nextW = group.items[wIdx + 1]

        // Keep an AyahEndMarker glued to its preceding word so rosettes never orphan across lines
        if (!w.isEnd && nextW?.isEnd) {
          const isLastOfGroup = wIdx + 1 === group.items.length - 1
          elements.push(
            <span key={`${w.id}-${wIdx}-end`}>
              <span className="whitespace-nowrap">
                {renderWordButton(w, `${w.id}-btn`)}
                <AyahEndMarker
                  digit={nextW.textUthmani}
                  bookmarked={bookmarkedKeys.has(nextW.verseKey)}
                  isPlaying={playingAyahKey === nextW.verseKey}
                  onClick={() => onPlayAyah(nextW.verseKey)}
                  title={t.listenAyah(nextW.verseKey)}
                />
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
              <AyahEndMarker
                digit={w.textUthmani}
                bookmarked={bookmarkedKeys.has(w.verseKey)}
                isPlaying={playingAyahKey === w.verseKey}
                onClick={() => onPlayAyah(w.verseKey)}
                title={t.listenAyah(w.verseKey)}
              />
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
    <div className="my-4 first:mt-0 text-center py-3 px-4 rounded-xl border border-[#0F5132]/20 dark:border-emerald-500/25 bg-[#0F5132]/6 dark:bg-emerald-500/10">
      <p className="font-quran text-2xl sm:text-3xl text-stone-900 dark:text-stone-100 leading-tight">
        سورة {surah.nameArabic}
      </p>
      <p dir="ltr" className="text-xs text-stone-600 dark:text-stone-300 mt-1 tabular-nums">
        {surah.nameSimple} · {(uiLang === 'en' ? surah.nameEnglish : surah.nameMalay) || surah.nameMalay} ({t.ayahCount(surah.versesCount)})
      </p>
      {surah.bismillahPre && surah.id !== 1 && surah.id !== 9 && (
        <p className="font-quran text-xl sm:text-2xl text-stone-800 dark:text-stone-200 mt-2">
          {BISMILLAH_TEXT}
        </p>
      )}
    </div>
  )

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Page Top Bar (Juz + Surah + Quick Page Arrows) */}
      <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-stone-200/80 dark:border-stone-800/80">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#0F5132]/12 dark:bg-emerald-500/15 text-[#0F5132] dark:text-emerald-300 text-xs font-semibold tabular-nums shrink-0">
            {t.juzLabel(pageData.juzNumber)}
          </span>
          <span className="text-xs sm:text-sm font-medium text-stone-700 dark:text-stone-300 truncate">
            {pageSurahs.map((s) => s.nameSimple).join(' · ') || t.pageLabel(pageData.pageNumber)}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={pageData.pageNumber <= 1}
            onClick={() => onChangePage(pageData.pageNumber - 1)}
            aria-label={t.prevPageAria}
            title={t.prevPageAria}
            className="inline-flex items-center justify-center w-11 h-11 rounded-xl border border-stone-200/90 dark:border-stone-800 bg-white/70 dark:bg-[#191C1A] text-stone-700 dark:text-stone-200 disabled:opacity-35 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={pageData.pageNumber >= 604}
            onClick={() => onChangePage(pageData.pageNumber + 1)}
            aria-label={t.nextPageAria}
            title={t.nextPageAria}
            className="inline-flex items-center justify-center w-11 h-11 rounded-xl border border-stone-200/90 dark:border-stone-800 bg-white/70 dark:bg-[#191C1A] text-stone-700 dark:text-stone-200 disabled:opacity-35 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mushaf Page + Side/Bottom Translation Grid */}
      <div className={showTranslations ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start' : ''}>
        {/* Mushaf Card */}
        <section
          aria-label={`Mushaf ${t.pageLabel(pageData.pageNumber)}`}
          className={`${
            showTranslations ? 'lg:col-span-7' : ''
          } rounded-2xl border border-stone-200/90 dark:border-stone-800/90 bg-white/85 dark:bg-[#191C1A]/85 px-4 py-5 sm:px-7 sm:py-8`}
        >
          {/* Mobile (< md) OR enlarged desktop (> 26px): Continuous Flowing Mushaf Page */}
          <div
            dir="rtl"
            className={`${useStrictFifteenLines ? 'md:hidden ' : ''}space-y-5 ${
              tajweedEnabled ? 'tajweed-enabled' : ''
            }`}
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
                    style={
                      {
                        '--mushaf-fs-mobile': `${mobileFontSize}px`,
                        '--mushaf-fs-desktop': `${desktopFontSize}px`,
                      } as CSSProperties
                    }
                    className={`mushaf-flow-text font-quran leading-[2.3] text-stone-900 dark:text-stone-100 ${
                      isFatihah ? 'text-center' : 'text-right min-[380px]:text-justify'
                    }`}
                  >
                    {renderWordGroups(grouped)}
                  </p>
                </div>
              )
            })}
          </div>

          {/* Tablet / Desktop (md+) at standard Madinah scale: Authentic 15-Line Layout */}
          {useStrictFifteenLines && (
            <div
              dir="rtl"
              className={`hidden md:block space-y-2 ${tajweedEnabled ? 'tajweed-enabled' : ''}`}
            >
              {pageData.lines.map((line) => {
                const startingSurah = line.surahStartId
                  ? surahs.find((s) => s.id === line.surahStartId)
                  : undefined
                const groupedWords = groupWordsByWaqaf(line.words, waqafEnabled, waqafByVerse)

                return (
                  <div key={line.lineNumber}>
                    {startingSurah && renderSurahBanner(startingSurah)}
                    <p
                      style={{ fontSize: `${desktopFontSize}px` }}
                      className={`font-quran leading-[2.2] text-stone-900 dark:text-stone-100 ${
                        pageData.pageNumber === 1 ? 'text-center' : 'text-justify'
                      }`}
                    >
                      {renderWordGroups(groupedWords)}
                    </p>
                  </div>
                )
              })}
            </div>
          )}

          {/* Bottom Page Footer */}
          <div className="mt-6 pt-4 border-t border-stone-200/70 dark:border-stone-800/70 flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={pageData.pageNumber <= 1}
              onClick={() => onChangePage(pageData.pageNumber - 1)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl border border-stone-200 dark:border-stone-800 text-xs font-medium text-stone-700 dark:text-stone-200 disabled:opacity-40 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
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
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl border border-stone-200 dark:border-stone-800 text-xs font-medium text-stone-700 dark:text-stone-200 disabled:opacity-40 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
            >
              <span>{t.nextBtn}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </section>

        {/* Side / Bottom Translations for the Page */}
        {showTranslations && (
          <aside
            aria-label={t.pageTranslationsTitle(pageData.pageNumber)}
            className="lg:col-span-5 rounded-2xl border border-stone-200/80 dark:border-stone-800/80 bg-white/65 dark:bg-[#191C1A]/65 divide-y divide-stone-200/70 dark:divide-stone-800/70 lg:max-h-[calc(100dvh-7rem)] lg:sticky lg:top-20 lg:overflow-y-auto"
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
                <div key={v.verseKey} className="px-4 py-3.5 space-y-1.5">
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
                        className={`inline-flex items-center justify-center w-11 h-11 rounded-xl transition-colors ${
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
                        className={`inline-flex items-center justify-center w-11 h-11 rounded-xl transition-colors ${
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
          </aside>
        )}
      </div>
    </div>
  )
}
