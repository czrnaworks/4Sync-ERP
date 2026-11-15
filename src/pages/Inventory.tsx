import { useState } from "react"
import { useApp, BudgetRequest, StockItem } from "../context/AppContext"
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
import ConfirmDialog from "../components/ui/ConfirmDialog"
import RedirectBar from "../components/ui/RedirectBar"
import { useToast } from "../components/ui/Toast"
import {
  createInventoryItem,
  createStockMovement,
  deleteInventoryItem,
  updateInventoryItem,
} from "../lib/inventoryApi"
import { createBudgetRequest } from "../lib/marketingApi"
import { saveBudgetPurchase } from "../lib/inventoryApi"
import BudgetAllocationCard from "../components/budget/BudgetAllocationCard"
import RequestPipelineCard from "../components/budget/RequestPipelineCard"
import RequestTimeline from "../components/budget/RequestTimeline"
import {
  getRequestStage,
  REQUEST_STAGE_LABEL,
  type RequestStage,
} from "../lib/budget"

const CATEGORIES = [
  "Cables",
  "Power",
  "AV",
  "Networking",
  "Peripherals",
  "Packaging",
  "Tools",
  "Other",
]

const STAGE_BADGE: Record<RequestStage, React.ReactNode> = {
  pending: <Badge variant="warning">{REQUEST_STAGE_LABEL.pending}</Badge>,
  approved: <Badge variant="info">{REQUEST_STAGE_LABEL.approved}</Badge>,
  purchased: <Badge variant="success">{REQUEST_STAGE_LABEL.purchased}</Badge>,
  rejected: <Badge variant="danger">{REQUEST_STAGE_LABEL.rejected}</Badge>,
}

