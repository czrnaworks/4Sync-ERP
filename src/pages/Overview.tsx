import { useState } from "react"
import {
  AreaChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts"
import { ChevronRight } from "lucide-react"
import { useApp, Transaction } from "../context/AppContext"
import Badge from "../components/ui/Badge"
import DateText from "../components/ui/DateText"
import ScrollArea from "../components/ui/ScrollArea"
import type { KpiTone } from "../components/ui/StatCard"
import useRecordNavigation from "../hooks/useRecordNavigation"
import type { NotificationTarget } from "../lib/notificationTarget"

function fmt(n: number) {
  if (n >= 1000000) return "$" + (n / 1000000).toFixed(1) + "M"
  if (n >= 1000) return "$" + (n / 1000).toFixed(1) + "k"
  return "$" + n.toFixed(0)
}

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]

type ChartMonth = {
  month: string
  income: number
  expense: number
}

function buildChartData(transactions: Transaction[], months: number) {
  const filtered =
    months === 0
      ? transactions
      : (() => {
          const cutoff = new Date()
          cutoff.setMonth(cutoff.getMonth() - months + 1)
          cutoff.setDate(1)
          return transactions.filter((t) => new Date(t.date) >= cutoff)
        })()

  const map: Record<string, ChartMonth> = {}
  filtered.forEach((t) => {
    const d = new Date(t.date)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
    const label =
      months === 0
        ? MONTH_NAMES[d.getMonth()] + " '" + String(d.getFullYear()).slice(2)
        : MONTH_NAMES[d.getMonth()]
    if (!map[key]) map[key] = { month: label, income: 0, expense: 0 }
    if (t.type === "income") map[key].income += t.amount
    else map[key].expense += t.amount
  })
  return Object.entries(map)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, v]) => ({ ...v, net: v.income - v.expense }))
}

/* ── Shared card wrapper ────────────────────────────────────────── */
function Card({
  children,
  className = "",
  padding = true,
  radius = 14,
  tone,
}: {
  children: React.ReactNode
  className?: string
  padding?: boolean
  radius?: number
  /* Top KPI cards: semantic corner highlight + accent top edge. */
  tone?: KpiTone
}) {
  return (
    <div
      data-tone={tone}
      className={`glass relative overflow-hidden ${tone ? "kpi-card" : ""} ${
        padding ? "card-content" : ""
      } ${className}`}
      style={{ borderRadius: radius }}
    >
      <div className="relative z-10 flex h-full min-h-0 flex-col">
        {children}
      </div>
    </div>
  )
}

/* ── Chart constants ────────────────────────────────────────────── */
const AXIS_TICK = {
  fontSize: 11,
  fill: "var(--text-muted)",
  fontWeight: 500,
  letterSpacing: "0.03em",
}
const GRID_PROPS = {
  strokeDasharray: "3 5",
  stroke: "var(--border)",
  vertical: false,
}
const BASELINE = { stroke: "var(--border)", strokeWidth: 1 }

/* Theme-aware chart tokens; light values preserve >= 3:1 graphic contrast. */
const C_INCOME = "var(--chart-income)"
const C_EXPENSE = "var(--chart-expense)"
const C_NET = "var(--chart-net)"
const CHART_COLORS: Record<string, string> = {
  income: C_INCOME,
  expense: C_EXPENSE,
  net: C_NET,
}

/* ── Tooltip ────────────────────────────────────────────────────── */
const ChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tooltip text-xs">
      <p className="mb-1 font-semibold text-[var(--text)]">{label}</p>
      {payload.map((p: any) => {
        const color = CHART_COLORS[p.dataKey] ?? "var(--primary)"
        return (
          <p
            key={p.name}
            className="flex items-center justify-between gap-4 py-1"
          >
            <span className="flex items-center gap-2 text-[var(--text-secondary)]">
              <span
                className="h-2 w-2 rounded-full"
                style={{ background: color }}
              />
              {p.name}
            </span>
            <strong style={{ color }}>{fmt(p.value)}</strong>
          </p>
        )
      })}
    </div>
  )
}

