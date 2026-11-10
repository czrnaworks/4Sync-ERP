import type {
  BudgetRequest,
  Campaign,
  Department,
  Lead,
  Transaction,
} from "../context/AppContext"
import { formatDate, parseDate } from "./date"

/* Departments that draw on a Finance-managed quarterly allotment. */
export type BudgetDepartment = Extract<
  Department,
  "Inventory" | "Marketing" | "Accounting"
>

export const BUDGET_DEPARTMENTS: BudgetDepartment[] = [
  "Inventory",
  "Marketing",
  "Accounting",
]

/* Allotment granted by Finance to each department every fiscal quarter. */
export const QUARTERLY_ALLOCATION: Record<BudgetDepartment, number> = {
  Inventory: 60000,
  Marketing: 45000,
  Accounting: 15000,
}

export interface FiscalQuarter {
  /* e.g. "Q4 FY2026" */
  label: string
  /* e.g. "10/01/2026 – 12/31/2026" */
  range: string
  /* Inclusive YYYY-MM-DD bounds, comparable with ledger dates. */
  start: string
  end: string
}

const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`

/* Fiscal year follows the calendar year. */
export function getFiscalQuarter(now = new Date()): FiscalQuarter {
  const q = Math.floor(now.getMonth() / 3)
  const startDate = new Date(now.getFullYear(), q * 3, 1)
  const endDate = new Date(now.getFullYear(), q * 3 + 3, 0)
  return {
    label: `Q${q + 1} FY${now.getFullYear()}`,
    range: `${formatDate(startDate)} – ${formatDate(endDate)}`,
    start: isoDay(startDate),
    end: isoDay(endDate),
  }
}

function inQuarter(value: string, quarter: FiscalQuarter) {
  const date = parseDate(value)
  if (!date) return false
  const day = isoDay(date)
  return day >= quarter.start && day <= quarter.end
}

export interface DepartmentBudget {
  department: BudgetDepartment
  allotted: number
  /* Expenses already posted to the Finance ledger this quarter. */
  spent: number
  /* Open requests awaiting a Finance decision. */
  pending: number
  /* What the department can still request: allotted − spent − pending. */
  remaining: number
  /* Amount by which spent + pending exceeds the allotment. */
  over: number
  pendingCount: number
}

export function getDepartmentBudget(
  department: BudgetDepartment,
  transactions: Transaction[],
  budgetRequests: BudgetRequest[],
  quarter: FiscalQuarter,
): DepartmentBudget {
  const allotted = QUARTERLY_ALLOCATION[department]
  const spent = transactions
    .filter(
      (t) =>
        t.type === "expense" &&
        t.department === department &&
        inQuarter(t.date, quarter),
    )
    .reduce((sum, t) => sum + t.amount, 0)
  const open = budgetRequests.filter(
    (r) => r.fromDept === department && r.status === "pending",
  )
  const pending = open.reduce((sum, r) => sum + r.amount, 0)
  const committed = spent + pending
  return {
    department,
    allotted,
    spent,
    pending,
    remaining: Math.max(0, allotted - committed),
    over: Math.max(0, committed - allotted),
    pendingCount: open.length,
  }
}

/* Segment widths (percent of the allotment, or of the total when over). */
export function budgetSegments(budget: DepartmentBudget) {
  const scale = Math.max(budget.allotted, budget.spent + budget.pending, 1)
  const pct = (n: number) => (n / scale) * 100
  return {
    spent: pct(budget.spent),
    pending: pct(budget.pending),
    remaining: pct(budget.remaining),
    usedPercent: Math.round(
      ((budget.spent + budget.pending) / Math.max(budget.allotted, 1)) * 100,
    ),
  }
}

/* ── Request workflow: Pending Finance → Approved → Purchased ───────── */
export type RequestStage = "pending" | "approved" | "purchased" | "rejected"

export function getRequestStage(request: BudgetRequest): RequestStage {
  if (request.status === "rejected") return "rejected"
  if (request.status === "pending") return "pending"
  return request.purchasedDate ? "purchased" : "approved"
}

export const REQUEST_STAGE_LABEL: Record<RequestStage, string> = {
  pending: "Pending Finance",
  approved: "Approved",
  purchased: "Purchased",
  rejected: "Rejected",
}

/* ── Campaign ROI: spend vs. deal value booked in Finance ────────────── */
export interface CampaignRoi {
  spend: number
  dealValue: number
  deals: number
  /* (dealValue − spend) / spend, as a whole percent; null without spend. */
  roiPercent: number | null
}

export function getCampaignRoi(campaigns: Campaign[], leads: Lead[]): CampaignRoi {
  const spend = campaigns.reduce((sum, c) => sum + c.spent, 0)
  const won = leads.filter((l) => l.status === "converted")
  const dealValue = won.reduce((sum, l) => sum + (l.dealValue ?? 0), 0)
  return {
    spend,
    dealValue,
    deals: won.length,
    roiPercent: spend > 0 ? Math.round(((dealValue - spend) / spend) * 100) : null,
  }
}

export function formatBudgetMoney(n: number) {
  return "$" + Math.round(n).toLocaleString("en-US")
}
