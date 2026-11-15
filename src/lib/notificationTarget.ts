import type {
  BudgetRequest,
  Campaign,
  Lead,
  Notification,
  Role,
  StockItem,
  Transaction,
} from "../context/AppContext"
import { NAV_ITEMS } from "../components/layout/navigation"

/** Tables that can receive focus from a notification (`data-section` values). */
export type RecordSection = "finance-transactions" | "finance-budgets" | "accounting-budgets" | "inventory-stock" | "marketing-campaigns" | "marketing-leads"

export interface NotificationTarget {
  page: string
  section?: RecordSection
  recordId?: string
}

interface TargetData {
  role: Role
  transactions: Transaction[]
  stockItems: StockItem[]
  campaigns: Campaign[]
  budgetRequests: BudgetRequest[]
  leads: Lead[]
}

const lower = (value: string) => value.toLowerCase()

/* Longest name wins so "USB-C Cables (1m)" beats a shorter overlapping name. */
function findByName<T>(items: T[], message: string, name: (item: T) => string) {
  const text = lower(message)
  return items
    .filter((item) => name(item) && text.includes(lower(name(item))))
    .sort((a, b) => name(b).length - name(a).length)[0]
}

function findBudgetRequest(requests: BudgetRequest[], message: string) {
  const byPurpose = findByName(requests, message, (r) => r.purpose)
  if (byPurpose) return byPurpose
  // e.g. "Marketing budget request of ₱4,500 was approved by Finance"
  const amount = Number(
    message.match(/(?:₱|PHP\s*|\$)([\d,]+(?:\.\d+)?)/i)?.[1]?.replace(/,/g, ""),
  )
  const text = lower(message)
  return requests.find(
    (r) => r.amount === amount && text.includes(lower(r.fromDept)),
  )
}

/* Resolve where a notification should take the user, respecting role access. */
export function resolveNotificationTarget(
  notification: Notification,
  data: TargetData,
): NotificationTarget | null {
  const { message, type } = notification
  const text = lower(message)
  const candidates: NotificationTarget[] = []

  if (type === "stock") {
    const item = findByName(data.stockItems, message, (s) => s.name)
    candidates.push({
      page: "Inventory",
      section: "inventory-stock",
      recordId: item?.id,
    })
  } else if (type === "budget") {
    const recordId = findBudgetRequest(data.budgetRequests, message)?.id
    const finance: NotificationTarget = {
      page: "Finance",
      section: "finance-budgets",
      recordId,
    }
    const accounting: NotificationTarget = {
      page: "Accounting",
      section: "accounting-budgets",
      recordId,
    }
    // Status updates read best in Accounting's tracker; pending requests in Finance.
    const isStatusUpdate = /\b(approved|rejected)\b/.test(text)
    candidates.push(
      ...(isStatusUpdate ? [accounting, finance] : [finance, accounting]),
    )
  } else if (type === "lead") {
    const lead = findByName(data.leads, message, (l) => l.name)
    const campaign = findByName(data.campaigns, message, (c) => c.name)
    candidates.push(
      lead || !campaign
        ? { page: "Marketing", section: "marketing-leads", recordId: lead?.id }
        : {
            page: "Marketing",
            section: "marketing-campaigns",
            recordId: campaign.id,
          },
    )
  } else {
    const transaction = findByName(
      data.transactions,
      message,
      (t) => t.description,
    )
    const campaign = findByName(data.campaigns, message, (c) => c.name)
    if (
      transaction ||
      /\b(income|expense|transaction|payment)s?\b/.test(text)
    ) {
      candidates.push({
        page: "Finance",
        section: "finance-transactions",
        recordId: transaction?.id,
      })
    } else if (campaign) {
      candidates.push({
        page: "Marketing",
        section: "marketing-campaigns",
        recordId: campaign.id,
      })
    }
    // e.g. "Q2 Financial Report is ready for review in Accounting"
    const mentioned = NAV_ITEMS.filter((item) => text.includes(lower(item.id)))
    candidates.push(...mentioned.map((item) => ({ page: item.id })))
  }

  return (
    candidates.find((target) =>
      NAV_ITEMS.some(
        (item) => item.id === target.page && item.roles.includes(data.role),
      ),
    ) ?? null
  )
}

/* Scroll a record's table card into view and briefly highlight its row.
   Waits for the destination page to mount and its scroll cap to settle. */
export function focusNotificationTarget({
  section,
  recordId,
}: NotificationTarget) {
  if (!section || typeof window === "undefined") return
  const deadline = performance.now() + 2500
  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches

  const reveal = (table: HTMLTableElement) => {
    const card = table.closest<HTMLElement>(".glass") ?? table
    const row = recordId
      ? table.querySelector<HTMLElement>(
          `tr[data-record-id="${CSS.escape(recordId)}"]`,
        )
      : null

    if (row) {
      // Scroll the capped list first so the row sits just under the sticky header.
      const scroller = row.closest<HTMLElement>(".scroll-cap")
      if (scroller) {
        const header = table.tHead?.getBoundingClientRect().height ?? 0
        const offset =
          row.getBoundingClientRect().top - scroller.getBoundingClientRect().top
        scroller.scrollTop += offset - header
      }
    }
    card.scrollIntoView({
      block: "start",
      behavior: reduceMotion ? "auto" : "smooth",
    })
    if (!row) return

    row.classList.remove("record-flash")
    void row.offsetWidth // restart the animation when re-targeting the same row
    row.classList.add("record-flash")
    row.setAttribute("tabindex", "-1")
    row.focus({ preventScroll: true })
    window.setTimeout(() => row.classList.remove("record-flash"), 2400)
  }

  const tick = () => {
    const table = document.querySelector<HTMLTableElement>(
      `table[data-section="${section}"]`,
    )
    // Cap heights are measured after mount; let layout settle for two frames.
    if (table) {
      window.requestAnimationFrame(() =>
        window.requestAnimationFrame(() => reveal(table)),
      )
    } else if (performance.now() < deadline) {
      window.requestAnimationFrame(tick)
    }
  }
  window.requestAnimationFrame(tick)
}
