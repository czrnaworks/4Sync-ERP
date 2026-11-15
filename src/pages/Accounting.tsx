import { useState } from "react"
import {
  Bar,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ComposedChart,
  ResponsiveContainer,
} from "recharts"
import { useApp, Transaction, BudgetRequest } from "../context/AppContext"
import StatCard from "../components/ui/StatCard"
import GlassCard from "../components/ui/GlassCard"
import Badge from "../components/ui/Badge"
import DateText from "../components/ui/DateText"
import ScrollArea from "../components/ui/ScrollArea"
import Select from "../components/ui/Select"
import Button from "../components/ui/Button"
import RedirectBar from "../components/ui/RedirectBar"

function formatMoney(n: number) {
  return (
    "₱" +
    n.toLocaleString("en-PH", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })
  )
}

function exportTransactionsCSV(transactions: Transaction[]) {
  const header = [
    "ID",
    "Type",
    "Description",
    "Category",
    "Department",
    "Amount",
    "Date",
    "Status",
  ].join(",")
  const rows = transactions.map((t) =>
    [
      t.id,
      t.type,
      `"${t.description.replace(/"/g, '""')}"`,
      t.category,
      t.department,
      t.amount,
      t.date,
      t.status,
    ].join(","),
  )
  const csv = [header, ...rows].join("\n")
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = "4sync-transactions.csv"
  a.click()
  URL.revokeObjectURL(url)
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

function buildChartData(
  transactions: Transaction[],
  range: "3m" | "12m" | "all",
) {
  let filtered = transactions
  if (range !== "all") {
    const months = range === "3m" ? 3 : 12
    const cutoff = new Date()
    cutoff.setMonth(cutoff.getMonth() - months + 1)
    cutoff.setDate(1)
    filtered = transactions.filter((t) => new Date(t.date) >= cutoff)
  }

  const map: Record<string, ChartMonth> = {}
  filtered.forEach((t) => {
    const d = new Date(t.date)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
    const label =
      range === "all"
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

const CHART_RANGES = [
  { label: "3 Months", value: "3m" as const },
  { label: "Yearly", value: "12m" as const },
  { label: "Lifetime", value: "all" as const },
]

const STATUS_BADGE: Record<BudgetRequest["status"], React.ReactNode> = {
  pending: <Badge variant="warning">Pending</Badge>,
  approved: <Badge variant="success">Approved</Badge>,
  rejected: <Badge variant="danger">Rejected</Badge>,
}

const DEPT_BADGE: Record<string, React.ReactNode> = {
  Inventory: <Badge variant="warning" dot={false}>Inventory</Badge>,
  Marketing: <Badge variant="purple" dot={false}>Marketing</Badge>,
  Finance: <Badge variant="blue" dot={false}>Finance</Badge>,
  Accounting: <Badge variant="info" dot={false}>Accounting</Badge>,
}

const C_INCOME = "#168BFF"
const C_EXPENSE = "#F05C91"
const C_NET = "#18C7B5"
const CHART_COLORS: Record<string, string> = {
  income: C_INCOME,
  expense: C_EXPENSE,
  net: C_NET,
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tooltip text-xs">
      <p className="font-semibold text-(--text) mb-1.5">{label}</p>
      {payload.map((p: any) => {
        const color = CHART_COLORS[p.dataKey] ?? "var(--primary)"
        return (
          <p
            key={p.name}
            className="flex items-center justify-between gap-4 py-0.5"
          >
            <span className="flex items-center gap-2 text-(--text-secondary)">
              <span
                className="h-2 w-2 rounded-full"
                style={{ background: color }}
              />
              {p.name}
            </span>
            <strong style={{ color }}>{formatMoney(p.value)}</strong>
          </p>
        )
      })}
    </div>
  )
}

export default function Accounting() {
  const {
    transactions,
    budgetRequests,
    financeLoading,
    financeError,
    redirect,
  } = useApp()

  const [txDeptFilter, setTxDeptFilter] = useState<string>("all")
  const [budgetDeptFilter, setBudgetDeptFilter] = useState<string>("all")
  const [budgetStatusFilter, setBudgetStatusFilter] = useState<string>("all")
  const [chartRange, setChartRange] = useState<"3m" | "12m" | "all">("12m")

  const totalIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + t.amount, 0)
  const totalExpense = transactions
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + t.amount, 0)
  const netProfit = totalIncome - totalExpense
  const totalBudgetRequested = budgetRequests.reduce((s, r) => s + r.amount, 0)
  const totalBudgetApproved = budgetRequests
    .filter((r) => r.status === "approved")
    .reduce((s, r) => s + r.amount, 0)
  const budgetUtil =
    totalBudgetRequested > 0
      ? Math.round((totalBudgetApproved / totalBudgetRequested) * 100)
      : 0

  const monthlyData = buildChartData(transactions, chartRange)

  const filteredTx = transactions.filter(
    (t) => txDeptFilter === "all" || t.department === txDeptFilter,
  )
  const filteredBudget = budgetRequests.filter((r) => {
    if (budgetDeptFilter !== "all" && r.fromDept !== budgetDeptFilter)
      return false
    if (budgetStatusFilter !== "all" && r.status !== budgetStatusFilter)
      return false
    return true
  })

  const DEPT_OPTIONS = [
    { value: "all", label: "All Departments" },
    { value: "Finance", label: "Finance" },
    { value: "Inventory", label: "Inventory" },
    { value: "Marketing", label: "Marketing" },
    { value: "Accounting", label: "Accounting" },
  ]

  return (
    <div className="page-stack">
      <RedirectBar />
      {financeError && <p role="alert" className="text-sm text-(--danger)">{financeError}</p>}
      {/* KPI Row */}
      <div className="kpi-grid">
        <StatCard
          tone="positive"
          label="Consolidated Revenue"
          value={formatMoney(totalIncome)}
          trend={{ value: "+12.4%", direction: "up" }}
          sub="vs. prior period"
          className="rise rise-1"
        />
        <StatCard
          tone="negative"
          label="Total Operational Expenses"
          value={formatMoney(totalExpense)}
          trend={{ value: "+3.1%", direction: "down" }}
          sub="vs. prior period"
          className="rise rise-2"
        />
        <StatCard
          tone="info"
          label="Net Cash Flow"
          value={formatMoney(netProfit)}
          trend={{
            value: netProfit >= 0 ? "Profitable" : "Loss",
            direction: netProfit >= 0 ? "up" : "down",
          }}
          className="rise rise-3"
        />
        <StatCard
          tone="warning"
          label="Budget Utilization"
          value={`${budgetUtil}%`}
          sub={`${formatMoney(totalBudgetApproved)} approved`}
          className="rise rise-4"
        />
      </div>

      {/* Monthly Chart */}
      <GlassCard className="section-rise section-1 flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-[16px] font-semibold text-(--text) leading-5.5">
              Income vs. Expense
            </h2>
            <p className="text-[13px] text-(--text-secondary) mt-0.5">
              Consolidated financial performance
            </p>
          </div>
          <div
            className="segmented-control w-full sm:w-auto"
            role="group"
            aria-label="Income vs. expense range"
          >
            {CHART_RANGES.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => setChartRange(r.value)}
                aria-pressed={chartRange === r.value}
                className="segmented-option"
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
        <div className="chart-body">
          <div className="chart-legend pb-1">
            {[
              { label: "Income", color: C_INCOME, kind: "bar" },
              { label: "Expense", color: C_EXPENSE, kind: "bar" },
              { label: "Net", color: C_NET, kind: "line" },
            ].map((item) => (
              <span key={item.label} className="chart-legend-item">
                <span
                  className={
                    item.kind === "bar"
                      ? "chart-legend-bar"
                      : "chart-legend-line"
                  }
                  style={{ background: item.color }}
                />
                {item.label}
              </span>
            ))}
          </div>
          <div className="chart-well">
          <div className="chart-canvas">
          <ResponsiveContainer
            width="100%"
            height="100%"
            minWidth={0}
            debounce={100}
          >
            <ComposedChart
              data={monthlyData}
              margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
              barCategoryGap="34%"
              barGap={2}
              accessibilityLayer
            >
              <defs>
                <linearGradient id="barIncome" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#55B8FF" stopOpacity={1} />
                  <stop offset="100%" stopColor={C_INCOME} stopOpacity={0.72} />
                </linearGradient>
                <linearGradient id="barExpense" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={C_EXPENSE} stopOpacity={1} />
                  <stop
                    offset="100%"
                    stopColor={C_EXPENSE}
                    stopOpacity={0.68}
                  />
                </linearGradient>
                <linearGradient id="netArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={C_NET} stopOpacity={0.24} />
                  <stop offset="62%" stopColor={C_NET} stopOpacity={0.08} />
                  <stop offset="100%" stopColor={C_NET} stopOpacity={0} />
                </linearGradient>
              </defs>

              <CartesianGrid
                strokeDasharray="3 5"
                stroke="var(--chart-grid)"
                vertical={false}
              />
              <XAxis
                dataKey="month"
                tick={{
                  fontSize: 11,
                  fill: "var(--text-muted)",
                  fontWeight: 500,
                  letterSpacing: "0.03em",
                }}
                axisLine={{ stroke: "var(--border)", strokeWidth: 1 }}
                tickLine={false}
                tickMargin={10}
                minTickGap={28}
                interval="preserveStartEnd"
                height={32}
                padding={{ left: 6, right: 6 }}
              />
              <YAxis
                tick={{
                  fontSize: 11,
                  fill: "var(--text-muted)",
                  fontWeight: 500,
                }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `₱${Math.round(v / 1000)}k`}
                tickCount={4}
                width={44}
              />
              <Tooltip
                content={<CustomTooltip />}
                cursor={{ fill: "var(--sidebar-hover)" }}
                allowEscapeViewBox={{ x: false, y: true }}
              />
              <Bar
                dataKey="income"
                name="Income"
                fill="url(#barIncome)"
                stroke={C_INCOME}
                strokeWidth={1.25}
                radius={[0, 0, 0, 0]}
                maxBarSize={14}
                opacity={0.96}
                isAnimationActive={false}
              />
              <Bar
                dataKey="expense"
                name="Expense"
                fill="url(#barExpense)"
                stroke={C_EXPENSE}
                strokeWidth={1.25}
                radius={[0, 0, 0, 0]}
                maxBarSize={14}
                opacity={0.9}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="net"
                name="Net"
                stroke={C_NET}
                strokeWidth={2.5}
                fill="url(#netArea)"
                fillOpacity={1}
                isAnimationActive={false}
                strokeLinecap="round"
                strokeLinejoin="round"
                dot={(props: any) => {
                  const { cx, cy, index } = props
                  if (index !== monthlyData.length - 1 || cx == null)
                    return <g key="empty" />
                  return (
                    <g key="net-end">
                      <circle
                        cx={cx}
                        cy={cy}
                        r={9}
                        fill={C_NET}
                        opacity={0.15}
                      />
                      <circle
                        cx={cx}
                        cy={cy}
                        r={5.5}
                        fill={C_NET}
                        opacity={0.28}
                      />
                      <circle
                        cx={cx}
                        cy={cy}
                        r={3}
                        fill="var(--surface)"
                        stroke={C_NET}
                        strokeWidth={2}
                      />
                    </g>
                  )
                }}
                activeDot={{
                  r: 4,
                  strokeWidth: 2,
                  stroke: "var(--surface)",
                  fill: C_NET,
                }}
              />
            </ComposedChart>
          </ResponsiveContainer>
          </div>
          </div>
        </div>
      </GlassCard>

      {/* Transaction Consolidation */}
      <GlassCard padding={false} className="section-rise section-2">
        <div className="card-section-header flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-(--text) leading-5.5">
              Consolidated Audit Ledger
            </h2>
            <p className="text-[13px] text-(--text-secondary) mt-0.5">
              Read-only cross-department transaction mirror
            </p>
          </div>
          <div className="header-actions">
            <Select
              aria-label="Filter ledger by department"
              value={txDeptFilter}
              onChange={(e) => setTxDeptFilter(e.target.value)}
              options={DEPT_OPTIONS}
              className="min-h-8! h-8! py-0! text-xs! rounded-lg!"
            />
            <Button
              size="sm"
              onClick={() => exportTransactionsCSV(filteredTx)}
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 14 14"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M7 1v8M4 6l3 3 3-3M2 11h10" />
              </svg>
              Export CSV
            </Button>
          </div>
        </div>
        <ScrollArea className="table-scroll" items=":scope > table > tbody > tr">
          <table className="w-full text-xs">
            <caption className="sr-only">Consolidated transaction audit ledger</caption>
            <thead>
              <tr>
                <th className="text-left">Transaction</th>
                <th className="text-left">Date</th>
                <th className="text-left">Type</th>
                <th className="text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {financeLoading && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-(--text-secondary)">
                    Loading transactions...
                  </td>
                </tr>
              )}
              {!financeLoading && filteredTx.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="py-8 text-center text-(--text-secondary)"
                  >
                    No transactions match this department.
                  </td>
                </tr>
              )}
              {filteredTx.map((tx) => (
                <tr key={tx.id} className="tr-hover">
                  <td data-m="main" className="min-w-[16rem]">
                    <span className="cell-title clamp-title">{tx.description}</span>
                    <span className="cell-sub">
                      <span className="id-text">{tx.id.toUpperCase()}</span>
                      {" · "}
                      {tx.category} · {tx.department}
                      <span className="m-only">
                        {" · "}
                        <DateText value={tx.date} />
                      </span>
                    </span>
                  </td>
                  <td className="text-(--text-secondary)">
                    <DateText value={tx.date} />
                  </td>
                  <td data-m="status">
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
                        ? "text-(--success)"
                        : "text-(--danger)"
                    }`}
                  >
                    {tx.type === "income" ? "+" : "-"}
                    {formatMoney(tx.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollArea>
      </GlassCard>

      {/* Budget Request Tracker */}
      <GlassCard padding={false} className="section-rise section-3">
        <div className="card-section-header flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-(--text) leading-5.5">
              Budget Request Tracker
            </h2>
            <p className="text-[13px] text-(--text-secondary) mt-0.5">
              End-to-end status of all department budget requests
            </p>
          </div>
          <div className="header-actions">
            <Select
              aria-label="Filter budget requests by department"
              value={budgetDeptFilter}
              onChange={(e) => setBudgetDeptFilter(e.target.value)}
              options={DEPT_OPTIONS}
              className="min-h-8! h-8! py-0! text-xs! rounded-lg!"
            />
            <Select
              aria-label="Filter budget requests by status"
              value={budgetStatusFilter}
              onChange={(e) => setBudgetStatusFilter(e.target.value)}
              options={[
                { value: "all", label: "All Statuses" },
                { value: "pending", label: "Pending" },
                { value: "approved", label: "Approved" },
                { value: "rejected", label: "Rejected" },
              ]}
              className="min-h-8! h-8! py-0! text-xs! rounded-lg!"
            />
          </div>
        </div>
        <RedirectBar section="accounting-budgets" />
        <ScrollArea className="table-scroll" items=":scope > table > tbody > tr">
          <table className="w-full text-xs" data-section="accounting-budgets">
            <caption className="sr-only">Budget request tracker</caption>
            <thead>
              <tr>
                <th className="text-left">Request</th>
                <th className="text-left">Dept</th>
                <th className="text-left">Date</th>
                <th className="text-right">Amount</th>
                <th className="text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              {financeLoading && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-(--text-secondary)">
                    Loading budget requests...
                  </td>
                </tr>
              )}
              {!financeLoading && filteredBudget.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="py-8 text-center text-(--text-secondary)"
                  >
                    No budget requests match your filter.
                  </td>
                </tr>
              )}
              {filteredBudget.map((r) => (
                <tr
                  key={r.id}
                  data-record-id={r.id}
                  data-focused={redirect?.recordId === r.id || undefined}
                  className="tr-hover"
                >
                  <td data-m="main" className="min-w-[16rem]">
                    <span className="cell-title clamp-title">{r.purpose}</span>
                    <span className="cell-sub">
                      <span className="d-only">
                        <span className="id-text">{r.id.toUpperCase()}</span>
                        {" · "}
                        {r.description}
                      </span>
                      <span className="m-only">
                        {r.fromDept} · <DateText value={r.date} />
                      </span>
                    </span>
                  </td>
                  <td>{DEPT_BADGE[r.fromDept] || r.fromDept}</td>
                  <td className="text-(--text-secondary)">
                    <DateText value={r.date} />
                  </td>
                  <td data-m="value" className="text-right font-semibold">
                    {formatMoney(r.amount)}
                  </td>
                  <td data-m="status" className="text-right">
                    {STATUS_BADGE[r.status]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollArea>
      </GlassCard>
    </div>
  )
}
