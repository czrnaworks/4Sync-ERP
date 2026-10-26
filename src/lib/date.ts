/* Shared date formatting: every user-facing date renders as MM/DD/YYYY. */

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/

/* Date-only strings ("2026-09-05") are read as local calendar dates.
   `new Date("2026-09-05")` would parse them as UTC midnight and show the
   previous day for anyone west of UTC. */
export function parseDate(value: string | Date): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value
  }
  const match = DATE_ONLY.exec(value.trim())
  const date = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

/* "2026-09-05" | ISO timestamp | Date -> "09/05/2026" */
export function formatDate(value: string | Date, fallback = "—"): string {
  const date = parseDate(value)
  if (!date) return fallback
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${month}/${day}/${date.getFullYear()}`
}

/* Notification-style timestamp: relative within the last day, then MM/DD/YYYY. */
export function formatTimestamp(value: string, now = Date.now()): string {
  const date = parseDate(value)
  if (!date) return "—"
  const diff = now - date.getTime()
  if (diff >= 0 && diff < 60_000) return "Just now"
  if (diff >= 0 && diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`
  if (diff >= 0 && diff < 86_400_000) {
    return `${Math.floor(diff / 3_600_000)}h ago`
  }
  return formatDate(date)
}

/* Value for the <time dateTime> attribute. */
export function toDateTimeAttr(value: string | Date): string | undefined {
  if (typeof value === "string" && DATE_ONLY.test(value.trim())) {
    return value.trim()
  }
  return parseDate(value)?.toISOString()
}
