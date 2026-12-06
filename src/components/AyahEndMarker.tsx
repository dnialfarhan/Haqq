interface AyahEndMarkerProps {
  /** Arabic-Indic digit string (e.g. '١', '٦', '١٠') */
  digit: string
  /** Optional click handler (e.g. play this ayah) */
  onClick?: () => void
  /** Whether this ayah is currently playing */
  isPlaying?: boolean
  /** Subtle indicator when this ayah is bookmarked */
  bookmarked?: boolean
  title?: string
}

/**
 * Clean circular 8-point Islamic rosette Ayah medallion matching the Malaysian Syamil Mushaf.
 * Uses `font-sans` for the inner numeral so KFGQPC Hafs doesn't double-render its own end-of-ayah frame inside the medallion.
 */
export function AyahEndMarker({
  digit,
  onClick,
  isPlaying = false,
  bookmarked = false,
  title,
}: AyahEndMarkerProps) {
  const Tag = onClick ? 'button' : 'span'

  return (
    <Tag
      {...(onClick ? { type: 'button' as const, onClick } : {})}
      title={title ?? `Ayat ${digit}`}
      aria-label={title ?? `Ayat ${digit}`}
      className={`inline-flex items-center justify-center relative align-middle mx-1 select-none rounded-full transition-transform ${
        onClick
          ? 'cursor-pointer hover:scale-110 active:scale-95 focus-visible:outline-none before:content-[""] before:absolute before:-inset-2'
          : ''
      }`}
      style={{ width: '1.22em', height: '1.22em' }}
    >
      <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
        {/* 8-point subtle outer rosette */}
        <polygon
          points="20,1.5 24.5,6.5 31.5,6.5 33.5,13.5 38.5,20 33.5,26.5 31.5,33.5 24.5,33.5 20,38.5 15.5,33.5 8.5,33.5 6.5,26.5 1.5,20 6.5,13.5 8.5,6.5 15.5,6.5"
          className={
            isPlaying
              ? 'fill-[#0F5132]/20 stroke-[#0F5132] dark:fill-emerald-500/25 dark:stroke-emerald-400'
              : bookmarked
                ? 'fill-[#0F5132]/14 stroke-[#0F5132] dark:fill-emerald-500/18 dark:stroke-emerald-400'
                : 'fill-[#F6EFE0] stroke-[#B78B2E] dark:fill-[#1C231F] dark:stroke-[#C59B43]/90'
          }
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        {/* Inner medallion circle */}
        <circle
          cx="20"
          cy="20"
          r="12.5"
          className={
            isPlaying
              ? 'fill-[#0F5132] stroke-emerald-200 dark:fill-emerald-500 dark:stroke-emerald-950'
              : 'fill-[#1A2420] stroke-[#B78B2E] dark:fill-[#111613] dark:stroke-[#D4AF37]'
          }
          strokeWidth="1.25"
        />
      </svg>
      <span
        dir="rtl"
        className={`absolute inset-0 flex items-center justify-center font-sans font-semibold leading-none ${
          isPlaying
            ? 'text-white dark:text-stone-950'
            : 'text-[#FAF6EC] dark:text-[#F6E9C3]'
        }`}
        style={{
          fontSize:
            digit.length >= 3 ? '0.38em' : digit.length === 2 ? '0.45em' : '0.52em',
        }}
      >
        {digit}
      </span>
    </Tag>
  )
}
