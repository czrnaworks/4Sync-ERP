import { Check, X } from "lucide-react"
import type { BudgetRequest } from "../../context/AppContext"
import { formatDate } from "../../lib/date"
import { getRequestStage, REQUEST_STAGE_LABEL } from "../../lib/budget"

/* waiting = on Finance (warning); active = approved, awaiting purchase (info). */
type StepState = "done" | "waiting" | "active" | "upcoming" | "rejected"

interface RequestTimelineProps {
  request: BudgetRequest
  /* Date Finance acted on the request (the linked ledger entry's date). */
  decidedDate?: string
  className?: string
}

/* Pending Finance → Approved → Purchased; a rejected request ends at step 2. */
export default function RequestTimeline({
  request,
  decidedDate,
  className = "",
}: RequestTimelineProps) {
  const stage = getRequestStage(request)
  const steps: { label: string; state: StepState; date?: string }[] =
    stage === "rejected"
      ? [
          { label: "Submitted", state: "done", date: request.date },
          { label: "Rejected", state: "rejected", date: decidedDate },
        ]
      : [
          {
            label: REQUEST_STAGE_LABEL.pending,
            state: stage === "pending" ? "waiting" : "done",
            date: request.date,
          },
          {
            label: REQUEST_STAGE_LABEL.approved,
            state:
              stage === "pending" ? "upcoming" : stage === "approved" ? "active" : "done",
            date: stage === "pending" ? undefined : decidedDate,
          },
          {
            label: REQUEST_STAGE_LABEL.purchased,
            state: stage === "purchased" ? "done" : "upcoming",
            date: request.purchasedDate,
          },
        ]

  return (
    <ol
      className={`req-track ${className}`}
      aria-label={`Request status: ${REQUEST_STAGE_LABEL[stage]}`}
    >
      {steps.map((step) => (
        <li key={step.label} data-state={step.state} className="req-step">
          <span className="req-dot" aria-hidden="true">
            {step.state === "done" && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
            {step.state === "rejected" && <X className="h-2.5 w-2.5" strokeWidth={3} />}
          </span>
          <span className="req-text">
            <span className="req-label">{step.label}</span>
            {/* Unreached steps leave the date line blank (height reserved). */}
            <span className="req-date" aria-hidden={step.date ? undefined : true}>
              {step.date ? formatDate(step.date) : null}
            </span>
          </span>
        </li>
      ))}
    </ol>
  )
}
