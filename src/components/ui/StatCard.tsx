/* Semantic accent for a top KPI card (see .kpi-card in index.css). */
export type KpiTone = "positive" | "negative" | "warning" | "info" | "emerald"

interface StatTrend {
  value: string
  direction: "up" | "down" | "neutral"
}

interface StatCardProps {
  label: string
  value: string
  sub?: string
  trend?: StatTrend
  tone?: KpiTone
  className?: string
}

function TrendBadge({ trend }: { trend: NonNullable<StatCardProps["trend"]> }) {
  const colors = {
    up: "text-[var(--success)]",
    down: "text-[var(--danger)]",
    neutral: "text-[var(--text-secondary)]",
  }
  const arrow =
    trend.direction === "up" ? "↑" : trend.direction === "down" ? "↓" : "—"
  return (
    <span
      className={`fixed-value inline-flex items-center gap-0.5 text-xs font-semibold tracking-wide ${colors[trend.direction]}`}
    >
      {arrow} {trend.value}
    </span>
  )
}

export default function StatCard({
  label,
  value,
  sub,
  trend,
  tone = "info",
  className,
}: StatCardProps) {
  return (
    <div
      data-tone={tone}
      className={`glass kpi-card stat-card card-content rounded-[var(--radius)] ${className ?? ""}`}
    >
      {/* Three fixed rows: label + value on top, footer pinned to the
          bottom. The footer row always renders so cards in a row align. */}
      <div className="kpi-stack relative z-[1]">
        <div className="kpi-head">
          <p className="clamp-1 text-[12px] font-medium text-[var(--text-secondary)]">
            {label}
          </p>
          <p className="kpi-value text-[26px] font-semibold leading-[30px] tracking-[-0.025em] text-[var(--text)]">
            {value}
          </p>
        </div>
        <div className="kpi-meta">
          {trend && <TrendBadge trend={trend} />}
          {sub && (
            <span className="kpi-sub text-[12px] text-[var(--text-muted)]">
              {sub}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
