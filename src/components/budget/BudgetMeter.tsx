import {
  budgetSegments,
  formatBudgetMoney,
  type DepartmentBudget,
} from "../../lib/budget"

interface BudgetMeterProps {
  budget: DepartmentBudget
  className?: string
}

/* Segmented bar: spent (ledger) → pending (open requests) → remaining.
   Widths are shares of the allotment; when spent + pending exceeds it,
   the bar rescales to the committed total and shows a danger edge. */
export default function BudgetMeter({ budget, className = "" }: BudgetMeterProps) {
  const seg = budgetSegments(budget)
  const summary = `${formatBudgetMoney(budget.spent)} spent, ${formatBudgetMoney(
    budget.pending,
  )} pending and ${formatBudgetMoney(budget.remaining)} remaining of ${formatBudgetMoney(
    budget.allotted,
  )}`
  return (
    <div
      role="img"
      aria-label={summary}
      data-over={budget.over > 0 || undefined}
      className={`budget-meter ${className}`}
    >
      {seg.spent > 0 && (
        <span className="budget-meter-seg" data-seg="spent" style={{ width: `${seg.spent}%` }} />
      )}
      {seg.pending > 0 && (
        <span className="budget-meter-seg" data-seg="pending" style={{ width: `${seg.pending}%` }} />
      )}
      {seg.remaining > 0 && (
        <span className="budget-meter-seg" data-seg="remaining" style={{ width: `${seg.remaining}%` }} />
      )}
    </div>
  )
}

/* Legend swatch shared by the cards and the Finance overview. */
export function BudgetSwatch({ seg }: { seg: "spent" | "pending" | "remaining" }) {
  return <span aria-hidden="true" className="budget-swatch" data-seg={seg} />
}
