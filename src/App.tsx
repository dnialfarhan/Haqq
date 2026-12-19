import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import {
  Moon,
  Sun,
  Play,
  Pause,
  SlidersHorizontal,
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Loader2,
  RotateCcw,
  Volume2,
  BookOpen,
  X,
  Clock,
  Home,
  BookText,
  Repeat,
} from 'lucide-react'
import {
  BISMILLAH_TEXT,
  QARIS,
  type AyahData,
  type BookmarkItem,
  type MushafPageData,
  type ReadingProgress,
  type RecentReadItem,
  type RepeatPlan,
  type SurahMeta,
  type TranslationLang,
  type UiLang,
  type ViewMode,
} from './types/quran'
import {
  fetchSurahList,
  fetchSurahAyahs,
  fetchSurahAudioUrl,
  fetchAyahAudioUrl,
  getWordAudioUrl,
  fetchMushafPage,
  fetchSurahFirstPage,
  fetchVersePage,
  fetchSurahTransliteration,
} from './services/qulService'
import {
  RECENT_MAX,
  loadBookmarks,
  loadPreferences,
  loadRecent,
  saveBookmarks,
  savePreferences,
  saveRecent,
} from './utils/storage'
import { getUiStrings } from './i18n/translations'
import { SurahSheet } from './components/SurahSheet'
import { BookmarksSheet } from './components/BookmarksSheet'
import { SettingsSheet } from './components/SettingsSheet'
import { PrayerTimesSheet } from './components/PrayerTimesSheet'
import { HomePage } from './components/HomePage'
import { loadPrayerPrefs, type PrayerPrefs } from './services/prayerService'
import { TajweedGuideSheet } from './components/TajweedGuideSheet'
import { AudioDock } from './components/AudioDock'
import { ReadingSkeleton } from './components/ReadingSkeleton'
import { ArabicText } from './components/ArabicText'
import { AyahEndMarker } from './components/AyahEndMarker'
import { MushafPageView } from './components/MushafPageView'
import { toArabicIndic } from './utils/tajweed'
import { TafsirSheet } from './components/TafsirSheet'
import { RepeatSheet } from './components/RepeatSheet'
import { GoalSheet } from './components/GoalSheet'
import { loadProgress, markPageRead, saveProgress, startNewKhatam } from './utils/progress'
import { PAGE_STARTS, pageOfVerse } from './data/mushafPages'

/** One pass over a memorisation range: each ayah repeated `perAyah` times. */
function buildRepeatQueue(plan: RepeatPlan): string[] {
  const keys: string[] = []
  for (let a = plan.fromAyah; a <= plan.toAyah; a++) {
    for (let r = 0; r < plan.perAyah; r++) keys.push(`${plan.surahId}:${a}`)
  }
  return keys
}

