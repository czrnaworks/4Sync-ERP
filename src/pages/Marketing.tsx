import { useState } from "react"
import { useApp, Campaign, Lead } from "../context/AppContext"
import StatCard from "../components/ui/StatCard"
import GlassCard from "../components/ui/GlassCard"
import Badge from "../components/ui/Badge"
import DateText from "../components/ui/DateText"
import ScrollArea from "../components/ui/ScrollArea"
import Button from "../components/ui/Button"
import Modal from "../components/ui/Modal"
import Input from "../components/ui/Input"
import Select from "../components/ui/Select"
import Textarea from "../components/ui/Textarea"
import InlineMessage from "../components/ui/InlineMessage"
import RedirectBar from "../components/ui/RedirectBar"
import { useToast } from "../components/ui/Toast"
import BudgetAllocationCard from "../components/budget/BudgetAllocationCard"
import CampaignRoiCard from "../components/budget/CampaignRoiCard"
import {
  convertLead as convertLeadRecord,
  createCampaign,
  createLead,
  createBudgetRequest,
  markLeadContacted,
  updateCampaignRecord,
} from "../lib/marketingApi"

function formatMoney(n: number) {
  return (
    "₱" +
    n.toLocaleString("en-PH", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })
  )
}

const CAMPAIGN_STATUS_BADGE: Record<Campaign["status"], React.ReactNode> = {
  draft: <Badge variant="neutral">Draft</Badge>,
  active: <Badge variant="success">Active</Badge>,
  paused: <Badge variant="warning">Paused</Badge>,
  completed: <Badge variant="info">Completed</Badge>,
}

const LEAD_STATUS_BADGE: Record<Lead["status"], React.ReactNode> = {
  new: <Badge variant="blue">New</Badge>,
  contacted: <Badge variant="warning">Contacted</Badge>,
  converted: <Badge variant="success">Converted</Badge>,
}

const CHANNELS = [
  "Multi-channel",
  "Email",
  "Social",
  "Events",
  "SEO",
  "Paid Search",
  "PR",
]

