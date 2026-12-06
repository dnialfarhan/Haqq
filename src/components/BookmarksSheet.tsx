import { Bookmark, Trash2, ArrowUpRight } from 'lucide-react'
import type { BookmarkItem, UiLang } from '../types/quran'
import { getUiStrings } from '../i18n/translations'
import { BottomSheet } from './BottomSheet'

interface BookmarksSheetProps {
  open: boolean
  onClose: () => void
  bookmarks: BookmarkItem[]
  uiLang: UiLang
  onGoToBookmark: (item: BookmarkItem) => void
  onRemoveBookmark: (verseKey: string) => void
}

export function BookmarksSheet({
  open,
  onClose,
  bookmarks,
  uiLang,
  onGoToBookmark,
  onRemoveBookmark,
}: BookmarksSheetProps) {
  const t = getUiStrings(uiLang)

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t.bookmarksTitle}
      subtitle={
        bookmarks.length === 0
          ? t.bookmarksSubtitleEmpty
          : t.bookmarksSubtitleCount(bookmarks.length)
      }
      closeLabel={t.closeLabel(t.bookmarksTitle)}
    >
      {bookmarks.length === 0 ? (
        <div className="py-10 px-4 text-center flex flex-col items-center">
          <div className="w-12 h-12 rounded-2xl bg-stone-200/70 dark:bg-night-card dark:border dark:border-night-border flex items-center justify-center text-stone-500 dark:text-night-muted mb-3">
            <Bookmark className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-stone-800 dark:text-night-ink">
            {t.noBookmarksTitle}
          </p>
          <p className="text-xs text-stone-500 dark:text-night-muted mt-1.5 max-w-xs leading-relaxed">
            {t.noBookmarksDesc}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {bookmarks.map((item) => (
            <li
              key={item.verseKey}
              className="rounded-xl border border-stone-200/90 dark:border-night-border bg-white/80 dark:bg-night-card p-3.5"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <button
                  type="button"
                  onClick={() => {
                    onGoToBookmark(item)
                    onClose()
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 -ml-1 rounded-lg text-xs font-semibold text-[#0F5132] dark:text-jade-soft hover:bg-stone-100 dark:hover:bg-night-hover transition-colors tabular-nums"
                >
                  <span>
                    {item.surahName} · {item.verseKey}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => onRemoveBookmark(item.verseKey)}
                  aria-label={t.removeBookmarkAyah(item.verseKey)}
                  className="inline-flex items-center justify-center w-10 h-10 -mr-1.5 rounded-lg text-stone-400 dark:text-night-subtle hover:text-red-600 dark:hover:text-rose-400 hover:bg-stone-100 dark:hover:bg-night-hover transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  onGoToBookmark(item)
                  onClose()
                }}
                className="w-full text-left block"
              >
                <p
                  dir="rtl"
                  className="font-quran text-xl leading-[2] text-right text-stone-900 dark:text-night-ink line-clamp-2"
                >
                  {item.arabic}
                </p>
                {(uiLang === 'en' ? item.english || item.malay : item.malay || item.english) && (
                  <p className="mt-1.5 text-xs leading-relaxed text-stone-600 dark:text-night-muted line-clamp-2">
                    {uiLang === 'en' ? item.english || item.malay : item.malay || item.english}
                  </p>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </BottomSheet>
  )
}