export function App() {
  const [initialPrefs] = useState(() => loadPreferences())

  const [uiLang, setUiLang] = useState<UiLang>(initialPrefs.uiLang)
  const [darkMode, setDarkMode] = useState<boolean>(initialPrefs.darkMode)
  const [viewMode, setViewMode] = useState<ViewMode>(initialPrefs.viewMode)
  const [arabicSize, setArabicSize] = useState<number>(initialPrefs.arabicSize)
  const [translationLang, setTranslationLang] = useState<TranslationLang>(
    initialPrefs.translationLang,
  )
  const [selectedQariId, setSelectedQariId] = useState<string>(initialPrefs.selectedQariId)
  const [currentSurahId, setCurrentSurahId] = useState<number>(initialPrefs.lastSurahId)
  const [currentPageNumber, setCurrentPageNumber] = useState<number>(initialPrefs.lastPageNumber)
  const [tajweedEnabled, setTajweedEnabled] = useState<boolean>(initialPrefs.tajweedEnabled)
  const [waqafEnabled, setWaqafEnabled] = useState<boolean>(initialPrefs.waqafEnabled)
  const [readingTheme, setReadingTheme] = useState(initialPrefs.readingTheme)
  const [transliterationEnabled, setTransliterationEnabled] = useState<boolean>(
    initialPrefs.transliterationEnabled,
  )
  const [keepAwake, setKeepAwake] = useState<boolean>(initialPrefs.keepAwake)
  const [tafsirId, setTafsirId] = useState<number>(initialPrefs.tafsirId)

  const t = useMemo(() => getUiStrings(uiLang), [uiLang])

  const [surahs, setSurahs] = useState<SurahMeta[]>([])
  const [ayahs, setAyahs] = useState<AyahData[]>([])
  const [mushafPage, setMushafPage] = useState<MushafPageData | null>(null)
  const [pageLoading, setPageLoading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadNonce, setReloadNonce] = useState(0)

  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() => loadBookmarks())
  const bookmarkedKeys = useMemo(
    () => new Set(bookmarks.map((b) => b.verseKey)),
    [bookmarks],
  )
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const pendingScrollAyahRef = useRef<number | null>(null)

  const [surahSheetOpen, setSurahSheetOpen] = useState(false)
  const [bookmarksSheetOpen, setBookmarksSheetOpen] = useState(false)
  const [settingsSheetOpen, setSettingsSheetOpen] = useState(false)
  const [prayerSheetOpen, setPrayerSheetOpen] = useState(false)
  const [showHome, setShowHome] = useState(true)
  const [prayerPrefs, setPrayerPrefs] = useState<PrayerPrefs>(() => loadPrayerPrefs())
  const [tajweedGuideOpen, setTajweedGuideOpen] = useState(false)
  const [tafsirVerseKey, setTafsirVerseKey] = useState<string | null>(null)
  const [repeatOriginKey, setRepeatOriginKey] = useState<string | null>(null)
  const [goalSheetOpen, setGoalSheetOpen] = useState(false)

  // Reading goal / khatam progress (pages counted automatically)
  const [progress, setProgress] = useState<ReadingProgress>(() => loadProgress())
  useEffect(() => {
    saveProgress(progress)
  }, [progress])

  // Transliteration lines for the open surah (Ayat mode)
  const [translit, setTranslit] = useState<{ surahId: number; lines: string[] } | null>(null)

  // Automatic last-read tracking ("continue where you left off" + recent history)
  const [recent, setRecent] = useState<RecentReadItem[]>(() => loadRecent())
  // Ayat mode: topmost visible ayah (set by an IntersectionObserver)
  const [ayahReadingPos, setAyahReadingPos] = useState<{
    surahId: number
    ayahNumber: number
  } | null>(null)

  // Verse briefly highlighted after a search / resume / bookmark jump
  const [focusVerseKey, setFocusVerseKey] = useState<string | null>(null)
  const focusTimerRef = useRef<number | null>(null)
  const currentPageRef = useRef(currentPageNumber)
  const viewModeRef = useRef(viewMode)
  useEffect(() => {
    currentPageRef.current = currentPageNumber
    viewModeRef.current = viewMode
  }, [currentPageNumber, viewMode])

  const [isPlaying, setIsPlaying] = useState(false)
  const [audioLoading, setAudioLoading] = useState(false)
  const [hasAudioSession, setHasAudioSession] = useState(false)
  const [audioCurrentTime, setAudioCurrentTime] = useState(0)
  const [audioDuration, setAudioDuration] = useState(0)
  const [audioError, setAudioError] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const [activeWord, setActiveWord] = useState<{
    key: string
    verseKey: string
    position: number
    text: string
  } | null>(null)
  const [playingAyahKey, setPlayingAyahKey] = useState<string | null>(null)
  const snippetAudioRef = useRef<HTMLAudioElement | null>(null)

  // Sync dark mode class and browser theme-color meta
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
    const themeMeta = document.querySelector('meta[name="theme-color"]')
    if (themeMeta) {
      themeMeta.setAttribute('content', darkMode ? '#0D110F' : '#FAF8F5')
    }
  }, [darkMode])

  // Sync document language & title
  useEffect(() => {
    document.documentElement.lang = uiLang
    document.title = t.pageTitle
  }, [uiLang, t.pageTitle])

  // Persist user preferences
  useEffect(() => {
    savePreferences({
      uiLang,
      darkMode,
      viewMode,
      arabicSize,
      translationLang,
      selectedQariId,
      lastSurahId: currentSurahId,
      lastPageNumber: currentPageNumber,
      tajweedEnabled,
      waqafEnabled,
      readingTheme,
      transliterationEnabled,
      keepAwake,
      tafsirId,
    })
  }, [
    uiLang,
    darkMode,
    viewMode,
    arabicSize,
    translationLang,
    selectedQariId,
    currentSurahId,
    currentPageNumber,
    tajweedEnabled,
    waqafEnabled,
    readingTheme,
    transliterationEnabled,
    keepAwake,
    tafsirId,
  ])

  // Persist bookmarks
  useEffect(() => {
    saveBookmarks(bookmarks)
  }, [bookmarks])

  // Persist recent reading history
  useEffect(() => {
    saveRecent(recent)
  }, [recent])

  // Fetch 114 surah metadata once
  useEffect(() => {
    fetchSurahList()
      .then(setSurahs)
      .catch(() => setError(getUiStrings(uiLang).surahListLoadError))
  }, [uiLang])

  // Stop & reset audio cleanly
  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
    }
    setIsPlaying(false)
    setHasAudioSession(false)
    setAudioCurrentTime(0)
    setAudioDuration(0)
    setAudioError(null)
  }, [])

  // Fetch Surah ayahs when surah changes or user retries
  useEffect(() => {
    let cancelled = false

    fetchSurahAyahs(currentSurahId)
      .then((data) => {
        if (cancelled) return
        setAyahs(data)
        setError(null)
        setLoading(false)
        if (pendingScrollAyahRef.current !== null) {
          const targetAyah = pendingScrollAyahRef.current
          pendingScrollAyahRef.current = null
          requestAnimationFrame(() => {
            document
              .getElementById(`ayah-${targetAyah}`)
              ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
          })
        }
      })
      .catch(() => {
        if (cancelled) return
        setError(getUiStrings(uiLang).surahLoadError(currentSurahId))
        setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [currentSurahId, reloadNonce, uiLang])

  // Fetch Mushaf page when in Mushaf (Halaman 1-604) mode
  useEffect(() => {
    if (viewMode !== 'mushaf') return
    let cancelled = false

    fetchMushafPage(currentPageNumber)
      .then((data) => {
        if (cancelled) return
        setMushafPage(data)
        setError(null)
        setPageLoading(false)
      })
      .catch(() => {
        if (cancelled) return
        setError(getUiStrings(uiLang).pageLoadError(currentPageNumber))
        setPageLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [viewMode, currentPageNumber, reloadNonce, uiLang])

  // Cleanup audio elements on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current.src = ''
      }
      if (snippetAudioRef.current) {
        snippetAudioRef.current.pause()
        snippetAudioRef.current.src = ''
      }
    }
  }, [])

  const [isPlayingPage, setIsPlayingPage] = useState(false)
  const pageQueueRef = useRef<string[]>([])

  // Memorisation (hafazan) repeat session layered on the same ayah queue
  const [repeatSession, setRepeatSession] = useState<{
    plan: RepeatPlan
    played: number
    total: number | null
  } | null>(null)
  const repeatPlanRef = useRef<RepeatPlan | null>(null)
  const repeatLoopsLeftRef = useRef(0)

  const stopSnippetAudio = useCallback(() => {
    pageQueueRef.current = []
    repeatPlanRef.current = null
    setRepeatSession(null)
    setIsPlayingPage(false)
    if (snippetAudioRef.current) {
      snippetAudioRef.current.pause()
      snippetAudioRef.current.currentTime = 0
    }
    setPlayingAyahKey(null)
    setActiveWord(null)
  }, [])

  const playVerseInQueue = useCallback(
    async (verseKey: string) => {
      try {
        setPlayingAyahKey(verseKey)
        const recitationId =
          repeatPlanRef.current?.recitationId ??
          QARIS.find((q) => q.id === selectedQariId)?.recitationId ??
          QARIS[0].recitationId
        const url = await fetchAyahAudioUrl(recitationId, verseKey)
        if (!url) throw new Error('No ayah audio URL')
        if (!snippetAudioRef.current) {
          snippetAudioRef.current = new Audio()
        }
        const audio = snippetAudioRef.current
        audio.onended = () => {
          const plan = repeatPlanRef.current
          // Refill the queue for another pass over the memorisation range
          if (pageQueueRef.current.length === 0 && plan) {
            if (plan.rangeLoops === 0 || repeatLoopsLeftRef.current > 1) {
              if (plan.rangeLoops !== 0) repeatLoopsLeftRef.current -= 1
              pageQueueRef.current = buildRepeatQueue(plan)
            }
          }
          if (pageQueueRef.current.length > 0) {
            const nextKey = pageQueueRef.current.shift()!
            if (plan) setRepeatSession((s) => (s ? { ...s, played: s.played + 1 } : s))
            playVerseInQueue(nextKey)
          } else {
            repeatPlanRef.current = null
            setRepeatSession(null)
            setIsPlayingPage(false)
            setPlayingAyahKey(null)
          }
        }
        audio.onerror = () => {
          pageQueueRef.current = []
          repeatPlanRef.current = null
          setRepeatSession(null)
          setIsPlayingPage(false)
          setPlayingAyahKey(null)
          setAudioError(t.ayahAudioUnavailable(verseKey))
        }
        audio.src = url
        await audio.play()
      } catch {
        pageQueueRef.current = []
        repeatPlanRef.current = null
        setRepeatSession(null)
        setIsPlayingPage(false)
        setPlayingAyahKey(null)
        setAudioError(t.ayahAudioUnavailable(verseKey))
      }
    },
    [selectedQariId, t],
  )

  const startRepeat = useCallback(
    (plan: RepeatPlan) => {
      stopSnippetAudio()
      if (audioRef.current && isPlaying) {
        audioRef.current.pause()
        setIsPlaying(false)
      }
      setAudioError(null)
      const keys = buildRepeatQueue(plan)
      if (keys.length === 0) return
      repeatPlanRef.current = plan
      repeatLoopsLeftRef.current = plan.rangeLoops
      setRepeatSession({
        plan,
        played: 1,
        total: plan.rangeLoops === 0 ? null : keys.length * plan.rangeLoops,
      })
      const first = keys.shift()!
      pageQueueRef.current = keys
      playVerseInQueue(first)
    },
    [stopSnippetAudio, isPlaying, playVerseInQueue],
  )

  const handleTogglePlayPage = useCallback(() => {
    if (!mushafPage || mushafPage.verses.length === 0) return

    if (isPlayingPage) {
      stopSnippetAudio()
      return
    }

    if (audioRef.current && isPlaying) {
      audioRef.current.pause()
      setIsPlaying(false)
    }

    setAudioError(null)
    setActiveWord(null)
    repeatPlanRef.current = null
    setRepeatSession(null)
    const keys = mushafPage.verses.map((v) => v.verseKey)
    const first = keys.shift()!
    pageQueueRef.current = keys
    setIsPlayingPage(true)
    playVerseInQueue(first)
  }, [mushafPage, isPlayingPage, isPlaying, stopSnippetAudio, playVerseInQueue])

  // Keyboard ArrowLeft / ArrowRight page navigation in Mushaf mode
  useEffect(() => {
    if (viewMode !== 'mushaf') return
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key === 'ArrowRight' && currentPageNumber < 604) {
        stopSnippetAudio()
        setCurrentPageNumber((p) => Math.min(604, p + 1))
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } else if (e.key === 'ArrowLeft' && currentPageNumber > 1) {
        stopSnippetAudio()
        setCurrentPageNumber((p) => Math.max(1, p - 1))
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [viewMode, currentPageNumber, stopSnippetAudio])

  const ensureSnippetAudio = () => {
    if (!snippetAudioRef.current) {
      const audio = new Audio()
      audio.onended = () => {
        setPlayingAyahKey(null)
      }
      audio.onerror = () => {
        setPlayingAyahKey(null)
        setAudioError(t.wordAudioUnavailable)
      }
      snippetAudioRef.current = audio
    }
    return snippetAudioRef.current
  }

  /** Drop any running page/repeat queue before a one-off snippet takes over the player. */
  const clearQueue = () => {
    pageQueueRef.current = []
    repeatPlanRef.current = null
    setRepeatSession(null)
    setIsPlayingPage(false)
  }

  const handleWordClick = async (verseKey: string, wordPosition: number, plainWord: string) => {
    clearQueue()
    if (audioRef.current && isPlaying) {
      audioRef.current.pause()
      setIsPlaying(false)
    }
    setPlayingAyahKey(null)
    setAudioError(null)
    const wordKey = `${verseKey}:${wordPosition}`
    setActiveWord({ key: wordKey, verseKey, position: wordPosition, text: plainWord })

    try {
      const audio = ensureSnippetAudio()
      audio.src = getWordAudioUrl(verseKey, wordPosition)
      await audio.play()
    } catch {
      setAudioError(t.wordPronounceError)
    }
  }

  const handlePlayAyah = async (verseKey: string) => {
    clearQueue()
    if (audioRef.current && isPlaying) {
      audioRef.current.pause()
      setIsPlaying(false)
    }
    setAudioError(null)

    if (playingAyahKey === verseKey && snippetAudioRef.current && !snippetAudioRef.current.paused) {
      snippetAudioRef.current.pause()
      setPlayingAyahKey(null)
      return
    }

    try {
      setPlayingAyahKey(verseKey)
      const url = await fetchAyahAudioUrl(currentQari.recitationId, verseKey)
      if (!url) throw new Error('No ayah audio URL')
      const audio = ensureSnippetAudio()
      audio.src = url
      await audio.play()
    } catch {
      setPlayingAyahKey(null)
      setAudioError(t.ayahAudioUnavailable(verseKey))
    }
  }

  const currentSurah = surahs.find((s) => s.id === currentSurahId)
  const prevSurah = surahs.find((s) => s.id === currentSurahId - 1)
  const nextSurah = surahs.find((s) => s.id === currentSurahId + 1)
  const currentQari = QARIS.find((q) => q.id === selectedQariId) || QARIS[0]

  const verseCount = currentSurah?.versesCount ?? ayahs.length
  const showBismillah =
    !loading &&
    ayahs.length > 0 &&
    (currentSurah?.bismillahPre ?? (currentSurahId !== 1 && currentSurahId !== 9))

  const toggleAudio = async () => {
    if (!audioRef.current) {
      const audio = new Audio()
      audio.onended = () => setIsPlaying(false)
      audio.ontimeupdate = () => setAudioCurrentTime(audio.currentTime)
      audio.onloadedmetadata = () => setAudioDuration(audio.duration || 0)
      audio.onerror = () => {
        setIsPlaying(false)
        setAudioLoading(false)
        setAudioError(t.audioUnavailable)
      }
      audioRef.current = audio
    }

    if (isPlaying) {
      audioRef.current.pause()
      setIsPlaying(false)
      return
    }

    try {
      setAudioError(null)
      setAudioLoading(true)
      const url = await fetchSurahAudioUrl(currentQari.recitationId, currentSurahId)
      if (!url) throw new Error('No audio URL')
      if (audioRef.current.src !== url) {
        audioRef.current.src = url
        setAudioCurrentTime(0)
        setAudioDuration(0)
      }
      await audioRef.current.play()
      setIsPlaying(true)
      setHasAudioSession(true)
    } catch {
      setAudioError(t.audioUnavailable)
    } finally {
      setAudioLoading(false)
    }
  }

  const handleSeek = (time: number) => {
    if (!audioRef.current) return
    audioRef.current.currentTime = time
    setAudioCurrentTime(time)
  }

  const handleQariChange = (qariId: string) => {
    setSelectedQariId(qariId)
    stopAudio()
  }

  const loadSurah = useCallback(
    (id: number, scrollToTop = true) => {
      setLoading(true)
      setError(null)
      stopAudio()
      setCurrentSurahId(id)
      if (scrollToTop) {
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }
    },
    [stopAudio],
  )

  const handleSelectSurah = (id: number) => {
    setShowHome(false)
    if (id !== currentSurahId) {
      loadSurah(id, true)
    }
    if (viewMode === 'mushaf') {
      setPageLoading(true)
      fetchSurahFirstPage(id)
        .then((pageNum) => {
          setCurrentPageNumber(pageNum)
        })
        .catch(() => {
          setPageLoading(false)
        })
    }
  }

  const handleSelectPage = (pageNumber: number) => {
    const clamped = Math.min(604, Math.max(1, pageNumber))
    setShowHome(false)
    // Only show the skeleton if the page fetch effect will actually re-run
    if (clamped !== currentPageNumber || viewMode !== 'mushaf') setPageLoading(true)
    setViewMode('mushaf')
    setError(null)
    setCurrentPageNumber(clamped)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleChangeViewMode = (mode: ViewMode) => {
    if (mode === 'mushaf' && viewMode !== 'mushaf') {
      setPageLoading(true)
      fetchSurahFirstPage(currentSurahId)
        .then((pageNum) => {
          setCurrentPageNumber(pageNum)
        })
        .catch(() => {
          setPageLoading(false)
        })
    }
    setViewMode(mode)
  }

  const handleRetryLoad = () => {
    if (viewMode === 'mushaf') {
      setPageLoading(true)
    } else {
      setLoading(true)
    }
    setError(null)
    setReloadNonce((n) => n + 1)
  }

  const isBookmarked = (verseKey: string) =>
    bookmarks.some((b) => b.verseKey === verseKey)

  const toggleBookmark = (
    ayah: AyahData,
    surahIdOverride?: number,
    surahNameOverride?: string,
  ) => {
    const targetSurahId = surahIdOverride ?? currentSurahId
    const targetSurahName =
      surahNameOverride ?? currentSurah?.nameSimple ?? `Surah ${targetSurahId}`

    setBookmarks((prev) => {
      const exists = prev.some((b) => b.verseKey === ayah.verseKey)
      if (exists) {
        return prev.filter((b) => b.verseKey !== ayah.verseKey)
      }
      const nextItem: BookmarkItem = {
        verseKey: ayah.verseKey,
        surahId: targetSurahId,
        ayahNumber: ayah.number,
        surahName: targetSurahName,
        arabic: ayah.arabic,
        malay: ayah.malay,
        english: ayah.english,
        savedAt: Date.now(),
      }
      return [nextItem, ...prev]
    })
  }

  const handleRemoveBookmark = (verseKey: string) => {
    setBookmarks((prev) => prev.filter((b) => b.verseKey !== verseKey))
  }

  const flashVerse = useCallback((verseKey: string) => {
    setFocusVerseKey(verseKey)
    if (focusTimerRef.current !== null) window.clearTimeout(focusTimerRef.current)
    focusTimerRef.current = window.setTimeout(() => {
      setFocusVerseKey(null)
      focusTimerRef.current = null
    }, 2600)
  }, [])

  useEffect(() => {
    return () => {
      if (focusTimerRef.current !== null) window.clearTimeout(focusTimerRef.current)
    }
  }, [])

  /** Open the reader at a specific surah/ayah, in the given (or current) reading mode. */
  const goToVerse = useCallback(
    (surahId: number, ayahNumber = 1, mode: ViewMode = viewModeRef.current, flash = true) => {
      const verseKey = `${surahId}:${ayahNumber}`
      setShowHome(false)
      setError(null)
      stopSnippetAudio()

      if (mode === 'mushaf') {
        if (surahId !== currentSurahId) loadSurah(surahId, false)
        fetchVersePage(verseKey)
          .catch(() => fetchSurahFirstPage(surahId))
          .then((page) => {
            if (page !== currentPageRef.current || viewModeRef.current !== 'mushaf') {
              setPageLoading(true)
            }
            setViewMode('mushaf')
            setCurrentPageNumber(page)
            if (flash) flashVerse(verseKey)
            else window.scrollTo({ top: 0, behavior: 'smooth' })
          })
        return
      }

      setViewMode('ayah')
      if (surahId === currentSurahId && !loading && ayahs.length > 0) {
        // Wait for the reader to mount (it may be coming back from the home page)
        window.setTimeout(() => {
          document
            .getElementById(`ayah-${ayahNumber}`)
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }, 60)
      } else {
        pendingScrollAyahRef.current = ayahNumber
        loadSurah(surahId, false)
      }
      if (flash) flashVerse(verseKey)
    },
    [currentSurahId, loading, ayahs.length, loadSurah, stopSnippetAudio, flashVerse],
  )

  const handleGoToBookmark = (item: BookmarkItem) => {
    goToVerse(item.surahId, item.ayahNumber)
  }

  const handleResumeRecent = (item: RecentReadItem) => {
    goToVerse(item.surahId, item.ayahNumber, item.viewMode, false)
  }

  const handleRemoveRecent = (surahId: number) => {
    setRecent((prev) => prev.filter((r) => r.surahId !== surahId))
  }

  // Track reading position — Ayat mode: topmost ayah in the upper part of the viewport
  useEffect(() => {
    if (showHome || viewMode !== 'ayah' || loading || ayahs.length === 0) return
    const surahId = Number(ayahs[0].verseKey.split(':')[0])
    const visible = new Set<number>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const n = Number((entry.target as HTMLElement).id.slice('ayah-'.length))
          if (entry.isIntersecting) visible.add(n)
          else visible.delete(n)
        }
        if (visible.size > 0) {
          setAyahReadingPos({ surahId, ayahNumber: Math.min(...visible) })
        }
      },
      { rootMargin: '-72px 0px -45% 0px' },
    )
    document.querySelectorAll('article[id^="ayah-"]').forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [showHome, viewMode, loading, ayahs])

  // Current reading position — Mushaf mode uses the first verse on the open page
  const readingPos = useMemo((): {
    surahId: number
    ayahNumber: number
    pageNumber?: number
    viewMode: ViewMode
  } | null => {
    if (viewMode === 'mushaf') {
      const first = !pageLoading ? mushafPage?.verses[0] : undefined
      if (!first || !mushafPage) return null
      const [surahId, ayahNumber] = first.verseKey.split(':').map(Number)
      return { surahId, ayahNumber, pageNumber: mushafPage.pageNumber, viewMode: 'mushaf' }
    }
    return ayahReadingPos ? { ...ayahReadingPos, viewMode: 'ayah' } : null
  }, [viewMode, pageLoading, mushafPage, ayahReadingPos])

  // Debounced upsert into recent history (one entry per surah, newest first)
  useEffect(() => {
    if (!readingPos) return
    const id = window.setTimeout(
      () => {
        const surahName =
          surahs.find((s) => s.id === readingPos.surahId)?.nameSimple ??
          `Surah ${readingPos.surahId}`
        setRecent((prev) => {
          const head = prev[0]
          if (
            head &&
            head.surahId === readingPos.surahId &&
            head.ayahNumber === readingPos.ayahNumber &&
            head.viewMode === readingPos.viewMode &&
            head.pageNumber === readingPos.pageNumber
          ) {
            return prev
          }
          const item: RecentReadItem = {
            ...readingPos,
            surahName,
            verseKey: `${readingPos.surahId}:${readingPos.ayahNumber}`,
            updatedAt: Date.now(),
          }
          return [item, ...prev.filter((r) => r.surahId !== item.surahId)].slice(0, RECENT_MAX)
        })
      },
      showHome ? 0 : 1500,
    )
    return () => window.clearTimeout(id)
  }, [readingPos, surahs, showHome])

  // Count a Mushaf page as read once the reader stays on it for a few seconds
  const readingPage = readingPos
    ? (readingPos.pageNumber ?? pageOfVerse(readingPos.surahId, readingPos.ayahNumber))
    : null
  useEffect(() => {
    if (showHome || readingPage === null) return
    const id = window.setTimeout(() => setProgress((p) => markPageRead(p, readingPage)), 8000)
    return () => window.clearTimeout(id)
  }, [readingPage, showHome])

  // Load transliteration for the open surah when enabled
  useEffect(() => {
    if (!transliterationEnabled || viewMode !== 'ayah') return
    let cancelled = false
    fetchSurahTransliteration(currentSurahId)
      .then((lines) => {
        if (!cancelled) setTranslit({ surahId: currentSurahId, lines })
      })
      .catch(() => {
        // Transliteration is optional; fail quietly
      })
    return () => {
      cancelled = true
    }
  }, [transliterationEnabled, viewMode, currentSurahId])

  // Keep the screen awake while reading (re-acquired when the tab becomes visible again)
  useEffect(() => {
    if (!keepAwake || showHome || !('wakeLock' in navigator)) return
    let sentinel: WakeLockSentinel | null = null
    let cancelled = false
    const acquire = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const lock = await navigator.wakeLock.request('screen')
        if (cancelled) void lock.release()
        else sentinel = lock
      } catch {
        // Not allowed (battery saver, iframe, etc.) — ignore
      }
    }
    void acquire()
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void acquire()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisibility)
      void sentinel?.release().catch(() => {})
    }
  }, [keepAwake, showHome])

  const handleCopyAyah = async (ayah: AyahData) => {
    const surahLabel = currentSurah?.nameSimple ?? `Surah ${currentSurahId}`
    const parts = [ayah.arabic]
    if ((translationLang === 'ms' || translationLang === 'both') && ayah.malay) {
      parts.push(ayah.malay)
    }
    if ((translationLang === 'en' || translationLang === 'both') && ayah.english) {
      parts.push(ayah.english)
    }
    if (translationLang === 'off') {
      const fallback = uiLang === 'en' ? ayah.english || ayah.malay : ayah.malay || ayah.english
      if (fallback) parts.push(fallback)
    }
    parts.push(`— ${surahLabel} (${ayah.verseKey})`)

    try {
      await navigator.clipboard.writeText(parts.join('\n\n'))
      setCopiedKey(ayah.verseKey)
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === ayah.verseKey ? null : curr))
      }, 1800)
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#1A1D1B] dark:bg-night-canvas dark:text-night-ink">
      {/* Top Navigation (reader only — the home page has its own slim icon row) */}
      {!showHome && (
      <header className="sticky top-0 z-20 pt-[env(safe-area-inset-top)] border-b border-stone-200/80 dark:border-night-border/90 bg-[#FAF8F5]/92 dark:bg-night-canvas/90 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
          {/* Left: Brand + Surah/Page Picker Trigger */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span
              className="inline-flex shrink-0 items-center justify-center w-8 h-8 rounded-lg bg-[#0F5132] dark:bg-jade-fill text-[#FAF8F5] dark:text-night-ink dark:ring-1 dark:ring-jade/30 text-sm font-semibold tracking-tight select-none"
              aria-hidden="true"
            >
              ح
            </span>

            <button
              type="button"
              onClick={() => setSurahSheetOpen(true)}
              aria-label={
                viewMode === 'mushaf'
                  ? t.selectSurahOrPageAria(currentPageNumber)
                  : t.selectSurahAria(currentSurahId, currentSurah?.nameSimple ?? 'Al-Fatihah')
              }
              className="min-h-[44px] px-2.5 -ml-1 rounded-xl flex items-center gap-1.5 min-w-0 max-w-full hover:bg-stone-200/60 dark:hover:bg-night-hover active:bg-stone-200 dark:active:bg-night-card transition-colors text-left"
            >
              <span className="text-sm font-semibold tracking-tight text-stone-900 dark:text-night-ink truncate tabular-nums">
                {viewMode === 'mushaf'
                  ? t.pageLabelShort(currentPageNumber)
                  : `${currentSurahId}. ${currentSurah?.nameSimple ?? 'Al-Fatihah'}`}
              </span>
              <ChevronDown className="w-4 h-4 text-stone-400 dark:text-night-subtle shrink-0" />
            </button>
          </div>

          {/* Right: Desktop controls + Universal Bookmarks, Tajweed Guide & Theme */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {/* Desktop Ayat / Mushaf toggle */}
            <div
              className="hidden md:flex items-center rounded-xl border border-stone-200 dark:border-night-border p-0.5 bg-stone-100/70 dark:bg-night-well"
              role="group"
              aria-label={t.readingModeAria}
            >
              <button
                type="button"
                onClick={() => handleChangeViewMode('ayah')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${viewMode === 'ayah'
                  ? 'bg-white dark:bg-night-card text-stone-900 dark:text-night-ink shadow-xs dark:ring-1 dark:ring-white/[0.06]'
                  : 'text-stone-500 dark:text-night-muted hover:text-stone-800 dark:hover:text-night-ink'
                  }`}
              >
                {t.ayatMode}
              </button>
              <button
                type="button"
                onClick={() => handleChangeViewMode('mushaf')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${viewMode === 'mushaf'
                  ? 'bg-white dark:bg-night-card text-stone-900 dark:text-night-ink shadow-xs dark:ring-1 dark:ring-white/[0.06]'
                  : 'text-stone-500 dark:text-night-muted hover:text-stone-800 dark:hover:text-night-ink'
                  }`}
              >
                {t.mushafMode}
              </button>
            </div>

            {/* Desktop Translation select */}
            <select
              id="desktop-translation-lang"
              name="translationLang"
              value={translationLang}
              onChange={(e) => setTranslationLang(e.target.value as TranslationLang)}
              aria-label={t.translationAria}
              className="hidden md:block h-10 text-xs px-2.5 rounded-xl border border-stone-200 dark:border-night-border bg-transparent dark:bg-night-surface/60 text-stone-700 dark:text-night-body focus:outline-none focus:border-[#0F5132] dark:focus:border-jade cursor-pointer"
            >
              <option value="en" className="bg-[#FAF8F5] dark:bg-night-surface">
                {t.translationOptions.en.selectLabel}
              </option>
              <option value="ms" className="bg-[#FAF8F5] dark:bg-night-surface">
                {t.translationOptions.ms.selectLabel}
              </option>
              <option value="both" className="bg-[#FAF8F5] dark:bg-night-surface">
                {t.translationOptions.both.selectLabel}
              </option>
              <option value="off" className="bg-[#FAF8F5] dark:bg-night-surface">
                {t.translationOptions.off.selectLabel}
              </option>
            </select>

            {/* Desktop Audio Play button */}
            <button
              type="button"
              onClick={toggleAudio}
              disabled={audioLoading}
              aria-label={isPlaying ? t.pauseSurah : t.playSurah(currentQari.name)}
              title={isPlaying ? t.pauseSurah : t.playSurah(currentQari.name)}
              className={`hidden md:inline-flex items-center justify-center w-10 h-10 rounded-xl border text-xs transition-colors ${isPlaying
                ? 'border-[#0F5132] bg-[#0F5132] dark:border-jade-fill dark:bg-jade-fill dark:hover:bg-jade-fill-hover text-white'
                : 'border-stone-200 dark:border-night-border dark:bg-night-surface/60 text-stone-600 dark:text-night-body hover:bg-stone-200/50 dark:hover:bg-night-hover'
                }`}
            >
              {audioLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4" />
              )}
            </button>

            {/* Tajweed Guide Quick Button (All viewports, 44x44 touch target) */}
            <button
              type="button"
              onClick={() => setTajweedGuideOpen(true)}
              aria-label={t.tajweedGuideBtn}
              title={t.tajweedGuideBtn}
              className={`inline-flex items-center justify-center w-11 h-11 rounded-xl border transition-colors ${tajweedEnabled || waqafEnabled
                ? 'border-[#0F5132]/30 dark:border-jade/35 bg-[#0F5132]/8 dark:bg-jade-fill/18 text-[#0F5132] dark:text-jade-soft hover:bg-[#0F5132]/15 dark:hover:bg-jade-fill/28'
                : 'border-stone-200/90 dark:border-night-border dark:bg-night-surface/60 text-stone-600 dark:text-night-body hover:bg-stone-200/50 dark:hover:bg-night-hover'
                }`}
            >
              <BookOpen className="w-4 h-4" />
            </button>

            {/* Bookmarks Button (All viewports, 44x44 touch target) */}
            <button
              type="button"
              onClick={() => setBookmarksSheetOpen(true)}
              aria-label={t.bookmarksAria(bookmarks.length)}
              title={t.bookmarksTitle}
              className="relative inline-flex items-center justify-center w-11 h-11 rounded-xl border border-stone-200/90 dark:border-night-border dark:bg-night-surface/60 text-stone-600 dark:text-night-body hover:bg-stone-200/50 dark:hover:bg-night-hover transition-colors"
            >
              <Bookmark className="w-4 h-4" />
              {bookmarks.length > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#0F5132] dark:bg-jade-fill text-white text-[10px] font-bold leading-4 text-center tabular-nums">
                  {bookmarks.length > 99 ? '99+' : bookmarks.length}
                </span>
              )}
            </button>

            {/* Desktop UI Language Quick Toggle */}
            <button
              type="button"
              onClick={() => setUiLang((l) => (l === 'en' ? 'ms' : 'en'))}
              aria-label={t.appLanguage}
              title={t.appLanguage}
              className="hidden md:inline-flex items-center justify-center h-11 px-2.5 rounded-xl border border-stone-200/90 dark:border-night-border dark:bg-night-surface/60 text-xs font-semibold text-stone-700 dark:text-night-body hover:bg-stone-200/50 dark:hover:bg-night-hover transition-colors"
            >
              {uiLang === 'en' ? 'EN' : 'BM'}
            </button>

            {/* Home Button (when in reader) */}
            {!showHome && (
              <button
                type="button"
                onClick={() => setShowHome(true)}
                aria-label={t.homeBtnLabel}
                title={t.homeBtnLabel}
                className="inline-flex items-center justify-center w-11 h-11 rounded-xl border border-stone-200/90 dark:border-night-border dark:bg-night-surface/60 text-stone-600 dark:text-night-body hover:bg-stone-200/50 dark:hover:bg-night-hover transition-colors"
              >
                <Home className="w-4 h-4" />
              </button>
            )}

            {/* Prayer Times Button */}
            <button
              type="button"
              onClick={() => setPrayerSheetOpen(true)}
              aria-label={t.prayerSheetTitle}
              title={t.prayerSheetTitle}
              className="inline-flex items-center justify-center w-11 h-11 rounded-xl border border-stone-200/90 dark:border-night-border dark:bg-night-surface/60 text-stone-600 dark:text-night-body hover:bg-stone-200/50 dark:hover:bg-night-hover transition-colors"
            >
              <Clock className="w-4 h-4" />
            </button>

            {/* Desktop Reading Settings Button */}
            <button
              type="button"
              onClick={() => setSettingsSheetOpen(true)}
              aria-label={t.readingSettings}
              title={t.readingSettings}
              className="hidden md:inline-flex items-center justify-center w-11 h-11 rounded-xl border border-stone-200/90 dark:border-night-border dark:bg-night-surface/60 text-stone-600 dark:text-night-body hover:bg-stone-200/50 dark:hover:bg-night-hover transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>

            {/* Theme Toggle (All viewports, 44x44 touch target) */}
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? t.switchToLight : t.switchToDark}
              title={darkMode ? t.lightModeTitle : t.darkModeTitle}
              className="inline-flex items-center justify-center w-11 h-11 rounded-xl border border-stone-200/90 dark:border-night-border dark:bg-night-surface/60 text-stone-600 dark:text-gold-bright hover:bg-stone-200/50 dark:hover:bg-night-hover transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>
      )}

      {showHome ? (
        <main className="flex-1 w-full">
          <HomePage
            uiLang={uiLang}
            prayerPrefs={prayerPrefs}
            surahs={surahs}
            recent={recent}
            bookmarksCount={bookmarks.length}
            darkMode={darkMode}
            playingAyahKey={playingAyahKey}
            onReadQuran={() => setShowHome(false)}
            onGoToVerse={(surahId, ayah) => goToVerse(surahId, ayah ?? 1, viewMode, ayah !== undefined)}
            onGoToPage={(page) => {
              const start = PAGE_STARTS[page - 1]
              goToVerse(Math.floor(start / 1000), start % 1000, 'mushaf', false)
            }}
            onResumeRecent={handleResumeRecent}
            onRemoveRecent={handleRemoveRecent}
            onPlayAyah={handlePlayAyah}
            onOpenSurahSheet={() => setSurahSheetOpen(true)}
            onOpenPrayerTimes={() => setPrayerSheetOpen(true)}
            onOpenBookmarks={() => setBookmarksSheetOpen(true)}
            onOpenSettings={() => setSettingsSheetOpen(true)}
            onToggleDarkMode={() => setDarkMode((d) => !d)}
            onToggleLang={() => setUiLang((l) => (l === 'en' ? 'ms' : 'en'))}
            progress={progress}
            onOpenGoals={() => setGoalSheetOpen(true)}
          />
        </main>
      ) : (
        <main
          className={`flex-1 w-full ${viewMode === 'mushaf' ? 'max-w-6xl' : 'max-w-3xl'
            } mx-auto px-4 sm:px-6 pt-6 sm:pt-10 ${hasAudioSession || activeWord || playingAyahKey
              ? 'pb-48 md:pb-28'
              : 'pb-28 md:pb-16'
            }`}
        >
        {/* Surah Header (Ayat mode only; Mushaf mode renders page/surah header) */}
        {viewMode === 'ayah' && (
          <section className="text-center pb-7 sm:pb-8 mb-6 sm:mb-8 border-b border-stone-200/80 dark:border-night-divider">
            <h1
              dir="rtl"
              className="font-quran text-4xl sm:text-5xl text-stone-900 dark:text-night-ink leading-tight"
            >
              {currentSurah?.nameArabic ?? 'الفاتحة'}
            </h1>
            <p className="mt-2.5 text-base font-medium text-stone-800 dark:text-night-body">
              {currentSurah?.nameSimple ?? 'Al-Fatihah'}
              <span className="mx-1.5 text-stone-400 dark:text-night-subtle font-normal">—</span>
              <span className="text-stone-600 dark:text-night-muted font-normal">
                {uiLang === 'en'
                  ? (currentSurah?.nameEnglish ?? 'The Opener')
                  : (currentSurah?.nameMalay ?? 'Pembukaan')}
              </span>
            </p>
            <p className="mt-1.5 text-xs text-stone-500 dark:text-night-subtle tabular-nums">
              {t.surahMetaLine(
                currentSurahId,
                currentSurah?.revelationPlace ?? 'Makkiyah',
                verseCount,
              )}
            </p>
          </section>
        )}

        {/* Audio Error Toast / Inline Alert */}
        {audioError && (
          <div
            role="alert"
            className="mb-6 p-3.5 rounded-xl border border-amber-300/80 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/25 flex items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200"
          >
            <span>{audioError}</span>
            <button
              type="button"
              onClick={() => setAudioError(null)}
              aria-label={t.dismissAudioAlert}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg hover:bg-amber-200/50 dark:hover:bg-amber-900/40 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Load Error with Recovery */}
        {error && (
          <div
            role="alert"
            className="mb-6 p-4 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-red-800 dark:text-red-200"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={handleRetryLoad}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-medium transition-colors shrink-0 self-start sm:self-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.retry}</span>
            </button>
          </div>
        )}

        {/* Content States */}
        {(viewMode === 'mushaf' ? pageLoading : loading) ? (
          <ReadingSkeleton />
        ) : viewMode === 'mushaf' ? (
          mushafPage ? (
            <>
              <MushafPageView
                pageData={mushafPage}
                surahs={surahs}
                arabicSize={arabicSize}
                translationLang={translationLang}
                uiLang={uiLang}
                tajweedEnabled={tajweedEnabled}
                waqafEnabled={waqafEnabled}
                readingTheme={readingTheme}
                bookmarkedKeys={bookmarkedKeys}
                activeWordKey={activeWord?.key ?? null}
                playingAyahKey={playingAyahKey}
                focusVerseKey={focusVerseKey}
                isPlayingPage={isPlayingPage}
                onOpenTafsir={setTafsirVerseKey}
                onRepeat={setRepeatOriginKey}
                onWordClick={handleWordClick}
                onPlayAyah={handlePlayAyah}
                onTogglePlayPage={handleTogglePlayPage}
                onToggleBookmark={toggleBookmark}
                onChangePage={(p) => {
                  stopSnippetAudio()
                  handleSelectPage(p)
                }}
              />
            </>
          ) : (
            <div className="py-16 text-center">
              <p className="text-sm text-stone-600 dark:text-night-muted">{t.emptyPage}</p>
              <button
                type="button"
                onClick={handleRetryLoad}
                className="mt-4 inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-stone-200 dark:border-night-border text-xs font-medium text-stone-700 dark:text-night-body hover:bg-stone-100 dark:hover:bg-night-hover transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t.reload}</span>
              </button>
            </div>
          )
        ) : ayahs.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm text-stone-600 dark:text-night-muted">{t.emptyAyahs}</p>
            <button
              type="button"
              onClick={handleRetryLoad}
              className="mt-4 inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-stone-200 dark:border-night-border text-xs font-medium text-stone-700 dark:text-night-body hover:bg-stone-100 dark:hover:bg-night-hover transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.reload}</span>
            </button>
          </div>
        ) : (
          <div>
            {showBismillah && (
              <p
                dir="rtl"
                className="font-quran text-2xl sm:text-3xl text-center text-stone-800 dark:text-night-ink pb-6 mb-2 border-b border-stone-200/70 dark:border-night-divider"
              >
                {BISMILLAH_TEXT}
              </p>
            )}

            <div className="divide-y divide-stone-200/70 dark:divide-night-divider">
              {ayahs.map((ayah) => {
                const bookmarked = isBookmarked(ayah.verseKey)
                const copied = copiedKey === ayah.verseKey
                const playingThis = playingAyahKey === ayah.verseKey
                return (
                  <article
                    key={ayah.number}
                    id={`ayah-${ayah.number}`}
                    className={`py-6 sm:py-7 first:pt-2 scroll-mt-20 rounded-xl transition-[background-color,box-shadow] duration-700 ${focusVerseKey === ayah.verseKey
                      ? 'bg-amber-300/15 dark:bg-gold-accent/10 shadow-[0_0_0_12px_rgba(252,211,77,0.15)] dark:shadow-[0_0_0_12px_rgba(201,162,74,0.1)]'
                      : ''
                      }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-full text-xs font-medium bg-stone-200/70 dark:bg-night-card dark:border dark:border-night-border text-stone-700 dark:text-night-muted tabular-nums">
                        {ayah.verseKey}
                      </span>

                      <div className="flex items-center gap-1 -mr-2">
                        <button
                          type="button"
                          onClick={() => handlePlayAyah(ayah.verseKey)}
                          aria-label={
                            playingThis ? t.pauseAyah(ayah.verseKey) : t.listenAyah(ayah.verseKey)
                          }
                          title={
                            playingThis
                              ? t.pauseAyahTooltip
                              : t.listenAyahTooltip(ayah.verseKey, currentQari.shortName)
                          }
                          className={`inline-flex items-center justify-center w-11 h-11 rounded-xl transition-colors ${playingThis
                            ? 'text-white bg-[#0F5132] dark:bg-jade-fill'
                            : 'text-stone-400 dark:text-night-subtle hover:text-[#0F5132] dark:hover:text-jade hover:bg-stone-200/50 dark:hover:bg-night-hover'
                            }`}
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setTafsirVerseKey(ayah.verseKey)}
                          aria-label={t.tafsirBtn(ayah.verseKey)}
                          title={t.tafsirBtn(ayah.verseKey)}
                          className="inline-flex items-center justify-center w-11 h-11 rounded-xl text-stone-400 dark:text-night-subtle hover:text-[#0F5132] dark:hover:text-jade hover:bg-stone-200/50 dark:hover:bg-night-hover transition-colors"
                        >
                          <BookText className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setRepeatOriginKey(ayah.verseKey)}
                          aria-label={t.repeatBtn(ayah.verseKey)}
                          title={t.repeatBtn(ayah.verseKey)}
                          className={`inline-flex items-center justify-center w-11 h-11 rounded-xl transition-colors ${repeatSession && repeatSession.plan.surahId === currentSurahId && ayah.number >= repeatSession.plan.fromAyah && ayah.number <= repeatSession.plan.toAyah
                            ? 'text-[#0F5132] dark:text-jade bg-[#0F5132]/10 dark:bg-jade-fill/20'
                            : 'text-stone-400 dark:text-night-subtle hover:text-[#0F5132] dark:hover:text-jade hover:bg-stone-200/50 dark:hover:bg-night-hover'
                            }`}
                        >
                          <Repeat className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyAyah(ayah)}
                          aria-label={t.copyAyah(ayah.verseKey)}
                          title={t.copyAyahTooltip}
                          className="inline-flex items-center justify-center w-11 h-11 rounded-xl text-stone-400 dark:text-night-subtle hover:text-stone-800 dark:hover:text-night-ink hover:bg-stone-200/50 dark:hover:bg-night-hover transition-colors"
                        >
                          {copied ? (
                            <Check className="w-4 h-4 text-[#0F5132] dark:text-jade" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleBookmark(ayah)}
                          aria-label={
                            bookmarked
                              ? t.removeBookmarkAyah(ayah.verseKey)
                              : t.bookmarkAyah(ayah.verseKey)
                          }
                          aria-pressed={bookmarked}
                          title={bookmarked ? t.bookmarkTooltipRemove : t.bookmarkTooltipAdd}
                          className={`inline-flex items-center justify-center w-11 h-11 rounded-xl transition-colors ${bookmarked
                            ? 'text-[#0F5132] dark:text-jade bg-[#0F5132]/10 dark:bg-jade-fill/20'
                            : 'text-stone-400 dark:text-night-subtle hover:text-[#0F5132] dark:hover:text-jade hover:bg-stone-200/50 dark:hover:bg-night-hover'
                            }`}
                        >
                          <Bookmark className={`w-4 h-4 ${bookmarked ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </div>

                    <p
                      dir="rtl"
                      style={{ fontSize: `${arabicSize}px` }}
                      className="font-quran leading-[2.3] text-right text-stone-900 dark:text-night-ink"
                    >
                      <ArabicText
                        verseKey={ayah.verseKey}
                        arabic={ayah.arabic}
                        tajweedHtml={ayah.tajweedHtml}
                        tajweedEnabled={tajweedEnabled}
                        waqafEnabled={waqafEnabled}
                        uiLang={uiLang}
                        activeWordKey={activeWord?.key ?? null}
                        onWordClick={handleWordClick}
                      />
                      <AyahEndMarker
                        digit={toArabicIndic(ayah.number)}
                        bookmarked={bookmarked}
                        isPlaying={playingThis}
                        onClick={() => handlePlayAyah(ayah.verseKey)}
                        title={t.listenAyah(ayah.verseKey)}
                      />
                    </p>

                    {transliterationEnabled && translit?.surahId === currentSurahId && translit.lines[ayah.number - 1] && (
                      <p className="mt-3 text-[14px] italic leading-relaxed text-[#0F5132]/80 dark:text-jade-soft/80 max-w-2xl">
                        {translit.lines[ayah.number - 1]}
                      </p>
                    )}
                    {(translationLang === 'ms' || translationLang === 'both') && ayah.malay && (
                      <p className="mt-4 text-[15px] leading-relaxed text-stone-700 dark:text-night-body max-w-2xl">
                        {ayah.malay}
                      </p>
                    )}
                    {(translationLang === 'en' || translationLang === 'both') && ayah.english && (
                      <p className="mt-2 text-[14px] leading-relaxed text-stone-500 dark:text-night-muted max-w-2xl">
                        {ayah.english}
                      </p>
                    )}
                  </article>
                )
              })}
            </div>
          </div>
        )}

        {/* Surah Previous / Next Footer Navigation (Ayat mode) */}
        {viewMode === 'ayah' && !loading && ayahs.length > 0 && (
          <nav
            aria-label={t.surahNavAria}
            className="mt-10 pt-7 border-t border-stone-200/80 dark:border-night-divider grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            {prevSurah ? (
              <button
                type="button"
                onClick={() => handleSelectSurah(prevSurah.id)}
                className="min-h-[60px] px-4 py-3 rounded-xl border border-stone-200/90 dark:border-night-border bg-white/60 dark:bg-night-surface hover:bg-white dark:hover:bg-night-card flex items-center gap-3 text-left transition-colors"
              >
                <ChevronLeft className="w-4 h-4 text-stone-400 dark:text-night-subtle shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] text-stone-500 dark:text-night-muted">
                    {t.previousSurah}
                  </div>
                  <div className="text-sm font-semibold text-stone-900 dark:text-night-ink truncate tabular-nums">
                    {prevSurah.id}. {prevSurah.nameSimple}
                  </div>
                </div>
              </button>
            ) : (
              <div className="hidden sm:block" />
            )}

            {nextSurah && (
              <button
                type="button"
                onClick={() => handleSelectSurah(nextSurah.id)}
                className="min-h-[60px] px-4 py-3 rounded-xl border border-stone-200/90 dark:border-night-border bg-white/60 dark:bg-night-surface hover:bg-white dark:hover:bg-night-card flex items-center justify-between gap-3 text-right transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] text-stone-500 dark:text-night-muted">
                    {t.nextSurah}
                  </div>
                  <div className="text-sm font-semibold text-stone-900 dark:text-night-ink truncate tabular-nums">
                    {nextSurah.id}. {nextSurah.nameSimple}
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-stone-400 dark:text-night-subtle shrink-0" />
              </button>
            )}
          </nav>
        )}
        </main>
      )}

      {/* Word / Single-Ayah Recitation Helper Pill */}
      {(activeWord || playingAyahKey) && (
        <div
          role="region"
          aria-label={t.wordHelperRegionAria}
          className={`fixed inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-auto sm:max-w-xl z-25 px-3.5 py-2.5 rounded-2xl border border-[#0F5132]/30 dark:border-jade/35 bg-[#FAF8F5]/96 dark:bg-night-surface/96 backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.14)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.48)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 animate-sheet-up ${showHome
            ? 'bottom-[calc(1rem+env(safe-area-inset-bottom))] md:bottom-5'
            : hasAudioSession
              ? 'bottom-[calc(8.75rem+env(safe-area-inset-bottom))] md:bottom-24'
              : 'bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-5'
            }`}
        >
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              {activeWord ? (
                <>
                  <span
                    dir="rtl"
                    className="font-quran text-2xl text-stone-900 dark:text-night-ink leading-none truncate max-w-[180px]"
                  >
                    {activeWord.text}
                  </span>
                  <span className="text-[11px] text-stone-500 dark:text-night-muted tabular-nums shrink-0">
                    {activeWord.verseKey}
                  </span>
                </>
              ) : repeatSession ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-700 dark:text-night-body tabular-nums">
                  <Repeat className="w-3.5 h-3.5 text-[#0F5132] dark:text-jade shrink-0" />
                  <span className="truncate">
                    {t.repeatProgress(
                      repeatSession.plan.fromAyah === repeatSession.plan.toAyah
                        ? `${repeatSession.plan.surahId}:${repeatSession.plan.fromAyah}`
                        : `${repeatSession.plan.surahId}:${repeatSession.plan.fromAyah}–${repeatSession.plan.toAyah}`,
                      repeatSession.played,
                      repeatSession.total,
                    )}
                  </span>
                  {playingAyahKey && (
                    <span className="text-[11px] text-stone-500 dark:text-night-muted shrink-0">· {playingAyahKey}</span>
                  )}
                </span>
              ) : (
                <span className="text-xs font-medium text-stone-700 dark:text-night-body tabular-nums">
                  {t.playingAyahLabel(playingAyahKey ?? '')}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={stopSnippetAudio}
              aria-label={t.closeHelperAria}
              className="sm:hidden inline-flex items-center justify-center w-10 h-10 -mr-1.5 rounded-xl text-stone-400 dark:text-night-subtle hover:text-stone-700 dark:hover:text-night-ink shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {activeWord && (
              <button
                type="button"
                onClick={() =>
                  handleWordClick(activeWord.verseKey, activeWord.position, activeWord.text)
                }
                className="flex-1 sm:flex-initial min-h-[42px] sm:min-h-[38px] px-3 rounded-xl bg-[#0F5132]/10 dark:bg-jade-fill/20 text-[#0F5132] dark:text-jade-soft text-xs font-semibold hover:bg-[#0F5132]/20 dark:hover:bg-jade-fill/30 transition-colors"
              >
                {t.repeatWord}
              </button>
            )}
            {repeatSession && !activeWord ? (
              <button
                type="button"
                onClick={stopSnippetAudio}
                className="flex-1 sm:flex-initial min-h-[42px] sm:min-h-[38px] px-4 rounded-xl bg-[#0F5132] dark:bg-jade-fill text-white text-xs font-semibold hover:bg-[#0B3D26] dark:hover:bg-jade-fill-hover transition-colors"
              >
                {t.repeatStop}
              </button>
            ) : (
            <button
              type="button"
              onClick={() => handlePlayAyah(activeWord?.verseKey ?? playingAyahKey ?? '1:1')}
              className="flex-1 sm:flex-initial min-h-[42px] sm:min-h-[38px] px-3 rounded-xl bg-[#0F5132] dark:bg-jade-fill text-white text-xs font-semibold hover:bg-[#0B3D26] dark:hover:bg-jade-fill-hover transition-colors flex items-center justify-center gap-1.5"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>
                {playingAyahKey === (activeWord?.verseKey ?? playingAyahKey)
                  ? t.pauseAyahBtn
                  : t.playAyahBtn}
              </span>
            </button>
            )}
            <button
              type="button"
              onClick={stopSnippetAudio}
              aria-label={t.closeHelperAria}
              className="hidden sm:inline-flex items-center justify-center w-10 h-10 rounded-xl text-stone-400 dark:text-night-subtle hover:text-stone-700 dark:hover:text-night-ink shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Thumb-First Mobile Dock + Desktop Floating Audio Player (reader only) */}
      {!showHome && (
      <AudioDock
        isPlaying={isPlaying}
        audioLoading={audioLoading}
        hasAudioSession={hasAudioSession}
        currentTime={audioCurrentTime}
        duration={audioDuration}
        currentQari={currentQari}
        surahName={currentSurah?.nameSimple ?? `Surah ${currentSurahId}`}
        viewMode={viewMode}
        uiLang={uiLang}
        onToggleAudio={toggleAudio}
        onSeek={handleSeek}
        onStopAudio={stopAudio}
        onChangeViewMode={handleChangeViewMode}
        onOpenSettings={() => setSettingsSheetOpen(true)}
      />
      )}

      {/* Bottom Sheets / Dialogs */}
      <SurahSheet
        open={surahSheetOpen}
        onClose={() => setSurahSheetOpen(false)}
        surahs={surahs}
        currentSurahId={currentSurahId}
        currentPageNumber={currentPageNumber}
        initialTab={viewMode === 'mushaf' ? 'page' : 'surah'}
        uiLang={uiLang}
        onSelectSurah={handleSelectSurah}
        onSelectPage={handleSelectPage}
      />

      <BookmarksSheet
        open={bookmarksSheetOpen}
        onClose={() => setBookmarksSheetOpen(false)}
        bookmarks={bookmarks}
        uiLang={uiLang}
        onGoToBookmark={handleGoToBookmark}
        onRemoveBookmark={handleRemoveBookmark}
      />

      <SettingsSheet
        open={settingsSheetOpen}
        onClose={() => setSettingsSheetOpen(false)}
        uiLang={uiLang}
        onChangeUiLang={setUiLang}
        viewMode={viewMode}
        onChangeViewMode={handleChangeViewMode}
        translationLang={translationLang}
        onChangeTranslationLang={setTranslationLang}
        arabicSize={arabicSize}
        onChangeArabicSize={setArabicSize}
        selectedQariId={selectedQariId}
        onChangeQariId={handleQariChange}
        darkMode={darkMode}
        onChangeDarkMode={setDarkMode}
        readingTheme={readingTheme}
        onChangeReadingTheme={setReadingTheme}
        tajweedEnabled={tajweedEnabled}
        onChangeTajweedEnabled={setTajweedEnabled}
        waqafEnabled={waqafEnabled}
        onChangeWaqafEnabled={setWaqafEnabled}
        onOpenTajweedGuide={() => setTajweedGuideOpen(true)}
        transliterationEnabled={transliterationEnabled}
        onChangeTransliterationEnabled={setTransliterationEnabled}
        keepAwake={keepAwake}
        onChangeKeepAwake={setKeepAwake}
        onOpenGoals={() => setGoalSheetOpen(true)}
      />

      <PrayerTimesSheet
        open={prayerSheetOpen}
        onClose={() => setPrayerSheetOpen(false)}
        uiLang={uiLang}
        prefs={prayerPrefs}
        onUpdatePrefs={setPrayerPrefs}
      />

      <TajweedGuideSheet
        open={tajweedGuideOpen}
        onClose={() => setTajweedGuideOpen(false)}
        uiLang={uiLang}
        playingAyahKey={playingAyahKey}
        onPlayExample={handlePlayAyah}
      />

      <TafsirSheet
        open={tafsirVerseKey !== null}
        onClose={() => setTafsirVerseKey(null)}
        verseKey={tafsirVerseKey}
        surahs={surahs}
        uiLang={uiLang}
        tafsirId={tafsirId}
        onChangeTafsirId={setTafsirId}
        onChangeVerse={setTafsirVerseKey}
      />

      <RepeatSheet
        open={repeatOriginKey !== null}
        onClose={() => setRepeatOriginKey(null)}
        originVerseKey={repeatOriginKey}
        surahs={surahs}
        uiLang={uiLang}
        onStart={startRepeat}
      />

      <GoalSheet
        open={goalSheetOpen}
        onClose={() => setGoalSheetOpen(false)}
        uiLang={uiLang}
        progress={progress}
        onChangeGoal={(n) => setProgress((p) => ({ ...p, goalPagesPerDay: n }))}
        onNewKhatam={(completed) => setProgress((p) => startNewKhatam(p, completed))}
      />
    </div>
  )
}

export default App