export default function Marketing() {
  const {
    campaigns,
    leads,
    marketingLoading,
    marketingError,
    financeLoading,
    financeError,
    addCampaign,
    updateCampaign,
    addLead,
    updateLead,
    addPersistedTransaction,
    addBudgetRequest,
    redirect,
  } = useApp()
  const toast = useToast()

  const [campaignModal, setCampaignModal] = useState<{
    open: boolean
    editing?: Campaign
  }>({ open: false })
  const [convertModal, setConvertModal] = useState<{
    open: boolean
    lead?: Lead
  }>({ open: false })
  const [addLeadModal, setAddLeadModal] = useState(false)
  const [budgetModal, setBudgetModal] = useState(false)

  const [campaignForm, setCampaignForm] = useState({
    name: "",
    status: "draft",
    budget: "",
    spent: "0",
    startDate: "",
    endDate: "",
    channel: "Email",
  })
  const [dealValue, setDealValue] = useState("")
  const [leadForm, setLeadForm] = useState({
    name: "",
    company: "",
    email: "",
    campaignId: campaigns[0]?.id || "",
  })
  const [budgetForm, setBudgetForm] = useState({
    amount: "",
    campaignId: "",
    description: "",
  })
  const [formError, setFormError] = useState("")

  const activeCampaigns = campaigns.filter((c) => c.status === "active").length
  const totalLeads = leads.length
  const converted = leads.filter((l) => l.status === "converted")
  const conversionRate =
    totalLeads > 0 ? Math.round((converted.length / totalLeads) * 100) : 0
  const pipelineValue =
    leads.filter((l) => l.status !== "converted").length * 8500

  async function saveCampaign() {
    const budget = Number(campaignForm.budget)
    const spent = Number(campaignForm.spent)
    if (!campaignForm.name.trim()) {
      setFormError("Campaign name is required.")
      return
    }
    if (!Number.isFinite(budget) || budget < 0) {
      setFormError("Budget must be zero or greater.")
      return
    }
    if (!Number.isFinite(spent) || spent < 0) {
      setFormError("Spent amount must be zero or greater.")
      return
    }
    if (spent > budget) {
      setFormError("Spent amount cannot exceed the campaign budget.")
      return
    }
    if (!campaignForm.startDate || !campaignForm.endDate) {
      setFormError("Start and end dates are required.")
      return
    }
    if (campaignForm.endDate < campaignForm.startDate) {
      setFormError("End date must be on or after the start date.")
      return
    }
    const data = {
      name: campaignForm.name.trim(),
      status: campaignForm.status as Campaign["status"],
      budget,
      spent,
      startDate: campaignForm.startDate,
      endDate: campaignForm.endDate,
      channel: campaignForm.channel,
    }
    try {
      if (campaignModal.editing) {
        const saved = await updateCampaignRecord(campaignModal.editing.id, data)
        updateCampaign(saved.id, saved)
        toast({ message: `Saved changes to ${saved.name}` })
      } else {
        const created = await createCampaign(data)
        addCampaign(created)
        toast({ message: "Campaign created", detail: `${created.name} · ${created.channel}` })
      }
      setCampaignModal({ open: false })
      setFormError("")
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Unable to save campaign",
      )
    }
  }

  function openEditCampaign(c: Campaign) {
    setCampaignForm({
      name: c.name,
      status: c.status,
      budget: String(c.budget),
      spent: String(c.spent),
      startDate: c.startDate,
      endDate: c.endDate,
      channel: c.channel,
    })
    setFormError("")
    setCampaignModal({ open: true, editing: c })
  }

  function openNewCampaign() {
    setCampaignForm({
      name: "",
      status: "draft",
      budget: "",
      spent: "0",
      startDate: "",
      endDate: "",
      channel: "Email",
    })
    setFormError("")
    setCampaignModal({ open: true })
  }

  async function convertLead() {
    if (!convertModal.lead) return
    const lead = convertModal.lead
    const val = Number(dealValue)
    if (isNaN(val) || val <= 0) {
      setFormError("Enter a deal value greater than zero.")
      return
    }
    try {
      const result = await convertLeadRecord(lead.id, val)
      updateLead(lead.id, result.lead)
      addPersistedTransaction(result.transaction)
      setConvertModal({ open: false })
      setDealValue("")
      setFormError("")
      toast({
        message: `Converted: ${lead.name}`,
        detail: `${formatMoney(val)} income recorded in Finance`,
      })
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Unable to convert lead",
      )
    }
  }

  async function markContacted(lead: Lead) {
    try {
      const updated = await markLeadContacted(lead.id)
      updateLead(lead.id, updated)
      toast({ message: `Marked as contacted: ${lead.name}` })
    } catch (error) {
      toast({
        message: error instanceof Error ? error.message : "Unable to update lead",
        tone: "danger",
      })
    }
  }

  async function saveNewLead() {
    if (!leadForm.name.trim()) {
      setFormError("Lead name is required.")
      return
    }
    if (!leadForm.company.trim()) {
      setFormError("Company is required.")
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(leadForm.email.trim())) {
      setFormError("Enter a valid email address.")
      return
    }
    if (!campaigns.some((campaign) => campaign.id === leadForm.campaignId)) {
      setFormError("Select a campaign.")
      return
    }
    try {
      const lead = await createLead({
        ...leadForm,
        status: "new",
        date: new Date().toISOString().split("T")[0],
      })
      addLead(lead)
      setAddLeadModal(false)
      setLeadForm({
        name: "",
        company: "",
        email: "",
        campaignId: campaigns[0]?.id || "",
      })
      setFormError("")
      toast({ message: "Lead added", detail: `${lead.name} · ${lead.company}` })
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Unable to add lead",
      )
    }
  }

  async function submitBudget() {
    const amt = Number(budgetForm.amount)
    if (isNaN(amt) || amt <= 0) {
      setFormError("Enter an amount greater than zero.")
      return
    }
    const campaign = campaigns.find((c) => c.id === budgetForm.campaignId)
    try {
      const request = await createBudgetRequest({
        fromDept: "Marketing",
        amount: amt,
        purpose: "Campaign Funding",
        description:
          budgetForm.description || `Funding for ${campaign?.name || "campaign"}`,
        status: "pending",
        date: new Date().toISOString().split("T")[0],
        campaignId: budgetForm.campaignId || undefined,
      })
      addBudgetRequest(request)
      setBudgetModal(false)
      setBudgetForm({ amount: "", campaignId: "", description: "" })
      setFormError("")
      toast({
        message: "Budget request submitted to Finance",
        detail: `${formatMoney(amt)} · Campaign Funding`,
      })
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Unable to submit budget request",
      )
    }
  }

  const getCampaignName = (id: string) =>
    campaigns.find((c) => c.id === id)?.name || "—"

  return (
    <div className="page-stack">
      <RedirectBar />
      {marketingError && <InlineMessage tone="danger">{marketingError}</InlineMessage>}
      {financeError && <InlineMessage tone="danger">{financeError}</InlineMessage>}
      {/* KPI Row */}
      <div className="kpi-grid">
        <StatCard
          tone="warning"
          label="Active Campaigns"
          value={String(activeCampaigns)}
          sub={`of ${campaigns.length} campaigns`}
          className="rise rise-1"
        />
        <StatCard
          tone="info"
          label="Total Leads"
          value={String(totalLeads)}
          trend={{ value: `${converted.length} converted`, direction: "up" }}
          className="rise rise-2"
        />
        <StatCard
          tone="positive"
          label="Conversion Rate"
          value={`${conversionRate}%`}
          trend={{
            value: conversionRate > 30 ? "Strong" : "Growing",
            direction: "up",
          }}
          className="rise rise-3"
        />
        <StatCard
          tone="emerald"
          label="Pipeline Value"
          value={formatMoney(pipelineValue)}
          sub="est. open deals"
          className="rise rise-4"
        />
      </div>

      {financeLoading ? (
        <p role="status" className="text-sm text-(--text-secondary)">
          Loading marketing budget...
        </p>
      ) : financeError ? null : (
        <div className="insight-grid">
          <BudgetAllocationCard department="Marketing" tone="info" className="rise rise-1" />
          <CampaignRoiCard tone="positive" className="rise rise-2" />
        </div>
      )}

      {/* Campaigns */}
      <GlassCard padding={false} className="section-rise section-1">
        <div className="card-section-header flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--text)] leading-[22px]">
              Campaigns
            </h2>
            <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">
              {campaigns.length} campaigns · {activeCampaigns} active
            </p>
          </div>
          <div className="header-actions">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setFormError("")
                setBudgetModal(true)
              }}
            >
              Request Budget
            </Button>
            <Button size="sm" onClick={openNewCampaign}>
              New Campaign
            </Button>
          </div>
        </div>
        <RedirectBar section="marketing-campaigns" />
        <ScrollArea className="table-scroll" items=":scope > table > tbody > tr">
          <table className="w-full text-xs" data-section="marketing-campaigns">
            <caption className="sr-only">
              Marketing campaign performance
            </caption>
            <thead>
              <tr>
                <th className="text-left">Campaign</th>
                <th className="text-left">Status</th>
                <th className="text-right">Budget</th>
                <th className="text-left">Progress</th>
                <th className="text-right">Leads</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {marketingLoading && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-(--text-secondary)">
                    Loading campaigns...
                  </td>
                </tr>
              )}
              {!marketingLoading && campaigns.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 text-center text-[var(--text-secondary)]"
                  >
                    No campaigns yet. Create a campaign to start tracking
                    performance.
                  </td>
                </tr>
              )}
              {campaigns.map((c) => {
                const pct =
                  c.budget > 0
                    ? Math.min(100, Math.round((c.spent / c.budget) * 100))
                    : 0
                const cLeads = leads.filter((l) => l.campaignId === c.id)
                return (
                  <tr
                    key={c.id}
                    data-record-id={c.id}
                    data-focused={redirect?.recordId === c.id || undefined}
                    className="tr-hover"
                  >
                    <td data-m="main" className="min-w-[16rem]">
                      <span className="cell-title clamp-title">{c.name}</span>
                      <span className="cell-sub">
                        {c.channel}
                        {" · "}
                        <DateText value={c.startDate} /> –{" "}
                        <DateText value={c.endDate} />
                      </span>
                    </td>
                    <td data-m="status">{CAMPAIGN_STATUS_BADGE[c.status]}</td>
                    <td data-m="value" className="text-right font-semibold">
                      {formatMoney(c.budget)}
                      <span className="cell-sub d-only text-right">
                        {formatMoney(c.spent)} spent
                      </span>
                    </td>
                    <td>
                      <div className="flex w-full min-w-[7rem] max-w-[12rem] items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--sidebar-hover)]">
                          <div
                            className={`h-full rounded-full ${
                              pct > 90
                                ? "bg-[var(--danger)]"
                                : pct > 70
                                  ? "bg-[var(--warning)]"
                                  : "bg-[var(--info)]"
                            }`}
                            style={{ width: pct + "%" }}
                          />
                        </div>
                        <span className="fixed-value w-8 text-right text-[var(--text-secondary)]">
                          {pct}%
                        </span>
                      </div>
                    </td>
                    <td className="text-right text-[var(--text-secondary)]">
                      {cLeads.length}
                    </td>
                    <td data-m="action" className="text-right">
                      <button
                        type="button"
                        onClick={() => openEditCampaign(c)}
                        className="table-action"
                        aria-label={`Edit ${c.name}`}
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </ScrollArea>
      </GlassCard>

      {/* Leads */}
      <GlassCard padding={false} className="section-rise section-2">
        <div className="card-section-header flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--text)] leading-[22px]">
              Leads
            </h2>
            <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">
              {leads.length} leads · {converted.length} converted
            </p>
          </div>
          <Button
            size="sm"
            disabled={campaigns.length === 0}
            onClick={() => {
              setFormError("")
              setAddLeadModal(true)
            }}
          >
            Add Lead
          </Button>
        </div>
        <RedirectBar section="marketing-leads" />
        <ScrollArea className="table-scroll" items=":scope > table > tbody > tr">
          <table className="w-full text-xs" data-section="marketing-leads">
            <caption className="sr-only">Marketing lead pipeline</caption>
            <thead>
              <tr>
                <th className="text-left">Lead</th>
                <th className="text-left">Campaign</th>
                <th className="text-left">Status</th>
                <th className="text-right">Deal Value</th>
                <th className="text-right">Date</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {marketingLoading && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-(--text-secondary)">
                    Loading leads...
                  </td>
                </tr>
              )}
              {!marketingLoading && leads.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 text-center text-[var(--text-secondary)]"
                  >
                    No leads yet. Add a lead to begin building the pipeline.
                  </td>
                </tr>
              )}
              {leads.map((l) => (
                <tr
                  key={l.id}
                  data-record-id={l.id}
                  data-focused={redirect?.recordId === l.id || undefined}
                  className="tr-hover"
                >
                  <td data-m="main" className="min-w-[14rem]">
                    <span className="cell-title clamp-title">{l.name}</span>
                    <span className="cell-sub">
                      {l.company}
                      <span className="m-only">
                        {" · "}
                        <DateText value={l.date} />
                      </span>
                    </span>
                  </td>
                  <td className="max-w-[14rem] text-[var(--text-secondary)]">
                    <span className="clamp-1">
                      {getCampaignName(l.campaignId)}
                    </span>
                  </td>
                  <td data-m="status">{LEAD_STATUS_BADGE[l.status]}</td>
                  <td data-m="value" className="text-right font-semibold">
                    {l.dealValue ? (
                      formatMoney(l.dealValue)
                    ) : (
                      <span className="text-[var(--text-muted)]">
                        <span aria-hidden="true" className="d-only">—</span>
                        <span className="sr-only">No deal value</span>
                      </span>
                    )}
                  </td>
                  <td className="text-right text-[var(--text-secondary)]">
                    <DateText value={l.date} />
                  </td>
                  <td data-m="action" className="text-right">
                    {l.status === "new" && (
                      <Button
                        size="inline"
                        variant="outline"
                        onClick={() => markContacted(l)}
                      >
                        Contact
                      </Button>
                    )}
                    {l.status === "contacted" && (
                      <Button
                        size="inline"
                        variant="success"
                        onClick={() => {
                          setFormError("")
                          setConvertModal({ open: true, lead: l })
                        }}
                      >
                        Convert
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollArea>
      </GlassCard>

      {/* Campaign Modal */}
      <Modal
        open={campaignModal.open}
        onClose={() => setCampaignModal({ open: false })}
        title={campaignModal.editing ? "Edit Campaign" : "New Campaign"}
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Campaign Name"
            required
            value={campaignForm.name}
            onChange={(e) => {
              setFormError("")
              setCampaignForm((f) => ({ ...f, name: e.target.value }))
            }}
            placeholder="Campaign name"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Status"
              value={campaignForm.status}
              onChange={(e) =>
                setCampaignForm((f) => ({ ...f, status: e.target.value }))
              }
              options={[
                { value: "draft", label: "Draft" },
                { value: "active", label: "Active" },
                { value: "paused", label: "Paused" },
                { value: "completed", label: "Completed" },
              ]}
            />
            <Select
              label="Channel"
              value={campaignForm.channel}
              onChange={(e) =>
                setCampaignForm((f) => ({ ...f, channel: e.target.value }))
              }
              options={CHANNELS.map((c) => ({ value: c, label: c }))}
            />
          </div>
          {formError && (
            <InlineMessage tone="danger">{formError}</InlineMessage>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Budget (PHP)"
              type="number"
              value={campaignForm.budget}
              onChange={(e) =>
                setCampaignForm((f) => ({ ...f, budget: e.target.value }))
              }
            />
            <Input
              label="Spent (PHP)"
              type="number"
              value={campaignForm.spent}
              onChange={(e) =>
                setCampaignForm((f) => ({ ...f, spent: e.target.value }))
              }
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Start Date"
              type="date"
              value={campaignForm.startDate}
              onChange={(e) =>
                setCampaignForm((f) => ({ ...f, startDate: e.target.value }))
              }
            />
            <Input
              label="End Date"
              type="date"
              value={campaignForm.endDate}
              onChange={(e) =>
                setCampaignForm((f) => ({ ...f, endDate: e.target.value }))
              }
            />
          </div>
          <div className="modal-actions">
            <Button
              variant="outline"
              onClick={() => setCampaignModal({ open: false })}
            >
              Cancel
            </Button>
            <Button onClick={saveCampaign}>
              {campaignModal.editing ? "Save Changes" : "Create Campaign"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Convert Lead Modal */}
      <Modal
        open={convertModal.open}
        onClose={() => setConvertModal({ open: false })}
        title="Convert Lead"
        width="max-w-sm"
      >
        <div className="flex flex-col gap-4">
          {convertModal.lead && (
            <>
              <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
                Converting records the deal value as income in Finance.
              </p>
              <dl className="confirm-summary">
                <div className="confirm-summary-row">
                  <dt>Lead</dt>
                  <dd>{convertModal.lead.name}</dd>
                </div>
                <div className="confirm-summary-row">
                  <dt>Company</dt>
                  <dd>{convertModal.lead.company}</dd>
                </div>
                <div className="confirm-summary-row">
                  <dt>Campaign</dt>
                  <dd>{getCampaignName(convertModal.lead.campaignId)}</dd>
                </div>
              </dl>
            </>
          )}
          <Input
            label="Deal Value (PHP)"
            type="number"
            min="1"
            error={formError}
            value={dealValue}
            onChange={(e) => {
              setFormError("")
              setDealValue(e.target.value)
            }}
            placeholder="Enter deal amount"
          />
          <div className="modal-actions">
            <Button
              variant="outline"
              onClick={() => setConvertModal({ open: false })}
            >
              Cancel
            </Button>
            <Button variant="success" onClick={convertLead}>
              Confirm Conversion
            </Button>
          </div>
        </div>
      </Modal>

      {/* Add Lead Modal */}
      <Modal
        open={addLeadModal}
        onClose={() => setAddLeadModal(false)}
        title="Add Lead"
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Name"
            required
            value={leadForm.name}
            onChange={(e) => {
              setFormError("")
              setLeadForm((f) => ({ ...f, name: e.target.value }))
            }}
            placeholder="Lead name"
          />
          <Input
            label="Company"
            value={leadForm.company}
            onChange={(e) =>
              setLeadForm((f) => ({ ...f, company: e.target.value }))
            }
            placeholder="Company name"
          />
          <Input
            label="Email"
            type="email"
            value={leadForm.email}
            onChange={(e) =>
              setLeadForm((f) => ({ ...f, email: e.target.value }))
            }
            placeholder="email@company.com"
          />
          <Select
            label="Campaign"
            value={leadForm.campaignId}
            onChange={(e) =>
              setLeadForm((f) => ({ ...f, campaignId: e.target.value }))
            }
            options={campaigns.map((c) => ({ value: c.id, label: c.name }))}
          />
          {formError && (
            <InlineMessage tone="danger">{formError}</InlineMessage>
          )}
          <div className="modal-actions">
            <Button variant="outline" onClick={() => setAddLeadModal(false)}>
              Cancel
            </Button>
            <Button onClick={saveNewLead}>Add Lead</Button>
          </div>
        </div>
      </Modal>

      {/* Budget Modal */}
      <Modal
        open={budgetModal}
        onClose={() => setBudgetModal(false)}
        title="Request Campaign Budget"
      >
        <div className="flex flex-col gap-4">
          <InlineMessage>
            This request will be sent to <strong>Finance</strong> for approval.
          </InlineMessage>
          <Select
            label="Campaign"
            value={budgetForm.campaignId}
            onChange={(e) =>
              setBudgetForm((f) => ({ ...f, campaignId: e.target.value }))
            }
            options={[
              { value: "", label: "General / No specific campaign" },
              ...campaigns.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
          <Input
            label="Amount (PHP)"
            type="number"
            min="0"
            error={formError}
            value={budgetForm.amount}
            onChange={(e) => {
              setFormError("")
              setBudgetForm((f) => ({ ...f, amount: e.target.value }))
            }}
          />
          <Textarea
            label="Description"
            value={budgetForm.description}
            onChange={(e) =>
              setBudgetForm((f) => ({ ...f, description: e.target.value }))
            }
            rows={3}
            placeholder="What will the budget be used for?"
          />
          <div className="modal-actions">
            <Button variant="outline" onClick={() => setBudgetModal(false)}>
              Cancel
            </Button>
            <Button onClick={submitBudget}>Submit Request</Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
