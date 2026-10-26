import { ReactNode } from "react"

interface GlassCardProps {
  children: ReactNode
  className?: string
  padding?: boolean
}

export default function GlassCard({
  children,
  className = "",
  padding = true,
}: GlassCardProps) {
  return (
    <div
      className={`glass rounded-[var(--radius)] ${
        padding ? "card-content" : ""
      } ${className}`}
    >
      {children}
    </div>
  )
}
