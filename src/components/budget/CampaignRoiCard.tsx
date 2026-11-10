import { useApp } from "../../context/AppContext"
import { formatBudgetMoney, getCampaignRoi } from "../../lib/budget"
import type { KpiTone } from "../ui/StatCard"

interface CampaignRoiCardProps {
  tone?: KpiTone
  className?: string
}

/* Links campaign spend to the deal value that converted leads booked as
   Sales income in Finance. */
export default function CampaignRoiCard({
  tone = "positive",
  className = "",
}: CampaignRoiCardProps) {
  const { campaigns, leads } = useApp()
  const roi = getCampaignRoi(campaigns, leads)
  const scale = Math.max(roi.spend, roi.dealValue, 1)
  const positive = (roi.roiPercent ?? 0) >= 0
  const net = roi.dealValue - roi.spend

  return (
    <section
      aria-labelledby="campaign-roi"
      data-tone={tone}
      className={`glass kpi-card insight-card card-content rounded-[var(--radius)] ${className}`}
    >
      <div className="insight-stack">
        <header className="insight-head">
          <h2 id="campaign-roi" className="text-[12px] font-medium text-[var(--text-secondary)]">
            Campaign ROI
          </h2>
          <span className="insight-chip">All campaigns</span>
        </header>

        <div className="insight-figure">
          <div className="min-w-0">
            <p className="insight-label">Return on Spend</p>
            <p
              className={`kpi-value text-[26px] font-semibold leading-[30px] tracking-[-0.025em] ${
                roi.roiPercent === null
                  ? "text-[var(--text)]"
                  : positive
                    ? "text-[var(--success)]"
                    : "text-[var(--danger)]"
              }`}
            >
              {roi.roiPercent === null
                ? "—"
                : `${roi.roiPercent > 0 ? "+" : ""}${roi.roiPercent}%`}
            </p>
          </div>
          <p className="insight-aside">
            <span className="font-semibold text-[var(--text)]">
              {net >= 0 ? "+" : "−"}
              {formatBudgetMoney(Math.abs(net))}
            </span>{" "}
            net
          </p>
        </div>

        <div className="roi-flow" role="list">
          <div role="listitem" className="roi-flow-row">
            <div className="roi-flow-label">
              <span>Marketing spend</span>
              <span className="roi-flow-value">{formatBudgetMoney(roi.spend)}</span>
            </div>
            <div className="roi-track" aria-hidden="true">
              <span data-kind="spend" style={{ width: `${(roi.spend / scale) * 100}%` }} />
            </div>
          </div>
          <div role="listitem" className="roi-flow-row">
            <div className="roi-flow-label">
              <span>Deals booked in Finance</span>
              <span className="roi-flow-value">{formatBudgetMoney(roi.dealValue)}</span>
            </div>
            <div className="roi-track" aria-hidden="true">
              <span data-kind="deals" style={{ width: `${(roi.dealValue / scale) * 100}%` }} />
            </div>
          </div>
        </div>

        <p className="insight-foot">
          {roi.deals} converted {roi.deals === 1 ? "deal" : "deals"}
          <span aria-hidden="true"> · </span>
          Posted as Sales income
        </p>
      </div>
    </section>
  )
}
