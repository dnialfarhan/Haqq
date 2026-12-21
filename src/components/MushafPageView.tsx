import { useState, useRef, useEffect, useLayoutEffect, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Bookmark, Volume2, Play, Pause, X } from 'lucide-react'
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
import {
  loadQcfFont,
  prefetchNeighbourFonts,
  qcfDarkPalette,
  qcfFontFamily,
  type QcfVariant,
} from '../utils/qcfFonts'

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
  readingTheme = 'vanilla',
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

  // Per-page Mushaf font (as Quran.com): every word is one glyph and every printed line is the
  // same width, so lines justify perfectly. The tajweed toggle picks the colour (v4) font.
  // Falls back to the Unicode text layout if the page has no glyph codes or the font fails.
  const qcfVariant: QcfVariant = tajweedEnabled ? 'v4' : 'v2'
  const qcfFamily = qcfFontFamily(pageData.pageNumber, qcfVariant)
  const hasGlyphs = pageData.lines.length > 0 && pageData.lines.every((l) => l.words.every((w) => w.codeV2))
  const [fontStatus, setFontStatus] = useState<Record<string, 'ready' | 'failed'>>({})
  useEffect(() => {
    if (!hasGlyphs) return
    let cancelled = false
    const page = pageData.pageNumber
    // Give up and use the text layout if the font takes too long (slow or blocked network).
    const timer = window.setTimeout(() => {
      if (!cancelled) setFontStatus((m) => (m[qcfFamily] ? m : { ...m, [qcfFamily]: 'failed' }))
    }, 8000)
    loadQcfFont(page, qcfVariant).then((ok) => {
      if (cancelled) return
      window.clearTimeout(timer)
      setFontStatus((m) => ({ ...m, [qcfFamily]: ok ? 'ready' : 'failed' }))
      if (ok) prefetchNeighbourFonts(page, qcfVariant)
    })
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [hasGlyphs, pageData.pageNumber, qcfVariant, qcfFamily])
  const glyphStatus: 'loading' | 'ready' | 'failed' = hasGlyphs
    ? (fontStatus[qcfFamily] as 'ready' | 'failed' | undefined) ?? 'loading'
    : 'failed'
  const glyphMode = glyphStatus !== 'failed'

  // Size the printed page from the Arabic size setting, then fit its lines.
  //  - At the default setting the page fills the available width (text capped at 32px).
  //  - The setting scales that size: smaller shrinks the page and keeps the printed lines;
  //    bigger grows the page card, and once a printed line can no longer fit the screen
  //    (soon on phones) the lines reflow as a wrapping paragraph instead.
  //  - In line mode, a line wider than the column first has its word gaps tightened (up to
  //    MAX_SQUEEZE em each, as Quran.com does on mobile); only then is its font scaled down.
  const pageWrapRef = useRef<HTMLDivElement>(null)
  const linesRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const wrap = pageWrapRef.current
    const root = linesRef.current
    const frame = root?.closest('section')
    if (!wrap || !root || !frame) return
    const DEFAULT_SIZE = 30 // the settings default; maps to the fitted page size
    const MAX_BASE_PX = 32
    const MAX_SQUEEZE = 0.15 // em; this font's space is ~0.22em wide

    const layout = () => {
      const available = wrap.clientWidth
      if (available === 0) return
      const cs = getComputedStyle(frame)
      const chrome =
        parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) +
        parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth)
      const compact = available < 480
      // Column width in em. Per-page glyph lines are near-constant (~15.6em plain, ~15–17em
      // tajweed), so the column is this page's widest line: every line fits exactly and all
      // share one size. Unicode text lines vary ~15–20.5em and are fitted below.
      let col = compact ? 17 : 19.5
      const glyphLines = [...root.querySelectorAll<HTMLElement>('.qcf-line')]
      for (const line of glyphLines) line.style.fontSize = ''
      if (glyphMode) {
        const currentPx = parseFloat(getComputedStyle(root).fontSize) || 16
        let widestEm = 0
        for (const line of root.querySelectorAll<HTMLElement>('.qcf-line')) {
          let w = 0
          for (const item of line.children) {
            w += item.getBoundingClientRect().width
          }
          widestEm = Math.max(widestEm, w / currentPx)
        }
        col = Math.max(15.5, widestEm + 0.05)
      }
      const fitted = (available - chrome) / col
      const fontPx = Math.min(fitted, MAX_BASE_PX) * (arabicSize / DEFAULT_SIZE)
      const reflow = fontPx > fitted * 1.01

      root.style.fontSize = `${fontPx.toFixed(2)}px`
      root.classList.toggle('mushaf-compact', compact)
      root.classList.toggle('mushaf-reflow', reflow)
      frame.style.maxWidth = reflow ? '' : `${Math.ceil(fontPx * col + chrome)}px`

      const lines = [...root.querySelectorAll<HTMLElement>('.mushaf-line')]
      for (const line of lines) {
        line.style.fontSize = ''
        line.style.wordSpacing = ''
      }
      if (reflow) return

      // Safety net for glyph lines: shrink any line that still overflows (e.g. measured
      // before the browser finished swapping in the page font).
      for (const line of glyphLines) {
        let w = 0
        for (const item of line.children) {
          w += item.getBoundingClientRect().width
        }
        const avail = line.clientWidth
        if (w > avail + 0.5) line.style.fontSize = `${(avail / w).toFixed(4)}em`
      }

      root.classList.add('mushaf-measuring')
      const fits = lines.map((line) => {
        const natural = (line.firstElementChild as HTMLElement | null)?.getBoundingClientRect().width ?? 0
        const avail = line.clientWidth * 0.99
        if (natural <= avail) return null
        const gaps = (line.firstElementChild?.textContent?.match(/ /g) ?? []).length
        const excessEm = (natural - avail) / fontPx
        const squeeze = gaps > 0 ? Math.min(MAX_SQUEEZE, excessEm / gaps) : 0
        const remaining = natural - squeeze * gaps * fontPx
        return { squeeze, scale: remaining > avail ? avail / remaining : 1 }
      })
      root.classList.remove('mushaf-measuring')
      lines.forEach((line, i) => {
        const f = fits[i]
        if (!f) return
        if (f.squeeze > 0) line.style.wordSpacing = `${(-f.squeeze / f.scale).toFixed(3)}em`
        if (f.scale < 1) line.style.fontSize = `${f.scale.toFixed(3)}em`
      })
    }

    layout()
    // Re-measure when the available width changes, and whenever a word's rendered width
    // changes: some browsers (notably Safari) apply a newly loaded page font a frame or two
    // after it reports loaded. Layout is idempotent, so the extra pass settles immediately.
    let frameId = 0
    const schedule = () => {
      cancelAnimationFrame(frameId)
      frameId = requestAnimationFrame(layout)
    }
    const ro = new ResizeObserver(schedule)
    ro.observe(wrap)
    for (const word of root.querySelectorAll('.qcf-word')) ro.observe(word, { box: 'border-box' })
    document.fonts?.ready.then(schedule)
    document.fonts?.addEventListener?.('loadingdone', schedule)
    return () => {
      cancelAnimationFrame(frameId)
      ro.disconnect()
      document.fonts?.removeEventListener?.('loadingdone', schedule)
    }
  }, [pageData, arabicSize, tajweedEnabled, waqafEnabled, pageTab, showTranslations, glyphMode, glyphStatus])

  // Precompute Waqaf spans per verse on this page
  const waqafByVerse = new Map<string, ReturnType<typeof getWaqafSpansForWords>>()
  if (waqafEnabled) {
    for (const v of pageData.verses) {
      const words = v.arabic.split(/\s+/).filter(Boolean)
      waqafByVerse.set(v.verseKey, getWaqafSpansForWords(v.verseKey, words))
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
        className={`inline p-0 m-0 border-0 bg-transparent font-inherit text-inherit leading-normal cursor-pointer rounded-sm transition-colors hover:bg-amber-500/15 dark:hover:bg-gold-accent/15 ${
          isActiveWord
            ? 'bg-amber-400/30 dark:bg-gold-accent/25 underline decoration-2 decoration-amber-600 dark:decoration-gold-bright underline-offset-4'
            : isPlayingAyah
              ? 'bg-[#0F5132]/10 dark:bg-jade-fill/22'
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

  const renderGlyph = (w: MushafWord) => {
    const isPlayingAyah = playingAyahKey === w.verseKey
    if (w.isEnd) {
      const bookmarked = bookmarkedKeys.has(w.verseKey)
      return (
        <button
          key={w.id}
          type="button"
          onClick={() => {
            onPlayAyah(w.verseKey)
            setPeekVerseKey(w.verseKey)
          }}
          title={t.listenAyah(w.verseKey)}
          aria-label={t.listenAyah(w.verseKey)}
          className={`qcf-word rounded-md transition-colors ${
            isPlayingAyah
              ? 'bg-[#0F5132]/15 dark:bg-jade-fill/30 text-[#0F5132] dark:text-jade'
              : bookmarked
                ? 'text-[#0F5132] dark:text-jade'
                : 'hover:bg-amber-500/15 dark:hover:bg-gold-accent/15'
          }`}
        >
          {w.codeV2}
        </button>
      )
    }
    const isActiveWord = activeWordKey === `${w.verseKey}:${w.position}`
    return (
      <button
        key={w.id}
        type="button"
        onClick={() => onWordClick(w.verseKey, w.position, w.textUthmani)}
        title={t.wordClickTitle}
        aria-label={w.textUthmani}
        className={`qcf-word rounded-sm transition-colors hover:bg-amber-500/15 dark:hover:bg-gold-accent/15 ${
          isActiveWord
            ? 'bg-amber-400/30 dark:bg-gold-accent/25'
            : isPlayingAyah
              ? 'bg-[#0F5132]/10 dark:bg-jade-fill/22'
              : ''
        }`}
      >
        {w.codeV2}
      </button>
    )
  }

  // One printed line: words and waqaf groups as flex items spread edge to edge. The glyphs
  // carry their own spacing, so there are no space characters.
  const renderGlyphLine = (groupedWords: WaqafGroup[]) =>
    groupedWords.map((group, gIdx) =>
      group.type ? (
        <span key={`g${gIdx}`} className={`qcf-group waqaf-${group.type}`}>
          {group.items.map(renderGlyph)}
        </span>
      ) : (
        group.items.map(renderGlyph)
      ),
    )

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
            className="hidden sm:inline-flex items-center justify-center w-10 h-10 rounded-xl border border-stone-200/90 dark:border-night-border bg-white/70 dark:bg-night-surface text-stone-700 dark:text-night-body disabled:opacity-35 hover:bg-stone-100 dark:hover:bg-night-hover transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={pageData.pageNumber >= 604}
            onClick={() => onChangePage(pageData.pageNumber + 1)}
            aria-label={t.nextPageAria}
            title={t.nextPageAria}
            className="hidden sm:inline-flex items-center justify-center w-10 h-10 rounded-xl border border-stone-200/90 dark:border-night-border bg-white/70 dark:bg-night-surface text-stone-700 dark:text-night-body disabled:opacity-35 hover:bg-stone-100 dark:hover:bg-night-hover transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Centered Mushaf Book-Page or Page Translations */}
      <div
        ref={pageWrapRef}
        className={`mx-auto ${pageTab === 'ayah' || !showTranslations ? 'max-w-5xl' : 'max-w-2xl'}`}
      >
        {pageTab === 'ayah' || !showTranslations ? (
          <section
            aria-label={`Mushaf ${t.pageLabel(pageData.pageNumber)}`}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className={`mushaf-page-frame mx-auto rounded-2xl px-3 py-5 sm:px-7 sm:py-7 ${
              readingTheme === 'mushaf'
                ? 'mushaf-paper-card mushaf-inner-frame md:p-8'
                : 'border border-stone-200/90 dark:border-night-border ring-1 ring-inset ring-stone-200/40 dark:ring-white/[0.03] bg-[#FFFDF8] dark:bg-night-surface shadow-[0_2px_16px_rgba(0,0,0,0.03)] dark:shadow-[0_6px_28px_rgba(0,0,0,0.38)]'
            }`}
          >
          {/* The printed Madani 15-line layout, each line justified edge to edge; sized in the layout effect above. */}
          <div
            ref={linesRef}
            dir="rtl"
            className={`mushaf-lines text-stone-900 dark:text-night-ink ${
              glyphMode ? `qcf-lines qcf-${qcfVariant}` : 'font-quran'
            } ${glyphStatus === 'loading' ? 'qcf-loading' : ''} ${
              !glyphMode && tajweedEnabled ? 'tajweed-enabled' : ''
            } ${pageData.pageNumber <= 2 ? 'mushaf-centered-page' : ''}`}
            style={
              glyphMode
                ? ({
                    fontFamily: `'${qcfFamily}'`,
                    '--qcf-dark-palette': qcfDarkPalette(pageData.pageNumber),
                  } as React.CSSProperties)
                : undefined
            }
            aria-busy={glyphStatus === 'loading'}
          >
            {pageData.lines.map((line) => {
              const startingSurah = line.surahStartId
                ? surahs.find((s) => s.id === line.surahStartId)
                : undefined
              const grouped = groupWordsByWaqaf(line.words, waqafEnabled, waqafByVerse)
              return (
                <div key={line.lineNumber} className="contents">
                  {startingSurah && renderSurahBanner(startingSurah)}
                  {glyphMode ? (
                    <div className={`qcf-line ${pageData.pageNumber <= 2 ? 'qcf-line-centered' : ''}`}>
                      {renderGlyphLine(grouped)}
                    </div>
                  ) : (
                    <div
                      className={`mushaf-line ${pageData.pageNumber <= 2 ? 'mushaf-line-centered' : ''}`}
                    >
                      <span>{renderWordGroups(grouped)}</span>{' '}
                    </div>
                  )}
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
