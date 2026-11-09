import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  ReactNode,
} from "react"

export type Role = "admin" | "finance_staff" | "inventory_staff" | "marketing_staff" | "accounting_staff"
export type Department = "Finance" | "Inventory" | "Marketing" | "Accounting"
export type Theme = "light" | "dark"
export type NotificationPreferences = {
  budget: boolean
  stock: boolean
  lead: boolean
  system: boolean
}

export interface User {
  id: string
  name: string
  /* Unique login name: lowercase letters, numbers, dots, dashes, underscores. */
  username: string
  email: string
  role: Role
  department: Department | null
  avatarColor: string
  initials: string
  /* Optional profile photo stored as a compressed data URL. */
  avatarUrl?: string
}

export interface Transaction {
  id: string
  type: "income" | "expense"
  amount: number
  description: string
  category: string
  date: string
  department: Department
  status: "completed" | "pending"
  linkedBudgetRequestId?: string
}

export interface BudgetRequest {
  id: string
  fromDept: Department
  amount: number
  purpose: string
  description: string
  status: "pending" | "approved" | "rejected"
  date: string
  linkedTransactionId?: string
}

export interface StockItem {
  id: string
  name: string
  sku: string
  category: string
  quantity: number
  unit: string
  threshold: number
  costPerUnit: number
}

export interface StockLog {
  id: string
  itemId: string
  itemName: string
  direction: "in" | "out"
  qty: number
  date: string
  note: string
}

export interface Campaign {
  id: string
  name: string
  status: "draft" | "active" | "paused" | "completed"
  budget: number
  spent: number
  startDate: string
  endDate: string
  channel: string
}

export interface Lead {
  id: string
  name: string
  company: string
  email: string
  campaignId: string
  status: "new" | "contacted" | "converted"
  dealValue?: number
  convertedDate?: string
  date: string
}

export interface Notification {
  id: string
  /* Department that receives it. Admins see every department's. */
  department: Department
  type: "budget" | "stock" | "lead" | "system"
  message: string
  read: boolean
  date: string
}

/* Session-only undo records, keyed by the affected record's id. Each holds
   the record as it was before the action plus anything the action created
   (e.g. the transaction posted when a budget is approved or a lead converted). */
export type ReversibleAction =
  | { kind: "budget"; label: string; snapshot: BudgetRequest; txId?: string }
  | { kind: "lead"; label: string; snapshot: Lead; txId?: string }
  | { kind: "stock"; label: string; snapshot: StockItem; index: number }
  | { kind: "campaign"; label: string; snapshot: Campaign }

/* Where a cross-page jump (attention feed, activity, notification) started,
   so the target table can offer a one-tap way back. */
export interface RecordRedirect {
  from: string
  page: string
  section?: string
  recordId?: string
}

interface AppState {
  currentUser: User | null
  transactions: Transaction[]
  budgetRequests: BudgetRequest[]
  stockItems: StockItem[]
  stockLogs: StockLog[]
  campaigns: Campaign[]
  leads: Lead[]
  notifications: Notification[]
  activePage: string
  sidebarOpen: boolean
  theme: Theme
  themePreference: Theme | null
  notificationPreferences: NotificationPreferences
}

interface AppActions {
  setCurrentUser: (user: User | null) => void
  setActivePage: (page: string) => void
  setSidebarOpen: (open: boolean) => void
  addTransaction: (t: Omit<Transaction, "id">) => string
  addBudgetRequest: (r: Omit<BudgetRequest, "id">) => void
  updateBudgetRequest: (
    id: string,
    status: "approved" | "rejected",
    txId?: string,
  ) => void
  addStockItem: (item: Omit<StockItem, "id">) => void
  updateStockItem: (id: string, updates: Partial<StockItem>) => void
  deleteStockItem: (id: string) => void
  addStockLog: (log: Omit<StockLog, "id">) => void
  addCampaign: (c: Omit<Campaign, "id">) => void
  updateCampaign: (id: string, updates: Partial<Campaign>) => void
  addLead: (l: Omit<Lead, "id">) => void
  updateLead: (id: string, updates: Partial<Lead>) => void
  deleteTransaction: (id: string) => void
  /** Kind of the reversible session action recorded for each record id. */
  reversible: Record<string, ReversibleAction["kind"]>
  rememberAction: (id: string, action: ReversibleAction) => void
  /** Restores the record's previous state; returns false when nothing to revert. */
  revertAction: (id: string) => boolean
  redirect: RecordRedirect | null
  setRedirect: (redirect: RecordRedirect | null) => void
  markNotificationRead: (id: string) => void
  markAllNotificationsRead: () => void
  toggleTheme: () => void
  useSystemTheme: () => void
  setNotificationPreferences: (preferences: NotificationPreferences) => void
}

const AppContext = createContext<AppState & AppActions | null>(null)