/* ── End-point dot — renders only on last data point ─────────────── */
function EndDot({ cx, cy, index, dataLength, color }: any) {
  if (index !== dataLength - 1 || cx == null || cy == null) return null
  return (
    <g>
      <circle cx={cx} cy={cy} r={9} fill={color} opacity={0.15} />
      <circle cx={cx} cy={cy} r={5.5} fill={color} opacity={0.28} />
      <circle
        cx={cx}
        cy={cy}
        r={3}
        fill="var(--surface)"
        stroke={color}
        strokeWidth={2}
      />
    </g>
  )
}

/* ── KPI pill badge ─────────────────────────────────────────────── */
function PillBadge({
  text,
  fill,
  color,
}: {
  text: string
  fill: string
  color: string
}) {
  return (
    <span
      className="inline-block min-w-0 max-w-full truncate whitespace-nowrap rounded-full px-2 text-[11px] font-semibold leading-6 tabular-nums"
      style={{ background: fill, color }}
    >
      {text}
    </span>
  )
}

const TIME_RANGES = [
  { label: "3 Months", months: 3 },
  { label: "Yearly", months: 12 },
  { label: "Lifetime", months: 0 },
]

const STATUS_BADGE: Record<Transaction["status"], React.ReactNode> = {
  completed: <Badge variant="success">Completed</Badge>,
  pending: <Badge variant="warning">Pending</Badge>,
}

