import { useApp } from "../../context/AppContext"
import {
  budgetSegments,
  formatBudgetMoney,
  getDepartmentBudget,
  getFiscalQuarter,
  type BudgetDepartment,
} from "../../lib/budget"
import type { KpiTone } from "../ui/StatCard"
import BudgetMeter, { BudgetSwatch } from "./BudgetMeter"

interface BudgetAllocationCardProps {
  department: BudgetDepartment
  tone?: KpiTone
  className?: string
}

/* Department view of its quarterly allotment: what's left to request,
   plus how much is already spent or waiting on Finance. */
export default function BudgetAllocationCard({
  department,
  tone = "info",
  className = "",
}: BudgetAllocationCardProps) {
  const { transactions, budgetRequests } = useApp()
  const quarter = getFiscalQuarter()
  const budget = getDepartmentBudget(department, transactions, budgetRequests, quarter)
  const { usedPercent } = budgetSegments(budget)

  return (
    <section
      aria-labelledby={`budget-${department}`}
      data-tone={tone}
      className={`glass kpi-card insight-card card-content rounded-[var(--radius)] ${className}`}
    >
      <div className="insight-stack">
        <header className="insight-head">
          <h2
            id={`budget-${department}`}
            className="text-[12px] font-medium text-[var(--text-secondary)]"
          >
            Budget Allocation
          </h2>
          <span className="insight-chip">{quarter.label}</span>
        </header>

        <div className="insight-figure">
          <div className="min-w-0">
            <p className="insight-label">Remaining Budget</p>
            <p
              className={`kpi-value text-[26px] font-semibold leading-[30px] tracking-[-0.025em] ${
                budget.remaining === 0 ? "text-[var(--danger)]" : "text-[var(--text)]"
              }`}
            >
              {formatBudgetMoney(budget.remaining)}
            </p>
          </div>
          <p className="insight-aside">
            <span className="font-semibold text-[var(--text)]">{usedPercent}%</span> used
          </p>
        </div>

        <BudgetMeter budget={budget} />

        <dl className="budget-legend">
          <div>
            <dt>
              <BudgetSwatch seg="spent" /> Spent
            </dt>
            <dd>{formatBudgetMoney(budget.spent)}</dd>
          </div>
          <div>
            <dt>
              <BudgetSwatch seg="pending" /> Pending
            </dt>
            <dd>{formatBudgetMoney(budget.pending)}</dd>
          </div>
          <div>
            <dt>Allotted</dt>
            <dd>{formatBudgetMoney(budget.allotted)}</dd>
          </div>
        </dl>

        <p className="insight-foot">
          {budget.over > 0 ? (
            <span className="font-semibold text-[var(--danger)]">
              Over allotment by {formatBudgetMoney(budget.over)}
            </span>
          ) : (
            <>
              {budget.pendingCount > 0
                ? `${budget.pendingCount} ${budget.pendingCount === 1 ? "request" : "requests"} awaiting Finance`
                : "No requests awaiting Finance"}
            </>
          )}
          <span aria-hidden="true"> · </span>
          <time dateTime={`${quarter.start}/${quarter.end}`}>{quarter.range}</time>
        </p>
      </div>
    </section>
  )
}
