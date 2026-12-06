import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'

interface BottomSheetProps {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  closeLabel?: string
  children: ReactNode
}

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  closeLabel,
  children,
}: BottomSheetProps) {
  useEffect(() => {
    if (!open) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-stone-950/45 dark:bg-black/72 backdrop-blur-[2px] transition-opacity"
      />

      {/* Sheet Panel */}
      <div className="relative z-10 w-full sm:max-w-lg max-h-[86dvh] sm:max-h-[82dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[#FAF8F5] dark:bg-night-surface border border-stone-200/90 dark:border-night-border shadow-[0_-8px_30px_rgba(0,0,0,0.12)] sm:shadow-[0_20px_50px_rgba(0,0,0,0.22)] dark:shadow-[0_-8px_36px_rgba(0,0,0,0.45)] sm:dark:shadow-[0_24px_60px_rgba(0,0,0,0.55)] animate-sheet-up pb-[env(safe-area-inset-bottom)]">
        {/* Mobile drag handle indicator */}
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden" aria-hidden="true">
          <span className="w-9 h-1 rounded-full bg-stone-300 dark:bg-night-border" />
        </div>

        {/* Sheet Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 pt-2 pb-3 sm:pt-4 border-b border-stone-200/80 dark:border-night-divider shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight text-stone-900 dark:text-night-ink truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-stone-500 dark:text-night-muted truncate mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel ?? `Close ${title}`}
            className="inline-flex items-center justify-center w-11 h-11 -mr-2 rounded-xl text-stone-500 hover:text-stone-900 dark:text-night-muted dark:hover:text-night-ink hover:bg-stone-200/60 dark:hover:bg-night-hover transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-5 py-4">
          {children}
        </div>
      </div>
    </div>
  )
}