function formatMoney(n: number) {
  return (
    "₱" +
    n.toLocaleString("en-PH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  )
}

const EMPTY_ITEM = {
  name: "",
  sku: "",
  category: "Cables",
  quantity: "",
  unit: "pcs",
  threshold: "",
  costPerUnit: "",
}

export default function Inventory() {
  const {
    stockItems,
    stockLogs,
    stockLoading,
    stockError,
    transactions,
    budgetRequests,
    financeLoading,
    financeError,
    addStockItem,
    updateStockItem,
    deleteStockItem,
    addStockLog,
    addBudgetRequest,
    setBudgetRequestPurchased,
    reversible,
    rememberAction,
    revertAction,
    redirect,
  } = useApp()
  const toast = useToast()

  const [itemModal, setItemModal] = useState<{
    open: boolean
    editing?: StockItem
  }>({ open: false })
  const [logModal, setLogModal] = useState(false)
  const [budgetModal, setBudgetModal] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<StockItem | null>(null)

  const [form, setForm] = useState(EMPTY_ITEM)
  const [formErr, setFormErr] = useState("")

  const [logForm, setLogForm] = useState({
    itemId: stockItems[0]?.id || "",
    direction: "in",
    qty: "",
    note: "",
  })
  const [budgetForm, setBudgetForm] = useState({ amount: "", description: "" })
  const [logErr, setLogErr] = useState("")
  const [budgetErr, setBudgetErr] = useState("")

  const lowStock = stockItems.filter((s) => s.quantity < s.threshold)
  const totalValue = stockItems.reduce(
    (s, i) => s + i.quantity * i.costPerUnit,
    0,
  )
  const recentLog = stockLogs[0]
  const categoryCount = new Set(stockItems.map((i) => i.category)).size
  const myRequests = budgetRequests.filter(
    (request) => request.fromDept === "Inventory",
  )

  async function markPurchased(request: BudgetRequest) {
    const purchasedDate = new Date().toISOString().split("T")[0]
    try {
      await saveBudgetPurchase(request.id, purchasedDate)
      setBudgetRequestPurchased(request.id, purchasedDate)
      rememberAction(request.id, {
        kind: "purchase",
        label: request.purpose,
        snapshot: request,
      })
      toast({
        message: `Marked purchased: ${request.purpose}`,
        detail: `${formatMoney(request.amount)} of approved funds spent`,
      })
    } catch (error) {
      toast({
        message: error instanceof Error ? error.message : "Unable to save purchase status",
        tone: "danger",
      })
    }
  }

  async function undoPurchase(request: BudgetRequest) {
    try {
      await saveBudgetPurchase(request.id, null)
      revertAction(request.id)
      toast({
        message: "Purchase undone",
        detail: `${request.purpose} is back to approved`,
        tone: "info",
        duration: 3000,
      })
    } catch (error) {
      toast({
        message: error instanceof Error ? error.message : "Unable to undo purchase",
        tone: "danger",
      })
    }
  }

  function openAdd() {
    setForm(EMPTY_ITEM)
    setFormErr("")
    setItemModal({ open: true })
  }

  function openEdit(item: StockItem) {
    setForm({
      name: item.name,
      sku: item.sku,
      category: item.category,
      quantity: String(item.quantity),
      unit: item.unit,
      threshold: String(item.threshold),
      costPerUnit: String(item.costPerUnit),
    })
    setFormErr("")
    setItemModal({ open: true, editing: item })
  }

  async function saveItem() {
    if (!form.name.trim()) {
      setFormErr("Name is required")
      return
    }
    if (!form.sku.trim()) {
      setFormErr("SKU is required")
      return
    }
    if (!form.unit.trim()) {
      setFormErr("Unit is required")
      return
    }
    if (
      stockItems.some(
        (item) =>
          item.sku.toLowerCase() === form.sku.trim().toLowerCase() &&
          item.id !== itemModal.editing?.id,
      )
    ) {
      setFormErr("SKU must be unique")
      return
    }
    const qty = Number(form.quantity)
    const thr = Number(form.threshold)
    const cost = Number(form.costPerUnit)
    if (!Number.isInteger(qty) || qty < 0) {
      setFormErr("Quantity must be a non-negative whole number")
      return
    }
    if (!Number.isInteger(thr) || thr < 0) {
      setFormErr("Threshold must be a non-negative whole number")
      return
    }
    if (isNaN(cost) || cost < 0) {
      setFormErr("Invalid cost")
      return
    }

    const data = {
      name: form.name.trim(),
      sku: form.sku.trim(),
      category: form.category,
      quantity: qty,
      unit: form.unit,
      threshold: thr,
      costPerUnit: cost,
    }
    try {
      if (itemModal.editing) {
        const saved = await updateInventoryItem(itemModal.editing.id, data)
        updateStockItem(saved.id, saved)
        toast({ message: `Saved changes to ${saved.name}` })
      } else {
        const created = await createInventoryItem(data)
        addStockItem(created)
        toast({
          message: "Stock item added",
          detail: `${created.name} · ${created.sku}`,
        })
      }
      setItemModal({ open: false })
    } catch (error) {
      setFormErr(
        error instanceof Error ? error.message : "Unable to save stock item",
      )
    }
  }

  async function confirmDelete() {
    if (!deleteConfirm) return
    const item = deleteConfirm
    try {
      await deleteInventoryItem(item.id)
      deleteStockItem(item.id)
      setDeleteConfirm(null)
      toast({
        message: `Deleted: ${item.name}`,
        detail: `${item.sku} · ${item.quantity} ${item.unit}`,
        tone: "danger",
      })
    } catch (error) {
      toast({
        message:
          error instanceof Error ? error.message : "Unable to delete stock item",
        tone: "danger",
      })
    }
  }

  async function saveLog() {
    const qty = Number(logForm.qty)
    if (!logForm.itemId) {
      setLogErr("Select an item.")
      return
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      setLogErr("Enter a positive whole-number quantity.")
      return
    }
    const item = stockItems.find((s) => s.id === logForm.itemId)
    if (!item) {
      setLogErr("The selected item is no longer available.")
      return
    }
    if (logForm.direction === "out" && qty > item.quantity) {
      setLogErr(`Only ${item.quantity} ${item.unit} are available.`)
      return
    }
    try {
      const result = await createStockMovement({
        itemId: logForm.itemId,
        direction: logForm.direction as "in" | "out",
        qty,
        note: logForm.note,
      })
      addStockLog(result.log, result.quantity)
      setLogModal(false)
      setLogErr("")
      toast({
        message: "Stock movement recorded",
        detail: `${logForm.direction === "in" ? "+" : "-"}${qty} ${item.unit} · ${item.name}`,
      })
      setLogForm({
        itemId: stockItems[0]?.id || "",
        direction: "in",
        qty: "",
        note: "",
      })
    } catch (error) {
      setLogErr(
        error instanceof Error ? error.message : "Unable to record stock movement",
      )
    }
  }

  async function submitBudget() {
    const amt = Number(budgetForm.amount)
    if (isNaN(amt) || amt <= 0) {
      setBudgetErr("Enter an amount greater than zero.")
      return
    }
    try {
      const request = await createBudgetRequest({
        fromDept: "Inventory",
        amount: amt,
        purpose: "Stock Replenishment",
        description: budgetForm.description || "Stock replenishment request",
        status: "pending",
        date: new Date().toISOString().split("T")[0],
      })
      addBudgetRequest(request)
      setBudgetModal(false)
      setBudgetErr("")
      toast({
        message: "Budget request submitted to Finance",
        detail: `${formatMoney(amt)} · Stock Replenishment`,
      })
      setBudgetForm({ amount: "", description: "" })
    } catch (error) {
      setBudgetErr(
        error instanceof Error ? error.message : "Unable to submit budget request",
      )
    }
  }

  return (
    <div className="page-stack">
      <RedirectBar />
      {stockError && <InlineMessage tone="danger">{stockError}</InlineMessage>}
      {financeError && <InlineMessage tone="danger">{financeError}</InlineMessage>}
      {/* Budget request banner — always visible; amber tint when low stock */}
      <div
        className={`flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 p-4 rounded-[10px] rise rise-1 ${
          lowStock.length > 0
            ? "bg-(--warning-bg) border border-[color-mix(in_srgb,var(--warning)_32%,transparent)]"
            : "bg-(--sidebar-hover) border border-(--border)"
        }`}
      >
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div
            className={`mt-0.5 shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
              lowStock.length > 0
                ? "bg-(--warning-bg)"
                : "bg-(--sidebar-hover)"
            }`}
          >
            {lowStock.length > 0 ? (
              <svg
                className="w-4 h-4 text-(--warning)"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
                />
              </svg>
            ) : (
              <svg
                className="w-4 h-4 text-(--text-secondary)"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75"
                />
              </svg>
            )}
          </div>
          <div className="min-w-0">
            <p
              className={`text-sm font-semibold ${
                lowStock.length > 0
                  ? "text-(--warning)"
                  : "text-(--text)"
              }`}
            >
              {lowStock.length > 0 ? "Low Stock Alert" : "Budget Request"}
            </p>
            <p
              className={`text-xs mt-0.5 wrap-break-word ${
                lowStock.length > 0
                  ? "text-(--warning)"
                  : "text-(--text-secondary)"
              }`}
            >
              {lowStock.length > 0
                ? `${lowStock
                    .slice(0, 2)
                    .map((i) => i.name)
                    .join(", ")}${
                    lowStock.length > 2
                      ? ` and ${lowStock.length - 2} more`
                      : ""
                  } ${lowStock.length === 1 ? "is" : "are"} below threshold.`
                : "Submit a budget request to the Finance department for stock replenishment."}
            </p>
          </div>
        </div>
        {/* Amber tint inside the alert. Mobile: aligned under the title
            (32px icon + 12px gap). */}
        <Button
          size="sm"
          variant={lowStock.length > 0 ? "warning" : "outline"}
          className="ml-11 shrink-0 self-start sm:ml-0 sm:self-auto"
          onClick={() => setBudgetModal(true)}
        >
          {lowStock.length > 0 ? "Request Budget" : "Submit Request"}
        </Button>
      </div>

      {/* KPI Row */}
      <div className="kpi-grid">
        <StatCard
          tone="emerald"
          label="Total SKUs"
          value={String(stockItems.length)}
          sub={`Across ${categoryCount} ${categoryCount === 1 ? "category" : "categories"}`}
          className="rise rise-1"
        />
        <StatCard
          tone="positive"
          label="Total Stock Value"
          value={"₱" + (totalValue / 1000).toFixed(1) + "k"}
          sub="Active warehouse stock"
          className="rise rise-2"
        />
        <StatCard
          tone="warning"
          label="Low Stock Items"
          value={String(lowStock.length)}
          sub={lowStock.length > 0 ? undefined : "All items stocked"}
          trend={
            lowStock.length > 0
              ? { value: "Action needed", direction: "down" }
              : undefined
          }
          className="rise rise-3"
        />
        <StatCard
          tone="info"
          label="Recent Movement"
          value={
            recentLog
              ? recentLog.direction === "in"
                ? "+" + recentLog.qty
                : "-" + recentLog.qty
              : "—"
          }
          sub={recentLog?.itemName ?? "No movements yet"}
          className="rise rise-4"
        />
      </div>

      {financeLoading ? (
        <p role="status" className="text-sm text-(--text-secondary)">
          Loading budget allocation...
        </p>
      ) : financeError ? null : (
        <div className="insight-grid">
          <BudgetAllocationCard department="Inventory" tone="info" className="rise rise-1" />
          <RequestPipelineCard department="Inventory" tone="warning" className="rise rise-2" />
        </div>
      )}

      {/* Stock Items Table */}
      <GlassCard padding={false} className="section-rise section-1">
        <div className="card-section-header flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-(--text) leading-5.5">
              Stock Items
            </h2>
            <p className="text-[12px] text-(--text-secondary) mt-0.5">
              {stockItems.length} items · {lowStock.length} below threshold
            </p>
          </div>
          <div className="header-actions">
            <Button
              size="sm"
              variant="outline"
              disabled={stockItems.length === 0}
              onClick={() => {
                setLogErr("")
                setLogForm((form) => ({
                  ...form,
                  itemId: form.itemId || stockItems[0]?.id || "",
                }))
                setLogModal(true)
              }}
            >
              Log Movement
            </Button>
            <Button size="sm" onClick={openAdd}>
              Add Item
            </Button>
          </div>
        </div>
        <RedirectBar section="inventory-stock" />
        <ScrollArea className="table-scroll" items=":scope > table > tbody > tr">
          <table className="w-full text-xs" data-section="inventory-stock">
            <caption className="sr-only">Complete inventory stock list</caption>
            <thead>
              <tr>
                <th className="text-left">Item</th>
                <th className="text-right">Quantity</th>
                <th className="text-right">Cost / Unit</th>
                <th className="text-right">Value</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {stockLoading && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-(--text-secondary)">
                    Loading inventory...
                  </td>
                </tr>
              )}
              {!stockLoading && stockItems.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="py-10 text-center text-(--text-secondary)"
                  >
                    No stock items yet. Add an item to begin tracking inventory.
                  </td>
                </tr>
              )}
              {stockItems.map((item) => {
                const low = item.quantity < item.threshold
                return (
                  <tr
                    key={item.id}
                    data-record-id={item.id}
                    data-focused={redirect?.recordId === item.id || undefined}
                    className="tr-hover"
                  >
                    <td data-m="main" className="min-w-[16rem]">
                      <span className="cell-title-row">
                        <span className="cell-title clamp-title">{item.name}</span>
                        {low && <Badge variant="warning">Low</Badge>}
                      </span>
                      <span className="cell-sub">
                        <span className="id-text">{item.sku}</span>
                        {" · "}
                        {item.category}
                        <span className="m-only">
                          {" · "}
                          {formatMoney(item.quantity * item.costPerUnit)}
                        </span>
                      </span>
                    </td>
                    <td
                      data-m="value"
                      className={`text-right font-semibold ${
                        low ? "text-(--warning)" : "text-(--text)"
                      }`}
                    >
                      {item.quantity}{" "}
                      <span className="text-[12px] font-normal text-(--text-muted)">
                        {item.unit}
                      </span>
                      <span className="cell-sub d-only text-right">
                        min {item.threshold}
                      </span>
                    </td>
                    <td className="text-right text-(--text-secondary)">
                      {formatMoney(item.costPerUnit)}
                    </td>
                    <td className="text-right font-semibold">
                      {formatMoney(item.quantity * item.costPerUnit)}
                    </td>
                    <td data-m="action" className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="table-action"
                          aria-label={`Edit ${item.name}`}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirm(item)}
                          className="table-action table-action-danger"
                          aria-label={`Delete ${item.name}`}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </ScrollArea>
      </GlassCard>

      <GlassCard padding={false} className="section-rise section-2">
        <div className="card-section-header flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-(--text) leading-5.5">
              Budget Requests
            </h2>
            <p className="text-[12px] text-(--text-secondary) mt-0.5">
              {myRequests.length} requests · Pending Finance → Approved → Purchased
            </p>
          </div>
          {!financeLoading && financeError === null && (
            <span className="text-xs text-(--text-muted)">
              Remaining budget is shown above
            </span>
          )}
        </div>
        <RedirectBar section="inventory-budgets" />
        <ScrollArea className="table-scroll" items=":scope > table > tbody > tr">
          <table className="w-full text-xs" data-section="inventory-budgets">
            <caption className="sr-only">Inventory budget request history</caption>
            <thead>
              <tr>
                <th className="text-left">Request</th>
                <th className="text-right">Amount</th>
                <th className="text-left">Status</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {financeLoading && (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-(--text-secondary)">
                    Loading budget requests...
                  </td>
                </tr>
              )}
              {!financeLoading && myRequests.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-(--text-secondary)">
                    No budget requests yet. Submit one to Finance to get started.
                  </td>
                </tr>
              )}
              {myRequests.map((request) => {
                const stage = getRequestStage(request)
                const decidedDate = transactions.find(
                  (transaction) => transaction.id === request.linkedTransactionId,
                )?.date
                return (
                  <tr key={request.id} data-record-id={request.id} className="tr-hover">
                    <td data-m="main" className="min-w-[14rem]">
                      <span className="cell-title clamp-title">{request.purpose}</span>
                      <span className="cell-sub">
                        <span className="id-text">{request.id.toUpperCase()}</span>
                        {" · "}{request.description}
                        <span className="m-only">{" · "}<DateText value={request.date} /></span>
                      </span>
                    </td>
                    <td data-m="value" className="text-right font-semibold">
                      {formatMoney(request.amount)}
                    </td>
                    <td data-m="status">
                      <RequestTimeline request={request} decidedDate={decidedDate} className="d-only" />
                      <span className="m-only">{STAGE_BADGE[stage]}</span>
                    </td>
                    <td data-m="action" className="text-right">
                      {stage === "approved" && (
                        <button
                          type="button"
                          className="table-action"
                          onClick={() => void markPurchased(request)}
                          aria-label={`Mark ${request.purpose} as purchased`}
                        >
                          Mark purchased
                        </button>
                      )}
                      {stage === "purchased" && reversible[request.id] === "purchase" && (
                        <button
                          type="button"
                          className="row-revert"
                          title="Undo purchase"
                          aria-label={`Undo purchase of ${request.purpose}`}
                          onClick={() => void undoPurchase(request)}
                        >
                          <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {(stage === "pending" || stage === "rejected" ||
                        (stage === "purchased" && reversible[request.id] !== "purchase")) && (
                        <span className="d-only text-[11px] text-(--text-muted)">
                          {stage === "pending" ? "With Finance" : "—"}
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </ScrollArea>
      </GlassCard>

      {/* Stock Movement Log */}
      <GlassCard padding={false} className="section-rise section-2">
        <div className="card-section-header">
          <div>
            <h2 className="text-[16px] font-semibold text-(--text) leading-5.5">
              Movement Log
            </h2>
            <p className="text-[12px] text-(--text-secondary) mt-0.5">
              {stockLogs.length} recorded stock movements
            </p>
          </div>
        </div>
        <ScrollArea className="table-scroll" items=":scope > table > tbody > tr">
          <table className="w-full text-xs">
            <caption className="sr-only">Stock movement log</caption>
            <thead>
              <tr>
                <th className="text-left">Item</th>
                <th className="text-left">Direction</th>
                <th className="text-right">Quantity</th>
                <th className="text-right">Date</th>
              </tr>
            </thead>
            <tbody>
              {stockLoading && (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-(--text-secondary)">
                    Loading movement history...
                  </td>
                </tr>
              )}
              {!stockLoading && stockLogs.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="py-10 text-center text-(--text-secondary)"
                  >
                    No stock movements have been recorded.
                  </td>
                </tr>
              )}
              {stockLogs.map((log) => (
                <tr key={log.id} className="tr-hover">
                  <td data-m="main" className="min-w-[16rem]">
                    <span className="cell-title clamp-title">{log.itemName}</span>
                    <span className="cell-sub">
                      <span className="m-only">
                        <DateText value={log.date} />
                        {" · "}
                      </span>
                      {log.note}
                    </span>
                  </td>
                  <td data-m="status">
                    {log.direction === "in" ? (
                      <Badge variant="success">In</Badge>
                    ) : (
                      <Badge variant="danger">Out</Badge>
                    )}
                  </td>
                  <td
                    data-m="value"
                    className={`text-right font-semibold ${
                      log.direction === "in"
                        ? "text-(--success)"
                        : "text-(--danger)"
                    }`}
                  >
                    {log.direction === "in" ? "+" : "-"}
                    {log.qty}{" "}
                    <span className="text-[12px] font-normal text-(--text-muted)">
                      {stockItems.find((item) => item.id === log.itemId)
                        ?.unit ?? "pcs"}
                    </span>
                  </td>
                  <td className="text-right text-(--text-secondary)">
                    <DateText value={log.date} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollArea>
      </GlassCard>

      {/* Add/Edit Item Modal */}
      <Modal
        open={itemModal.open}
        onClose={() => setItemModal({ open: false })}
        title={itemModal.editing ? "Edit Stock Item" : "Add Stock Item"}
      >
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Product name"
            />
            <Input
              label="SKU"
              value={form.sku}
              onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
              placeholder="SKU-001"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Category"
              value={form.category}
              onChange={(e) =>
                setForm((f) => ({ ...f, category: e.target.value }))
              }
              options={CATEGORIES.map((c) => ({ value: c, label: c }))}
            />
            <Input
              label="Unit"
              value={form.unit}
              onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
              placeholder="pcs, kg, rolls…"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Quantity"
              type="number"
              min="0"
              value={form.quantity}
              onChange={(e) =>
                setForm((f) => ({ ...f, quantity: e.target.value }))
              }
            />
            <Input
              label="Threshold"
              type="number"
              min="0"
              value={form.threshold}
              onChange={(e) =>
                setForm((f) => ({ ...f, threshold: e.target.value }))
              }
            />
            <Input
              label="Cost/Unit (PHP)"
              type="number"
              min="0"
              step="0.01"
              value={form.costPerUnit}
              onChange={(e) =>
                setForm((f) => ({ ...f, costPerUnit: e.target.value }))
              }
            />
          </div>
          {formErr && <InlineMessage tone="danger">{formErr}</InlineMessage>}
          <div className="modal-actions">
            <Button
              variant="outline"
              onClick={() => setItemModal({ open: false })}
            >
              Cancel
            </Button>
            <Button onClick={saveItem}>
              {itemModal.editing ? "Save Changes" : "Add Item"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Log Movement Modal */}
      <Modal
        open={logModal}
        onClose={() => setLogModal(false)}
        title="Log Stock Movement"
      >
        <div className="flex flex-col gap-4">
          <Select
            label="Item"
            value={logForm.itemId}
            onChange={(e) =>
              setLogForm((f) => ({ ...f, itemId: e.target.value }))
            }
            options={stockItems.map((s) => ({
              value: s.id,
              label: `${s.name} (${s.quantity} ${s.unit})`,
            }))}
          />
          <Select
            label="Direction"
            value={logForm.direction}
            onChange={(e) =>
              setLogForm((f) => ({ ...f, direction: e.target.value }))
            }
            options={[
              { value: "in", label: "Stock In (Receive)" },
              { value: "out", label: "Stock Out (Issue)" },
            ]}
          />
          <Input
            label="Quantity"
            type="number"
            min="1"
            step="1"
            error={logErr}
            value={logForm.qty}
            onChange={(e) => {
              setLogErr("")
              setLogForm((f) => ({ ...f, qty: e.target.value }))
            }}
          />
          <Input
            label="Note"
            value={logForm.note}
            onChange={(e) =>
              setLogForm((f) => ({ ...f, note: e.target.value }))
            }
            placeholder="Optional note"
          />
          <div className="modal-actions">
            <Button variant="outline" onClick={() => setLogModal(false)}>
              Cancel
            </Button>
            <Button onClick={saveLog}>Log Movement</Button>
          </div>
        </div>
      </Modal>

      {/* Budget Request Modal */}
      <Modal
        open={budgetModal}
        onClose={() => setBudgetModal(false)}
        title="Submit Budget Request"
      >
        <div className="flex flex-col gap-4">
          <InlineMessage>
            This request will be sent to the <strong>Finance</strong> department
            for approval.
          </InlineMessage>
          <Input
            label="Request Amount (PHP)"
            type="number"
            min="0"
            step="100"
            error={budgetErr}
            value={budgetForm.amount}
            onChange={(e) => {
              setBudgetErr("")
              setBudgetForm((f) => ({ ...f, amount: e.target.value }))
            }}
            placeholder="0"
          />
          <Textarea
            label="Description"
            value={budgetForm.description}
            onChange={(e) =>
              setBudgetForm((f) => ({ ...f, description: e.target.value }))
            }
            rows={3}
            placeholder="Describe what you need the budget for…"
          />
          <div className="modal-actions">
            <Button variant="outline" onClick={() => setBudgetModal(false)}>
              Cancel
            </Button>
            <Button onClick={submitBudget}>Submit Request</Button>
          </div>
        </div>
      </Modal>

      {/* Delete confirmation */}
      <ConfirmDialog
        open={!!deleteConfirm}
        title="Delete Stock Item"
        description="Items with movement history cannot be deleted, to preserve the audit log."
        details={
          deleteConfirm
            ? [
                { label: "Item", value: deleteConfirm.name },
                { label: "SKU", value: <span className="id-text">{deleteConfirm.sku}</span> },
                {
                  label: "In stock",
                  value: `${deleteConfirm.quantity} ${deleteConfirm.unit} · ${formatMoney(
                    deleteConfirm.quantity * deleteConfirm.costPerUnit,
                  )}`,
                },
              ]
            : []
        }
        confirmLabel="Delete"
        tone="danger"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteConfirm(null)}
      />
    </div>
  )
}