const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  budget: true,
  stock: true,
  lead: true,
  system: false,
}

function getSystemTheme(): Theme {
  return typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light"
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [budgetRequests, setBudgetRequests] = useState<BudgetRequest[]>([])
  const [stockItems, setStockItems] = useState<StockItem[]>([])
  const [stockLogs, setStockLogs] = useState<StockLog[]>([])
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [leads, setLeads] = useState<Lead[]>([])
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [notificationPreferences, setNotificationPreferences] =
    useState<NotificationPreferences>(DEFAULT_NOTIFICATION_PREFERENCES)
  const [activePage, setActivePage] = useState("Finance")
  const [sidebarOpen, setSidebarOpen] = useState(
    typeof window === "undefined" || window.innerWidth > 768,
  )
  const [themePreference, setThemePreference] = useState<Theme | null>(null)
  const [systemTheme, setSystemTheme] = useState<Theme>(getSystemTheme)
  const theme = themePreference ?? systemTheme

  /* Staff only see their own department's notifications; admins see all. */
  const visibleNotifications = useMemo(
    () => {
      if (!currentUser) return []
      return currentUser.role === "admin"
        ? notifications
        : notifications.filter((n) => n.department === currentUser.department)
    },
    [notifications, currentUser],
  )

  useEffect(() => {
    if (!currentUser) return

    const allowedPages: Record<Role, string[]> = {
      admin: [
        "Overview",
        "Finance",
        "Inventory",
        "Marketing",
        "Accounting",
        "Settings",
      ],
      finance_staff: ["Finance", "Settings"],
      inventory_staff: ["Inventory", "Settings"],
      marketing_staff: ["Marketing", "Settings"],
      accounting_staff: ["Accounting", "Settings"],
    }
    if (!allowedPages[currentUser.role].includes(activePage)) {
      setActivePage(currentUser.department ?? "Finance")
    }
  }, [activePage, currentUser])

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)")
    const handleChange = () => setSystemTheme(media.matches ? "dark" : "light")
    handleChange()
    media.addEventListener("change", handleChange)
    return () => media.removeEventListener("change", handleChange)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
  }, [theme])

  const uid = () => Math.random().toString(36).slice(2, 9)

  const addTransaction = (t: Omit<Transaction, "id">) => {
    const id = "t" + uid()
    setTransactions((prev) => [{ ...t, id }, ...prev])
    return id
  }

  const addBudgetRequest = (r: Omit<BudgetRequest, "id">) => {
    const id = "br" + uid()
    setBudgetRequests((prev) => [{ ...r, id }, ...prev])
    const notif: Notification = {
      id: "n" + uid(),
      department: "Finance",
      type: "budget",
      message: `${r.fromDept} submitted a budget request for $${r.amount.toLocaleString()} — ${r.purpose}`,
      read: false,
      date: new Date().toISOString(),
    }
    if (notificationPreferences.budget) {
      setNotifications((prev) => [notif, ...prev])
    }
  }

  const updateBudgetRequest = (
    id: string,
    status: "approved" | "rejected",
    txId?: string,
  ) => {
    setBudgetRequests((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, status, linkedTransactionId: txId } : r,
      ),
    )
  }

  const addStockItem = (item: Omit<StockItem, "id">) => {
    setStockItems((prev) => [...prev, { ...item, id: "s" + uid() }])
  }

  const updateStockItem = (id: string, updates: Partial<StockItem>) => {
    setStockItems((previous) =>
      previous.map((item) => {
        if (item.id !== id) return item
        const next = { ...item, ...updates }
        if (item.quantity >= item.threshold && next.quantity < next.threshold) {
          const notification: Notification = {
            id: "n" + uid(),
            department: "Inventory",
            type: "stock",
            message: `Low stock alert: ${item.name} — ${next.quantity} units remaining (threshold: ${next.threshold})`,
            read: false,
            date: new Date().toISOString(),
          }
          if (notificationPreferences.stock) {
            setNotifications((current) => [notification, ...current])
          }
        }
        return next
      }),
    )
  }

  const deleteStockItem = (id: string) => {
    setStockItems((prev) => prev.filter((s) => s.id !== id))
  }

  const deleteTransaction = (id: string) => {
    setTransactions((prev) => prev.filter((t) => t.id !== id))
  }

  /* ── Session undo registry ─────────────────────────────────────
     The ref mirrors state synchronously so an Undo created in the same
     event handler (before re-render) can already find its record. */
  const reversibleRef = useRef<Record<string, ReversibleAction>>({})
  const [reversible, setReversible] = useState<
    Record<string, ReversibleAction["kind"]>
  >({})

  const syncReversible = () =>
    setReversible(
      Object.fromEntries(
        Object.entries(reversibleRef.current).map(([id, a]) => [id, a.kind]),
      ),
    )

  const rememberAction = (id: string, action: ReversibleAction) => {
    reversibleRef.current = { ...reversibleRef.current, [id]: action }
    syncReversible()
  }

  function replaceOrInsert<T extends { id: string }>(
    list: T[],
    record: T,
    index = 0,
  ) {
    if (list.some((item) => item.id === record.id)) {
      return list.map((item) => (item.id === record.id ? record : item))
    }
    const next = [...list]
    next.splice(Math.min(Math.max(index, 0), next.length), 0, record)
    return next
  }

  const revertAction = (id: string) => {
    const action = reversibleRef.current[id]
    if (!action) return false
    switch (action.kind) {
      case "budget":
        setBudgetRequests((prev) => replaceOrInsert(prev, action.snapshot))
        if (action.txId) deleteTransaction(action.txId)
        break
      case "lead":
        setLeads((prev) => replaceOrInsert(prev, action.snapshot))
        if (action.txId) deleteTransaction(action.txId)
        break
      case "stock":
        setStockItems((prev) =>
          replaceOrInsert(prev, action.snapshot, action.index),
        )
        break
      case "campaign":
        setCampaigns((prev) => replaceOrInsert(prev, action.snapshot))
        break
    }
    const { [id]: _reverted, ...rest } = reversibleRef.current
    reversibleRef.current = rest
    syncReversible()
    return true
  }

  /* ── Cross-page redirect origin ─────────────────────────────── */
  const [redirect, setRedirect] = useState<RecordRedirect | null>(null)
  useEffect(() => {
    // Leaving the target page by any other route ends the redirect.
    if (redirect && activePage !== redirect.page) setRedirect(null)
  }, [activePage, redirect])

  const addStockLog = (log: Omit<StockLog, "id">) => {
    const item = stockItems.find((candidate) => candidate.id === log.itemId)
    if (!item) return
    const nextQuantity =
      item.quantity + (log.direction === "in" ? log.qty : -log.qty)
    if (nextQuantity < 0) return
    setStockLogs((previous) => [{ ...log, id: "sl" + uid() }, ...previous])
    updateStockItem(log.itemId, { quantity: nextQuantity })
  }

  const addCampaign = (c: Omit<Campaign, "id">) => {
    setCampaigns((prev) => [...prev, { ...c, id: "c" + uid() }])
  }

  const updateCampaign = (id: string, updates: Partial<Campaign>) => {
    setCampaigns((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...updates } : c)),
    )
  }

  const addLead = (l: Omit<Lead, "id">) => {
    const id = "l" + uid()
    setLeads((prev) => [{ ...l, id }, ...prev])
    const notif: Notification = {
      id: "n" + uid(),
      department: "Marketing",
      type: "lead",
      message: `New lead: ${l.name} from ${l.company}`,
      read: false,
      date: new Date().toISOString(),
    }
    if (notificationPreferences.lead) {
      setNotifications((prev) => [notif, ...prev])
    }
  }

  const updateLead = (id: string, updates: Partial<Lead>) => {
    setLeads((prev) =>
      prev.map((l) => (l.id === id ? { ...l, ...updates } : l)),
    )
  }

  const markNotificationRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    )
  }

  const markAllNotificationsRead = () => {
    const visibleIds = new Set(visibleNotifications.map((n) => n.id))
    setNotifications((prev) =>
      prev.map((n) => (visibleIds.has(n.id) ? { ...n, read: true } : n)),
    )
  }

  const toggleTheme = () => {
    setThemePreference(theme === "dark" ? "light" : "dark")
  }

  const useSystemTheme = () => setThemePreference(null)

  return (
    <AppContext.Provider
      value={{
        currentUser,
        transactions,
        budgetRequests,
        stockItems,
        stockLogs,
        campaigns,
        leads,
        notifications: visibleNotifications,
        activePage,
        sidebarOpen,
        theme,
        themePreference,
        notificationPreferences,
        setCurrentUser,
        setActivePage,
        setSidebarOpen,
        addTransaction,
        addBudgetRequest,
        updateBudgetRequest,
        addStockItem,
        updateStockItem,
        deleteStockItem,
        addStockLog,
        addCampaign,
        updateCampaign,
        addLead,
        updateLead,
        deleteTransaction,
        reversible,
        rememberAction,
        revertAction,
        redirect,
        setRedirect,
        markNotificationRead,
        markAllNotificationsRead,
        toggleTheme,
        useSystemTheme,
        setNotificationPreferences,
      }}
    >
      {children}
    </AppContext.Provider>
  )
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error("useApp must be used within AppProvider")
  return ctx
}

export function useAuthenticatedApp() {
  const ctx = useApp()
  if (!ctx.currentUser) {
    throw new Error("Authenticated app content requires a signed-in user")
  }
  return { ...ctx, currentUser: ctx.currentUser }
}