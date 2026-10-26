import { ReactNode } from "react"

interface InlineMessageProps {
  tone?: "neutral" | "success" | "warning" | "danger"
  children: ReactNode
}

const TONES = {
  neutral:
    "bg-[var(--surface-raised)] border-[var(--border)] text-[var(--text-secondary)]",
  success:
    "bg-[var(--success-bg)] border-[color-mix(in_srgb,var(--success)_28%,transparent)] text-[var(--success)]",
  warning:
    "bg-[var(--warning-bg)] border-[color-mix(in_srgb,var(--warning)_28%,transparent)] text-[var(--warning)]",
  danger:
    "bg-[var(--danger-bg)] border-[color-mix(in_srgb,var(--danger)_28%,transparent)] text-[var(--danger)]",
}

export default function InlineMessage({
  tone = "neutral",
  children,
}: InlineMessageProps) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={`p-3 rounded-[8px] border text-xs leading-relaxed ${TONES[tone]}`}
    >
      {children}
    </div>
  )
}
