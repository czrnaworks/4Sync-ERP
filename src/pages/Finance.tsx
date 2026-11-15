import { useState } from "react"
import { useApp, BudgetRequest } from "../context/AppContext"
import StatCard from "../components/ui/StatCard"
import GlassCard from "../components/ui/GlassCard"
import Badge from "../components/ui/Badge"
import DateText from "../components/ui/DateText"
import ScrollArea from "../components/ui/ScrollArea"
import Button from "../components/ui/Button"
import Modal from "../components/ui/Modal"
import Input from "../components/ui/Input"
import Select from "../components/ui/Select"
import InlineMessage from "../components/ui/InlineMessage"
import ConfirmDialog from "../components/ui/ConfirmDialog"
import RedirectBar from "../components/ui/RedirectBar"
import { useToast } from "../components/ui/Toast"
import { createTransaction, decideBudgetRequest } from "../lib/financeApi"
import DepartmentAllocation from "../components/budget/DepartmentAllocation"
import RequestTimeline from "../components/budget/RequestTimeline"

const CATEGORIES = [
  "Sales",
  "Services",
  "Operations",
  "IT",
  "Marketing",
  "Equipment",
  "HR",
  "Other",
]

function formatMoney(n: number) {
  return (
    "₱" +
    n.toLocaleString("en-PH", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })
  )
}

const DEPT_BADGE: Record<string, React.ReactNode> = {
  Inventory: <Badge variant="warning" dot={false}>Inventory</Badge>,
  Marketing: <Badge variant="purple" dot={false}>Marketing</Badge>,
  Finance: <Badge variant="blue" dot={false}>Finance</Badge>,
  Accounting: <Badge variant="info" dot={false}>Accounting</Badge>,
}

const STATUS_BADGE: Record<BudgetRequest["status"], React.ReactNode> = {
  pending: <Badge variant="warning">Pending</Badge>,
  approved: <Badge variant="success">Approved</Badge>,
  rejected: <Badge variant="danger">Rejected</Badge>,
}

