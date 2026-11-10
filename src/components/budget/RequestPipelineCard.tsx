import { useApp, type Department } from "../../context/AppContext"
import {
  formatBudgetMoney,
  getRequestStage,
  REQUEST_STAGE_LABEL,
  type RequestStage,
} from "../../lib/budget"
import type { KpiTone } from "../ui/StatCard"

const STAGES: RequestStage[] = ["pending", "approved", "purchased"]

interface RequestPipelineCardProps {
  department: Department
  tone?: KpiTone
  className?: string
}

/* Count and value of a department's requests at each workflow stage. */
export default function RequestPipelineCard({
  department,
  tone = "warning",
  className = "",
}: RequestPipelineCardProps) {
  const { budgetRequests } = useApp()
  const mine = budgetRequests.filter((r) => r.fromDept === department)
  const byStage = STAGES.map((stage) => {
    const list = mine.filter((r) => getRequestStage(r) === stage)
    return { stage, count: list.length, amount: list.reduce((s, r) => s + r.amount, 0) }
  })
  const rejected = mine.filter((r) => r.status === "rejected").length

  return (
    <section
      aria-labelledby={`pipeline-${department}`}
      data-tone={tone}
      className={`glass kpi-card insight-card card-content rounded-[var(--radius)] ${className}`}
    >
      <div className="insight-stack">
        <header className="insight-head">
          <h2
            id={`pipeline-${department}`}
            className="text-[12px] font-medium text-[var(--text-secondary)]"
          >
            Request Status
          </h2>
          <span className="insight-chip">{mine.length} total</span>
        </header>

        <ol className="pipeline-steps">
          {byStage.map(({ stage, count, amount }) => (
            <li key={stage} className="pipeline-step" data-stage={stage}>
              <span className="pipeline-step-label">{REQUEST_STAGE_LABEL[stage]}</span>
              <span className="pipeline-step-count">{count}</span>
              <span className="pipeline-step-amount">{formatBudgetMoney(amount)}</span>
            </li>
          ))}
        </ol>

        <p className="insight-foot">
          {byStage[1].count > 0
            ? `${byStage[1].count} approved ${byStage[1].count === 1 ? "request" : "requests"} awaiting purchase`
            : "No approved funds awaiting purchase"}
          {rejected > 0 && (
            <>
              <span aria-hidden="true"> · </span>
              {rejected} rejected
            </>
          )}
        </p>
      </div>
    </section>
  )
}
