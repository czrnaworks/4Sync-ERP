interface BadgeProps {
  variant?: "success" | "warning" | "danger" | "info" | "neutral" | "blue" | "purple"
  children: React.ReactNode
  /* Kept for API compatibility; every badge is a uniform 22px pill. */
  size?: "sm" | "md"
  /* Status dot; off for category labels such as departments. */
  dot?: boolean
}

/* Text color only; .badge derives a 10% tint and the dot from currentColor. */
const VARIANTS = {
  success: "text-[var(--success)]",
  warning: "text-[var(--warning)]",
  danger: "text-[var(--danger)]",
  info: "text-[var(--info)]",
  neutral: "text-[var(--text-secondary)]",
  blue: "text-[var(--info)]",
  purple: "text-[var(--purple)]",
}

export default function Badge({
  variant = "neutral",
  children,
  dot = true,
}: BadgeProps) {
  return (
    <span className={`badge ${dot ? "badge-dot" : ""} ${VARIANTS[variant]}`}>
      {children}
    </span>
  )
}
