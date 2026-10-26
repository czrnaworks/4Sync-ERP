import { formatDate, formatTimestamp, toDateTimeAttr } from "../../lib/date"

interface DateTextProps {
  value: string
  /* "relative" shows "5m ago" within the last day, then MM/DD/YYYY. */
  format?: "date" | "relative"
  className?: string
}

/* Single-line, tabular MM/DD/YYYY date. */
export default function DateText({
  value,
  format = "date",
  className = "",
}: DateTextProps) {
  const label = format === "relative" ? formatTimestamp(value) : formatDate(value)
  return (
    <time
      dateTime={toDateTimeAttr(value)}
      title={format === "relative" ? formatDate(value) : undefined}
      className={`date-text ${className}`}
    >
      {label}
    </time>
  )
}
