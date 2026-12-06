import type { UiLang } from '../types/quran'
import { getUiStrings } from '../i18n/translations'
import { buildAyahSegments } from '../utils/tajweed'

interface ArabicTextProps {
  verseKey: string
  arabic: string
  tajweedHtml?: string
  tajweedEnabled: boolean
  waqafEnabled: boolean
  uiLang: UiLang
  activeWordKey?: string | null
  onWordClick?: (verseKey: string, wordPosition: number, plainWord: string) => void
  className?: string
}

export function ArabicText({
  verseKey,
  arabic,
  tajweedHtml,
  tajweedEnabled,
  waqafEnabled,
  uiLang,
  activeWordKey,
  onWordClick,
  className = '',
}: ArabicTextProps) {
  const t = getUiStrings(uiLang)
  const segments = buildAyahSegments(
    verseKey,
    arabic,
    tajweedHtml,
    tajweedEnabled,
    waqafEnabled,
  )

  return (
    <span className={`${tajweedEnabled ? 'tajweed-enabled' : ''} ${className}`}>
      {segments.map((seg, idx) => {
        const suffix = idx < segments.length - 1 ? ' ' : ''
        const inner = seg.words.map((token, wIdx) => {
          const wordSpace = wIdx < seg.words.length - 1 ? ' ' : ''
          const wordKey = `${verseKey}:${token.position}`
          const isActive = activeWordKey === wordKey

          if (onWordClick) {
            return (
              <span key={wordKey}>
                <button
                  type="button"
                  onClick={() => onWordClick(verseKey, token.position, token.plainText)}
                  title={t.wordClickTitle}
                  className={`inline p-0 m-0 border-0 bg-transparent font-inherit text-inherit leading-normal cursor-pointer rounded-sm transition-colors hover:bg-amber-500/15 dark:hover:bg-gold-accent/15 ${
                    isActive
                      ? 'bg-amber-400/28 dark:bg-gold-accent/22 underline decoration-2 decoration-amber-600 dark:decoration-gold-bright underline-offset-4'
                      : ''
                  }`}
                  dangerouslySetInnerHTML={{ __html: token.html }}
                />
                {wordSpace}
              </span>
            )
          }

          return (
            <span key={wordKey}>
              <span dangerouslySetInnerHTML={{ __html: token.html }} />
              {wordSpace}
            </span>
          )
        })

        if (seg.type === 'repeat') {
          return (
            <span key={idx}>
              <span
                className="waqaf-repeat"
                title={`${t.waqafGreenStrong} ${t.waqafGreenDesc}`}
              >
                {inner}
              </span>
              {suffix}
            </span>
          )
        }
        if (seg.type === 'continue') {
          return (
            <span key={idx}>
              <span
                className="waqaf-continue"
                title={`${t.waqafRedStrong} ${t.waqafRedDesc}`}
              >
                {inner}
              </span>
              {suffix}
            </span>
          )
        }
        return (
          <span key={idx}>
            {inner}
            {suffix}
          </span>
        )
      })}
    </span>
  )
}