export default function Overview() {
  const {
    transactions,
    budgetRequests,
    stockItems,
    campaigns,
    leads,
    setActivePage,
  } = useApp()
  const openRecord = useRecordNavigation()
  const [rangeIdx, setRangeIdx] = useState(1)

  const income = transactions
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + t.amount, 0)
  const expense = transactions
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + t.amount, 0)
  const lowStock = stockItems.filter((s) => s.quantity < s.threshold)
  const activeCampaigns = campaigns.filter((c) => c.status === "active")
  const pendingBudgets = budgetRequests.filter((r) => r.status === "pending")

  const chartData = buildChartData(transactions, TIME_RANGES[rangeIdx].months)
  const recentTx = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8)

  /* ── KPI cards config ─────────────────────────────────────────── */
  const KPI_CARDS = [
    {
      label: "Total Revenue",
      value: fmt(income),
      pill: {
        text: "+12.4%",
        fill: "var(--success-bg)",
        color: "var(--success)",
      },
      sub: "this month",
      tone: "positive" as const,
    },
    {
      label: "Total Expenses",
      value: fmt(expense),
      pill: {
        text: "+3.1%",
        fill: "var(--danger-bg)",
        color: "var(--danger)",
      },
      sub: "this month",
      tone: "negative" as const,
    },
    {
      label: "Pending Requests",
      value: String(pendingBudgets.length),
      pill: {
        text: `· ${pendingBudgets.length} to approve`,
        fill: "var(--warning-bg)",
        color: "var(--warning)",
      },
      sub: "budget requests",
      tone: "warning" as const,
    },
    {
      label: "Low Stock Items",
      value: String(lowStock.length),
      pill:
        lowStock.length > 0
          ? {
              text: "· Action needed",
              fill: "var(--warning-bg)",
              color: "var(--warning)",
            }
          : {
              text: "· All stocked",
              fill: "var(--success-bg)",
              color: "var(--success)",
            },
      sub: "below threshold",
      tone: "info" as const,
    },
  ]

  /* One row per actionable record, most urgent first. */
  const ATTENTION_ITEMS: Array<{
    key: string
    label: string
    sub: string
    dot: string
    target: NotificationTarget
    meta: React.ReactNode
  }> = [
    ...pendingBudgets.map((r) => ({
      key: "budget-" + r.id,
      label: `Budget request: ${r.purpose}`,
      sub: `${r.fromDept} · awaiting Finance approval`,
      dot: "bg-[var(--warning)]",
      target: { page: "Finance", section: "finance-budgets", recordId: r.id } as NotificationTarget,
      meta: <span className="feed-meta text-[var(--text)]">{fmt(r.amount)}</span>,
    })),
    ...lowStock.map((s) => ({
      key: "stock-" + s.id,
      label: `Low stock: ${s.name}`,
      sub: `${s.sku} · reorder below ${s.threshold} ${s.unit}`,
      dot: "bg-[var(--danger)]",
      target: { page: "Inventory", section: "inventory-stock", recordId: s.id } as NotificationTarget,
      meta: (
        <Badge variant="danger" dot={false}>
          {s.quantity} left
        </Badge>
      ),
    })),
    ...activeCampaigns
      .filter((c) => c.budget > 0 && c.spent / c.budget >= 0.8)
      .map((c) => ({
        key: "campaign-" + c.id,
        label: `Budget nearly spent: ${c.name}`,
        sub: `${fmt(c.spent)} of ${fmt(c.budget)} · review performance`,
        dot: "bg-[var(--primary)]",
        target: { page: "Marketing", section: "marketing-campaigns", recordId: c.id } as NotificationTarget,
        meta: (
          <Badge variant="purple" dot={false}>
            {Math.round((c.spent / c.budget) * 100)}%
          </Badge>
        ),
      })),
    ...leads
      .filter((l) => l.status === "new")
      .map((l) => ({
        key: "lead-" + l.id,
        label: `Follow up: ${l.name}`,
        sub: `${l.company} · not yet contacted`,
        dot: "bg-[var(--info)]",
        target: { page: "Marketing", section: "marketing-leads", recordId: l.id } as NotificationTarget,
        meta: <DateText value={l.date} className="feed-meta" />,
      })),
  ]

  const ACTIVITY: Array<{
    key: string
    title: string
    desc: string
    dept: string
    date: string
    dotColor: string
    target: NotificationTarget
  }> = [...recentTx.slice(0, 5).map((t) => ({
      key: "tx-" + t.id,
      target: { page: "Finance", section: "finance-transactions", recordId: t.id } as NotificationTarget,
      title: t.type === "income" ? "Income recorded" : "Expense recorded",
      desc: t.description,
      dept: t.department,
      date: t.date,
      dotColor:
        t.type === "income" ? "bg-[var(--success)]" : "bg-[var(--danger)]",
    })), ...[...budgetRequests]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 3)
      .map((r) => ({
      key: "br-" + r.id,
      target: { page: "Finance", section: "finance-budgets", recordId: r.id } as NotificationTarget,
      title:
        r.status === "pending"
          ? "Budget request submitted"
          : `Budget ${r.status}`,
      desc: `${r.fromDept} — ${r.purpose}`,
      dept: r.fromDept,
      date: r.date,
      dotColor:
        r.status === "pending"
          ? "bg-[var(--warning)]"
          : r.status === "approved"
            ? "bg-[var(--success)]"
            : "bg-[var(--danger)]",
    }))]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8)

  return (
    <div className="dashboard-stack">
      {/* ── KPI Row ─────────────────────────────────────────────── */}
      <div className="dashboard-kpis">
        {KPI_CARDS.map((kpi, i) => (
          <Card
            key={kpi.label}
            radius={14}
            tone={kpi.tone}
            className={`stat-card rise rise-${i + 1}`}
          >
            <div className="dashboard-kpi">
            <div className="kpi-head">
              {/* Title */}
              <p
                className="clamp-1 text-[12px] font-medium"
                style={{ color: "var(--text-secondary)" }}
              >
                {kpi.label}
              </p>
              {/* Metric value */}
              <p className="kpi-value text-[26px] font-semibold leading-[30px] tracking-[-0.025em] text-[var(--text)]">
                {kpi.value}
              </p>
            </div>
            {/* Pill + helper, pinned to the card bottom */}
            <div className="kpi-meta">
              <PillBadge {...kpi.pill} />
              <span
                className="kpi-sub text-[12px]"
                style={{ color: "var(--text-muted)" }}
              >
                {kpi.sub}
              </span>
            </div>
            </div>
          </Card>
        ))}
      </div>

      {/* ── Financial Overview + Requires Attention ─────────────── */}
      <div className="dashboard-row">
        <Card padding={false} radius={14} className="dashboard-primary">
          {/* Header */}
          <div className="chart-card-header card-section-header flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-[18px] font-semibold text-[var(--text)] leading-tight">
                Financial Overview
              </h2>
              <p
                className="mt-1 text-[13px]"
                style={{ color: "var(--text-secondary)" }}
              >
                Income, expenses, and net revenue
              </p>
            </div>

            {/* Segmented time toggle */}
            <div
              className="segmented-control w-full sm:w-auto"
              role="group"
              aria-label="Financial overview range"
            >
              {TIME_RANGES.map((r, i) => (
                <button
                  key={r.label}
                  type="button"
                  onClick={() => setRangeIdx(i)}
                  aria-pressed={rangeIdx === i}
                  className="segmented-option"
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* Chart */}
          <div className="chart-body chart-content">
            <div className="chart-well">
              <div className="chart-canvas">
              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={0}
                debounce={100}
              >
                <AreaChart
                  data={chartData}
                  margin={{ top: 12, right: 8, bottom: 0, left: 0 }}
                  accessibilityLayer
                >
                  <defs>
                    <linearGradient
                      id="overviewIncomeArea"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        style={{ stopColor: C_INCOME, stopOpacity: 0.2 }}
                      />
                      <stop
                        offset="100%"
                        style={{ stopColor: C_INCOME, stopOpacity: 0 }}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid {...GRID_PROPS} />
                  <XAxis
                    dataKey="month"
                    tick={AXIS_TICK}
                    axisLine={BASELINE}
                    tickLine={false}
                    tickMargin={9}
                    minTickGap={28}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    tick={AXIS_TICK}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                    tickCount={4}
                    width={44}
                  />
                  <Tooltip
                    content={<ChartTooltip />}
                    cursor={{
                      stroke: "var(--border)",
                      strokeWidth: 1,
                      strokeDasharray: "4 4",
                    }}
                  />

                  <Area
                    type="monotone"
                    dataKey="income"
                    name="Income"
                    stroke={C_INCOME}
                    strokeWidth={3}
                    fill="url(#overviewIncomeArea)"
                    fillOpacity={1}
                    isAnimationActive={false}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    dot={(p: any) => (
                      <EndDot
                        {...p}
                        dataLength={chartData.length}
                        color={C_INCOME}
                      />
                    )}
                    activeDot={{
                      r: 4,
                      strokeWidth: 2,
                      stroke: "var(--surface)",
                      fill: C_INCOME,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="expense"
                    name="Expense"
                    stroke={C_EXPENSE}
                    strokeWidth={2.25}
                    strokeDasharray="6 5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    isAnimationActive={false}
                    dot={(p: any) => (
                      <EndDot
                        {...p}
                        dataLength={chartData.length}
                        color={C_EXPENSE}
                      />
                    )}
                    activeDot={{
                      r: 4,
                      strokeWidth: 2,
                      stroke: "var(--surface)",
                      fill: C_EXPENSE,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="net"
                    name="Net"
                    stroke={C_NET}
                    strokeWidth={2.5}
                    strokeDasharray="2 3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    dot={(p: any) => (
                      <EndDot
                        {...p}
                        dataLength={chartData.length}
                        color={C_NET}
                      />
                    )}
                    activeDot={{
                      r: 4,
                      strokeWidth: 2,
                      stroke: "var(--surface)",
                      fill: C_NET,
                    }}
                  />
                </AreaChart>
              </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Legend */}
          <div className="chart-content chart-legend pt-2 pb-4">
            {[
              { label: "Income", color: C_INCOME, pattern: "solid" },
              { label: "Expense", color: C_EXPENSE, pattern: "dashed" },
              { label: "Net", color: C_NET, pattern: "dotted" },
            ].map((l) => (
              <span key={l.label} className="chart-legend-item">
                <span
                  className="chart-legend-line"
                  style={
                    l.pattern === "solid"
                      ? { background: l.color }
                      : {
                          borderTop: `2px ${l.pattern} ${l.color}`,
                          height: 2,
                        }
                  }
                />
                {l.label}
              </span>
            ))}
          </div>
        </Card>

        {/* Requires Attention — right column alongside Financial Overview */}
        <Card
          padding={false}
          radius={14}
          className="dashboard-secondary flex flex-col"
        >
          <div
            className="card-section-header"
          >
            <h2 className="text-[16px] font-semibold text-[var(--text)]">
              Requires Attention
            </h2>
          </div>
          <ScrollArea className="flex flex-col">
            {ATTENTION_ITEMS.length === 0 ? (
              <p
                className="card-content text-[13px]"
                style={{ color: "var(--text-secondary)" }}
              >
                All clear — no items need attention.
              </p>
            ) : (
              ATTENTION_ITEMS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => openRecord(item.target)}
                  className="feed-row"
                >
                  <span aria-hidden="true" className={`feed-dot ${item.dot}`} />
                  <span className="feed-main">
                    <span className="feed-title">{item.label}</span>
                    <span className="feed-sub">{item.sub}</span>
                  </span>
                  {item.meta}
                </button>
              ))
            )}
          </ScrollArea>
        </Card>
      </div>
      {/* end Financial Overview + Requires Attention grid */}

      {/* ── Bottom row ──────────────────────────────────────────── */}
      <div className="dashboard-row">
        {/* Recent Transactions */}
        <div className="dashboard-primary transactions-region flex flex-col">
        <Card
          className="transactions-card flex flex-1 flex-col"
          padding={false}
          radius={14}
        >
          <div
            className="card-section-header flex flex-shrink-0 flex-wrap items-center justify-between gap-2"
          >
            <h2 className="text-[16px] font-semibold text-[var(--text)]">
              Recent Transactions
            </h2>
            <button
              type="button"
              onClick={() => setActivePage("Finance")}
              className="text-link relative z-[2] inline-flex h-8 cursor-pointer items-center gap-1 text-[12px] font-semibold"
            >
              View all
              <ChevronRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
          <ScrollArea className="table-scroll" items=":scope > table > tbody > tr">
            <table className="responsive-table w-full text-xs">
              <caption className="sr-only">Most recent transactions</caption>
              <thead>
                <tr>
                  <th className="text-left">Transaction</th>
                  <th className="text-left">Type</th>
                  <th className="text-right">Amount</th>
                  <th className="text-right">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentTx.length === 0 && (
                  <tr>
                    <td
                      colSpan={4}
                      className="text-center text-[var(--text-secondary)]"
                    >
                      No recent transactions to display.
                    </td>
                  </tr>
                )}
                {recentTx.map((tx) => (
                  <tr key={tx.id} className="tr-hover">
                    <td data-m="main" className="min-w-[14rem]">
                      <span className="cell-title clamp-title">
                        {tx.description}
                      </span>
                      <span className="cell-sub">
                        {tx.department} · <DateText value={tx.date} />
                      </span>
                    </td>
                    <td>
                      {tx.type === "income" ? (
                        <Badge variant="success">Income</Badge>
                      ) : (
                        <Badge variant="danger">Expense</Badge>
                      )}
                    </td>
                    <td
                      data-m="value"
                      className={`text-right font-semibold ${
                        tx.type === "income"
                          ? "text-[var(--success)]"
                          : "text-[var(--danger)]"
                      }`}
                    >
                      {tx.type === "income" ? "+" : "-"}
                      {fmt(tx.amount)}
                    </td>
                    <td data-m="status" className="text-right">
                      {STATUS_BADGE[tx.status]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollArea>
        </Card>
        </div>

        {/* Right column */}
        <div className="dashboard-secondary flex flex-col">
          {/* Recent Activity */}
          <Card className="flex flex-1 flex-col" padding={false} radius={14}>
            <div
              className="card-section-header"
            >
              <h2 className="text-[16px] font-semibold text-[var(--text)]">
                Recent Activity
              </h2>
            </div>
            <ScrollArea className="flex flex-col">
              {ACTIVITY.map((a) => (
                <button
                  key={a.key}
                  type="button"
                  onClick={() => openRecord(a.target)}
                  className="feed-row"
                >
                  <span aria-hidden="true" className={`feed-dot ${a.dotColor}`} />
                  <span className="feed-main">
                    <span className="feed-title">{a.title}</span>
                    <span className="feed-sub">{a.desc}</span>
                  </span>
                  <DateText value={a.date} className="feed-meta" />
                </button>
              ))}
            </ScrollArea>
          </Card>
        </div>
      </div>
    </div>
  )
}
