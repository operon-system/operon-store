import { useId } from "react"

interface OperonLogoProps {
  size?: number
  halo?: boolean
  className?: string
  ariaLabel?: string
}

/**
 * Canonical monochrome Operon Ghost mark (React counterpart to console's operon-logo.vue).
 * Pure Apple/Google-grade monochrome zinc palette — no colored badges.
 */
export function OperonLogo({
  size = 28,
  halo = false,
  className = "",
  ariaLabel = "Operon",
}: OperonLogoProps) {
  const uid = useId().replace(/:/g, "")
  const gradId = `operon-body-${uid}`
  const blurId = `operon-blur-${uid}`

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 400 400"
      fill="none"
      role="img"
      aria-label={ariaLabel}
      data-operon-logo="true"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        {halo && (
          <filter
            id={blurId}
            x="0"
            y="0"
            width="400"
            height="400"
            filterUnits="userSpaceOnUse"
            colorInterpolationFilters="sRGB"
          >
            <feFlood floodOpacity="0" result="BackgroundImageFix" />
            <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
            <feGaussianBlur stdDeviation="16" result="effect1_foregroundBlur" />
          </filter>
        )}
        <linearGradient
          id={gradId}
          x1="112"
          y1="14"
          x2="310"
          y2="386"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#FFFFFF" offset="0%" />
          <stop stopColor="#E4E4E7" offset="50%" />
          <stop stopColor="#D4D4D8" offset="100%" />
        </linearGradient>
      </defs>
      {halo && (
        <g filter={`url(#${blurId})`}>
          <circle cx="200" cy="200" r="136" fill="rgb(228 228 231 / 0.14)" />
        </g>
      )}
      <path
        d="M200 14C294.993 14 372 91.007 372 186V342C372 366.301 352.301 386 328 386C296 386 296 351 264 351C232 351 232 386 200 386C168 386 168 351 136 351C104 351 104 386 72 386C47.699 386 28 366.301 28 342V186C28 91.007 105.007 14 200 14Z"
        fill={`url(#${gradId})`}
      />
      <rect x="112" y="154" width="56" height="64" rx="28" fill="#09090B" />
      <rect x="232" y="154" width="56" height="64" rx="28" fill="#09090B" />
    </svg>
  )
}