export default function Finance() {
  const {
    transactions,
    budgetRequests,
    financeLoading,
    financeError,
    addPersistedTransaction,
    updateBudgetRequest,
    redirect,
  } = useApp()
  const toast = useToast()

  const [showTxForm, setShowTxForm] = useState(false)
  const [pendingDecision, setPendingDecision] = useState<{
    action: "approve" | "reject"
    request: BudgetRequest
  } | null>(null)
  const [filterType, setFilterType] = useState<"all" | "income" | "expense">(
    "all",
  )
  const [filterDateFrom, setFilterDateFrom] = useState("")
  const [filterDateTo, setFilterDateTo] = useState("")

  const [form, setForm] = useState({
    type: "income",
    amount: "",
    description: "",
    category: "Sales",
    date: new Date().toISOString().split("T")[0],
  })
  const [formErr, setFormErr] = useState("")

  const income = transactions
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + t.amount, 0)
  const expense = transactions
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + t.amount, 0)
  const net = income - expense
  const pendingRequests = budgetRequests.filter((r) => r.status === "pending")

  const filtered = transactions.filter((t) => {
    if (filterType !== "all" && t.type !== filterType) return false
    if (filterDateFrom && t.date < filterDateFrom) return false
    if (filterDateTo && t.date > filterDateTo) return false
    return true
  })

  async function submitTx() {
    if (
      !form.amount ||
      isNaN(Number(form.amount)) ||
      Number(form.amount) <= 0
    ) {
      setFormErr("Enter a valid amount")
      return
    }
    if (!form.description.trim()) {
      setFormErr("Description is required")
      return
    }
    if (!form.date) {
      setFormErr("Date is required")
      return
    }
    try {
      const transaction = await createTransaction({
        type: form.type as "income" | "expense",
        amount: parseFloat(form.amount),
        description: form.description.trim(),
        category: form.category,
        date: form.date,
      })
      addPersistedTransaction(transaction)
      setForm({
        type: "income",
        amount: "",
        description: "",
        category: "Sales",
        date: new Date().toISOString().split("T")[0],
      })
      setFormErr("")
      setShowTxForm(false)
      toast({
        message: "Transaction added",
        detail: `${transaction.type === "income" ? "+" : "-"}${formatMoney(transaction.amount)} · ${transaction.description}`,
      })
    } catch (error) {
      setFormErr(
        error instanceof Error ? error.message : "Unable to save transaction",
      )
    }
  }

  async function approveBudget(req: BudgetRequest) {
    try {
      const result = await decideBudgetRequest(req.id, "approved")
      updateBudgetRequest(
        result.budgetRequest.id,
        "approved",
        result.budgetRequest.linkedTransactionId,
      )
      if (result.transaction) addPersistedTransaction(result.transaction)
      toast({
        message: `Approved: ${req.purpose}`,
        detail: `${formatMoney(req.amount)} expense posted for ${req.fromDept}`,
      })
      return true
    } catch (error) {
      toast({
        message: error instanceof Error ? error.message : "Unable to approve request",
        tone: "danger",
      })
      return false
    }
  }

  async function rejectBudget(req: BudgetRequest) {
    try {
      await decideBudgetRequest(req.id, "rejected")
      updateBudgetRequest(req.id, "rejected")
      toast({
        message: `Rejected: ${req.purpose}`,
        detail: `${formatMoney(req.amount)} request from ${req.fromDept}`,
        tone: "danger",
      })
      return true
    } catch (error) {
      toast({
        message: error instanceof Error ? error.message : "Unable to reject request",
        tone: "danger",
      })
      return false
    }
  }

  async function confirmDecision() {
    if (!pendingDecision) return
    const saved =
      pendingDecision.action === "approve"
        ? await approveBudget(pendingDecision.request)
        : await rejectBudget(pendingDecision.request)
    if (saved) setPendingDecision(null)
  }

  return (
    <div className="page-stack">
      <RedirectBar />
      {financeError && <InlineMessage tone="danger">{financeError}</InlineMessage>}
      {/* KPI Row */}
      <div className="kpi-grid">
        <StatCard
          tone="positive"
          label="Total Income"
          value={formatMoney(income)}
          trend={{ value: "+12.4%", direction: "up" }}
          sub="vs. last month"
          className="rise rise-1"
        />
        <StatCard
          tone="negative"
          label="Total Expenses"
          value={formatMoney(expense)}
          trend={{ value: "+3.1%", direction: "down" }}
          sub="vs. last month"
          className="rise rise-2"
        />
        <StatCard
          tone="info"
          label="Net Balance"
          value={formatMoney(net)}
          trend={{
            value: net >= 0 ? "Positive" : "Negative",
            direction: net >= 0 ? "up" : "down",
          }}
          className="rise rise-3"
        />
        <StatCard
          tone="warning"
          label="Pending Requests"
          value={String(pendingRequests.length)}
          sub={`${formatMoney(pendingRequests.reduce((s, r) => s + r.amount, 0))} total`}
          className="rise rise-4"
        />
      </div>

      {financeLoading ? (
        <p role="status" className="text-sm text-(--text-secondary)">
          Loading department allocations...
        </p>
      ) : financeError ? null : (
        <DepartmentAllocation className="section-rise section-1" />
      )}

      {/* Transaction History */}
      <GlassCard padding={false} className="section-rise section-2">
        <div className="card-section-header flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--text)] leading-[22px]">
              Transaction History
            </h2>
            <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">
              Showing {filtered.length} of {transactions.length} transactions
            </p>
          </div>
          {/* Mobile: filters + Add on row 1, the date range on its own row.
              ≥ 640px: one line (filters · dates · Add). See .tx-toolbar. */}
          <div className="tx-toolbar">
            <div className="tx-toolbar-filters" role="group" aria-label="Filter by type">
              {(["all", "income", "expense"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setFilterType(t)}
                  aria-pressed={filterType === t}
                  type="button"
                  className="toolbar-chip"
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="tx-toolbar-dates">
              <input
                type="date"
                aria-label="Filter transactions from date"
                value={filterDateFrom}
                onChange={(e) => setFilterDateFrom(e.target.value)}
                className="toolbar-input toolbar-date"
              />
              <span aria-hidden="true" className="text-xs text-[var(--text-secondary)]">
                –
              </span>
              <input
                type="date"
                aria-label="Filter transactions to date"
                value={filterDateTo}
                onChange={(e) => setFilterDateTo(e.target.value)}
                className="toolbar-input toolbar-date"
              />
            </div>
            <Button
              size="sm"
              className="tx-toolbar-action"
              onClick={() => setShowTxForm(true)}
            >
              Add
            </Button>
          </div>
        </div>

        <RedirectBar section="finance-transactions" />
        <ScrollArea className="table-scroll" items=":scope > table > tbody > tr">
          <table className="w-full text-xs" data-section="finance-transactions">
            <caption className="sr-only">Filtered finance transactions</caption>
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
                  <td colSpan={4} className="py-8 text-center text-(--text-secondary)">
                    Loading transactions...
                  </td>
                </tr>
              )}
              {!financeLoading && filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="py-8 text-center text-[var(--text-secondary)]"
                  >
                    No transactions match your filter.
                  </td>
                </tr>
              )}
              {filtered.map((tx) => (
                <tr
                  key={tx.id}
                  data-record-id={tx.id}
                  data-focused={redirect?.recordId === tx.id || undefined}
                  className="tr-hover"
                >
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
                  <td className="text-[var(--text-secondary)]">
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
                        ? "text-[var(--success)]"
                        : "text-[var(--danger)]"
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

      {/* Budget Requests */}
      <GlassCard padding={false} className="section-rise section-3">
        <div className="card-section-header flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--text)] leading-[22px]">
              Budget Requests
            </h2>
            <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
              Approve or reject requests from other departments
            </p>
          </div>
          {pendingRequests.length > 0 && (
            <Badge variant="warning">{pendingRequests.length} pending</Badge>
          )}
        </div>
        <RedirectBar section="finance-budgets" />
        <ScrollArea className="table-scroll" items=":scope > table > tbody > tr">
          <table className="w-full text-xs" data-section="finance-budgets">
            <caption className="sr-only">Department budget requests</caption>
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
              {!financeLoading && budgetRequests.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="py-8 text-center text-[var(--text-secondary)]"
                  >
                    No budget requests yet.
                  </td>
                </tr>
              )}
              {budgetRequests.map((r) => (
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
                  <td className="text-[var(--text-secondary)]">
                    <DateText value={r.date} />
                  </td>
                  <td data-m="value" className="text-right font-semibold">
                    {formatMoney(r.amount)}
                  </td>
                  <td data-m="status" className="text-right">
                    {r.status === "pending" ? (
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="inline"
                          variant="success"
                          onClick={() =>
                            setPendingDecision({ action: "approve", request: r })
                          }
                        >
                          Approve
                        </Button>
                        <Button
                          size="inline"
                          variant="danger"
                          onClick={() =>
                            setPendingDecision({ action: "reject", request: r })
                          }
                        >
                          Reject
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-end gap-1.5">
                        {STATUS_BADGE[r.status]}
                        <RequestTimeline
                          request={r}
                          decidedDate={transactions.find(
                            (transaction) => transaction.id === r.linkedTransactionId,
                          )?.date}
                          className="d-only"
                        />
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollArea>
      </GlassCard>

      {/* Approve / Reject confirmation */}
      <ConfirmDialog
        open={!!pendingDecision}
        title={
          pendingDecision?.action === "approve"
            ? "Approve budget request?"
            : "Reject budget request?"
        }
        description={
          pendingDecision?.action === "approve"
            ? "Approving posts this amount as an expense in the transaction ledger."
            : "The requesting department will see this request as rejected."
        }
        details={
          pendingDecision
            ? [
                { label: "Request", value: pendingDecision.request.purpose },
                { label: "Department", value: pendingDecision.request.fromDept },
                { label: "Amount", value: formatMoney(pendingDecision.request.amount) },
              ]
            : []
        }
        confirmLabel={pendingDecision?.action === "approve" ? "Approve" : "Reject"}
        tone={pendingDecision?.action === "approve" ? "success" : "danger"}
        onConfirm={confirmDecision}
        onCancel={() => setPendingDecision(null)}
      />

      {/* Add Transaction Modal */}
      <Modal
        open={showTxForm}
        onClose={() => {
          setShowTxForm(false)
          setFormErr("")
        }}
        title="Add Transaction"
      >
        <div className="flex flex-col gap-4">
          <Select
            label="Type"
            value={form.type}
            onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
            options={[
              { value: "income", label: "Income" },
              { value: "expense", label: "Expense" },
            ]}
          />
          <Input
            label="Amount (PHP)"
            type="number"
            min="0"
            step="0.01"
            placeholder="0.00"
            value={form.amount}
            onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
          />
          <Input
            label="Description"
            placeholder="Transaction description"
            value={form.description}
            onChange={(e) =>
              setForm((f) => ({ ...f, description: e.target.value }))
            }
          />
          <Select
            label="Category"
            value={form.category}
            onChange={(e) =>
              setForm((f) => ({ ...f, category: e.target.value }))
            }
            options={CATEGORIES.map((c) => ({ value: c, label: c }))}
          />
          <Input
            label="Date"
            type="date"
            value={form.date}
            onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
          />
          {formErr && <InlineMessage tone="danger">{formErr}</InlineMessage>}
          <div className="modal-actions">
            <Button variant="outline" onClick={() => setShowTxForm(false)}>
              Cancel
            </Button>
            <Button onClick={submitTx}>Add Transaction</Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
