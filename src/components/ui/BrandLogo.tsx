import logoUrl from "../../assets/4sync-logo.png"

interface BrandLogoProps {
  className?: string
  decorative?: boolean
}

export default function BrandLogo({
  className = "",
  decorative = false,
}: BrandLogoProps) {
  return (
    <img
      src={logoUrl}
      alt={decorative ? "" : "4Sync"}
      aria-hidden={decorative || undefined}
      draggable={false}
      decoding="async"
      className={`select-none object-contain ${className}`}
    />
  )
}
