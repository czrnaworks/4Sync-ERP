import { useApp } from "../../context/AppContext"
import {
  BUDGET_DEPARTMENTS,
  budgetSegments,
  formatBudgetMoney,
  getDepartmentBudget,
  getFiscalQuarter,
} from "../../lib/budget"
import Badge from "../ui/Badge"
import GlassCard from "../ui/GlassCard"
import BudgetMeter, { BudgetSwatch } from "./BudgetMeter"

const DEPT_VARIANT = {
  Inventory: "warning",
  Marketing: "purple",
  Accounting: "info",
} as const

/* Finance master view: allotted, depleted (posted expenses) and pending
   (open requests) budget for every department, as stacked bars. */
export default function DepartmentAllocation({ className = "" }: { className?: string }) {
  const { transactions, budgetRequests } = useApp()
  const quarter = getFiscalQuarter()
  const rows = BUDGET_DEPARTMENTS.map((d) =>
    getDepartmentBudget(d, transactions, budgetRequests, quarter),
  )
  const total = rows.reduce(
    (acc, r) => ({
      allotted: acc.allotted + r.allotted,
      spent: acc.spent + r.spent,
      pending: acc.pending + r.pending,
      remaining: acc.remaining + r.remaining,
    }),
    { allotted: 0, spent: 0, pending: 0, remaining: 0 },
  )
  const committedPct = Math.round(
    ((total.spent + total.pending) / Math.max(total.allotted, 1)) * 100,
  )

  return (
    <GlassCard padding={false} className={`alloc-card ${className}`}>
      <div className="card-section-header flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-semibold text-[var(--text)] leading-[22px]">
            Departmental Allocation
          </h2>
          <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">
            {quarter.label}
            <span aria-hidden="true"> · </span>
            <time dateTime={`${quarter.start}/${quarter.end}`}>{quarter.range}</time>
          </p>
        </div>
        <div className="alloc-legend" aria-hidden="true">
          <span>
            <BudgetSwatch seg="spent" /> Depleted
          </span>
          <span>
            <BudgetSwatch seg="pending" /> Pending
          </span>
          <span>
            <BudgetSwatch seg="remaining" /> Remaining
          </span>
        </div>
      </div>

      <div className="alloc-body">
        <ul className="alloc-list">
          {rows.map((r) => {
            const { usedPercent } = budgetSegments(r)
            return (
              <li key={r.department} className="alloc-row">
                <div className="alloc-name">
                  <Badge variant={DEPT_VARIANT[r.department]} dot={false}>
                    {r.department}
                  </Badge>
                  <span className="alloc-meta">
                    {r.pendingCount > 0
                      ? `${r.pendingCount} pending ${r.pendingCount === 1 ? "request" : "requests"}`
                      : "No open requests"}
                  </span>
                </div>
                <div className="alloc-bar">
                  <BudgetMeter budget={r} className="budget-meter-lg" />
                  <span
                    className="alloc-pct"
                    data-tone={r.over > 0 ? "danger" : undefined}
                  >
                    {usedPercent}%
                  </span>
                </div>
                <dl className="alloc-figures">
                  <div>
                    <dt>Allotted</dt>
                    <dd>{formatBudgetMoney(r.allotted)}</dd>
                  </div>
                  <div>
                    <dt>Depleted</dt>
                    <dd>{formatBudgetMoney(r.spent)}</dd>
                  </div>
                  <div>
                    <dt>Pending</dt>
                    <dd>{formatBudgetMoney(r.pending)}</dd>
                  </div>
                  <div>
                    <dt>Remaining</dt>
                    <dd data-tone={r.over > 0 ? "danger" : "success"}>
                      {r.over > 0
                        ? `−${formatBudgetMoney(r.over)}`
                        : formatBudgetMoney(r.remaining)}
                    </dd>
                  </div>
                </dl>
              </li>
            )
          })}
        </ul>

        <div className="alloc-total">
          <p>
            <span className="font-semibold text-[var(--text)]">{committedPct}%</span> of{" "}
            {formatBudgetMoney(total.allotted)} committed this quarter
          </p>
          <p>
            {formatBudgetMoney(total.spent)} depleted
            <span aria-hidden="true"> · </span>
            {formatBudgetMoney(total.pending)} pending
            <span aria-hidden="true"> · </span>
            <span className="font-semibold text-[var(--success)]">
              {formatBudgetMoney(total.remaining)}
            </span>{" "}
            remaining
          </p>
        </div>
      </div>
    </GlassCard>
  )
}
