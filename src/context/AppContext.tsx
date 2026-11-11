import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  ReactNode,
} from "react"
import { fetchInventory } from "../lib/inventoryApi"
import { fetchFinance } from "../lib/financeApi"
import { fetchMarketing } from "../lib/marketingApi"
import {
  fetchNotifications,
  markAllNotificationsReadOnServer,
  markNotificationReadOnServer,
} from "../lib/notificationApi"
import {
  fetchNotificationPreferences,
  saveNotificationPreferences as saveNotificationPreferencesOnServer,
} from "../lib/notificationPreferencesApi"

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
  purchasedDate?: string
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
  | { kind: "purchase"; label: string; snapshot: BudgetRequest }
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
  financeLoading: boolean
  financeError: string | null
  stockItems: StockItem[]
  stockLogs: StockLog[]
  stockLoading: boolean
  stockError: string | null
  campaigns: Campaign[]
  leads: Lead[]
  marketingLoading: boolean
  marketingError: string | null
  notifications: Notification[]
  notificationsLoading: boolean
  notificationsError: string | null
  activePage: string
  sidebarOpen: boolean
  theme: Theme
  themePreference: Theme | null
  notificationPreferences: NotificationPreferences
  notificationPreferencesLoading: boolean
  notificationPreferencesError: string | null
}

interface AppActions {
  setCurrentUser: (user: User | null) => void
  setActivePage: (page: string) => void
  setSidebarOpen: (open: boolean) => void
  addTransaction: (t: Omit<Transaction, "id">) => string
  addPersistedTransaction: (t: Transaction) => void
  addBudgetRequest: (r: BudgetRequest) => void
  updateBudgetRequest: (
    id: string,
    status: "approved" | "rejected",
    txId?: string,
  ) => void
  setBudgetRequestPurchased: (id: string, date: string | null) => void
  addStockItem: (item: StockItem) => void
  updateStockItem: (id: string, updates: Partial<StockItem>) => void
  deleteStockItem: (id: string) => void
  addStockLog: (log: StockLog, quantity: number) => void
  addCampaign: (c: Campaign) => void
  updateCampaign: (id: string, updates: Partial<Campaign>) => void
  addLead: (l: Lead) => void
  updateLead: (id: string, updates: Partial<Lead>) => void
  deleteTransaction: (id: string) => void
  /** Kind of the reversible session action recorded for each record id. */
  reversible: Record<string, ReversibleAction["kind"]>
  rememberAction: (id: string, action: ReversibleAction) => void
  /** Restores the record's previous state; returns false when nothing to revert. */
  revertAction: (id: string) => boolean
  redirect: RecordRedirect | null
  setRedirect: (redirect: RecordRedirect | null) => void
  markNotificationRead: (id: string) => Promise<void>
  markAllNotificationsRead: () => Promise<void>
  toggleTheme: () => void
  useSystemTheme: () => void
  setNotificationPreferences: (
    preferences: NotificationPreferences,
  ) => Promise<void>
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
  const [financeLoading, setFinanceLoading] = useState(true)
  const [financeError, setFinanceError] = useState<string | null>(null)
  const [stockItems, setStockItems] = useState<StockItem[]>([])
  const [stockLogs, setStockLogs] = useState<StockLog[]>([])
  const [stockLoading, setStockLoading] = useState(false)
  const [stockError, setStockError] = useState<string | null>(null)
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [leads, setLeads] = useState<Lead[]>([])
  const [marketingLoading, setMarketingLoading] = useState(false)
  const [marketingError, setMarketingError] = useState<string | null>(null)
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [notificationsLoading, setNotificationsLoading] = useState(false)
  const [notificationsError, setNotificationsError] = useState<string | null>(null)
  const [notificationPreferences, setNotificationPreferenceState] =
    useState<NotificationPreferences>(DEFAULT_NOTIFICATION_PREFERENCES)
  const [notificationPreferencesLoading, setNotificationPreferencesLoading] =
    useState(true)
  const [notificationPreferencesError, setNotificationPreferencesError] =
    useState<string | null>(null)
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
      return notifications.filter(
        (notification) =>
          notificationPreferences[notification.type] &&
          (currentUser.role === "admin" ||
            notification.department === currentUser.department),
      )
    },
    [notifications, currentUser, notificationPreferences],
  )

  const refreshNotifications = () => {
    void fetchNotifications()
      .then(setNotifications)
      .catch((error: unknown) => {
        setNotificationsError(
          error instanceof Error ? error.message : "Unable to load notifications",
        )
      })
  }

  useEffect(() => {
    let active = true
    const hasInventoryAccess =
      currentUser?.role === "admin" || currentUser?.role === "inventory_staff"

    if (!hasInventoryAccess) {
      setStockItems([])
      setStockLogs([])
      setStockError(null)
      setStockLoading(false)
      return () => {
        active = false
      }
    }

    setStockLoading(true)
    setStockError(null)
    fetchInventory()
      .then(({ items, logs }) => {
        if (!active) return
        setStockItems(items)
        setStockLogs(logs)
      })
      .catch((error: unknown) => {
        if (!active) return
        setStockError(
          error instanceof Error ? error.message : "Unable to load inventory",
        )
      })
      .finally(() => {
        if (active) setStockLoading(false)
      })

    return () => {
      active = false
    }
  }, [currentUser?.id, currentUser?.role])

  useEffect(() => {
    let active = true
    if (!currentUser) {
      setNotificationPreferenceState(DEFAULT_NOTIFICATION_PREFERENCES)
      setNotificationPreferencesError(null)
      setNotificationPreferencesLoading(false)
      return () => {
        active = false
      }
    }

    setNotificationPreferencesLoading(true)
    setNotificationPreferencesError(null)
    fetchNotificationPreferences()
      .then((preferences) => {
        if (active) setNotificationPreferenceState(preferences)
      })
      .catch((error: unknown) => {
        if (!active) return
        setNotificationPreferenceState(DEFAULT_NOTIFICATION_PREFERENCES)
        setNotificationPreferencesError(
          error instanceof Error
            ? error.message
            : "Unable to load notification preferences",
        )
      })
      .finally(() => {
        if (active) setNotificationPreferencesLoading(false)
      })

    return () => {
      active = false
    }
  }, [currentUser?.id])

  useEffect(() => {
    let active = true
    if (!currentUser) {
      setNotifications([])
      setNotificationsError(null)
      setNotificationsLoading(false)
      return () => {
        active = false
      }
    }

    setNotificationsLoading(true)
    setNotificationsError(null)
    fetchNotifications()
      .then((loadedNotifications) => {
        if (active) setNotifications(loadedNotifications)
      })
      .catch((error: unknown) => {
        if (!active) return
        setNotificationsError(
          error instanceof Error ? error.message : "Unable to load notifications",
        )
      })
      .finally(() => {
        if (active) setNotificationsLoading(false)
      })

    return () => {
      active = false
    }
  }, [currentUser?.id, currentUser?.role])

  useEffect(() => {
    let active = true
    const hasMarketingAccess =
      currentUser?.role === "admin" || currentUser?.role === "marketing_staff"

    if (!hasMarketingAccess) {
      setCampaigns([])
      setLeads([])
      setMarketingError(null)
      setMarketingLoading(false)
      return () => {
        active = false
      }
    }

    setMarketingLoading(true)
    setMarketingError(null)
    fetchMarketing()
      .then(({ campaigns: loadedCampaigns, leads: loadedLeads }) => {
        if (!active) return
        setCampaigns(loadedCampaigns)
        setLeads(loadedLeads)
      })
      .catch((error: unknown) => {
        if (!active) return
        setMarketingError(
          error instanceof Error ? error.message : "Unable to load marketing records",
        )
      })
      .finally(() => {
        if (active) setMarketingLoading(false)
      })

    return () => {
      active = false
    }
  }, [currentUser?.id, currentUser?.role])

  useEffect(() => {
    let active = true
    const hasFinanceAccess =
      currentUser?.role === "admin" ||
      currentUser?.role === "finance_staff" ||
      currentUser?.role === "accounting_staff" ||
      currentUser?.role === "inventory_staff" ||
      currentUser?.role === "marketing_staff"

    if (!hasFinanceAccess) {
      setTransactions([])
      setBudgetRequests([])
      setFinanceError(null)
      setFinanceLoading(false)
      return () => {
        active = false
      }
    }

    setFinanceLoading(true)
    setFinanceError(null)
    fetchFinance()
      .then(({ transactions: loadedTransactions, budgetRequests: loadedRequests }) => {
        if (!active) return
        setTransactions(loadedTransactions)
        setBudgetRequests(loadedRequests)
      })
      .catch((error: unknown) => {
        if (!active) return
        setFinanceError(
          error instanceof Error ? error.message : "Unable to load finance records",
        )
      })
      .finally(() => {
        if (active) setFinanceLoading(false)
      })

    return () => {
      active = false
    }
  }, [currentUser?.id, currentUser?.role])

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

  const addPersistedTransaction = (transaction: Transaction) => {
    setTransactions((previous) => [transaction, ...previous])
  }

  const addBudgetRequest = (r: BudgetRequest) => {
    setBudgetRequests((prev) => [r, ...prev])
    refreshNotifications()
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
    refreshNotifications()
  }

  const setBudgetRequestPurchased = (id: string, date: string | null) => {
    setBudgetRequests((previous) =>
      previous.map((request) =>
        request.id === id
          ? { ...request, purchasedDate: date ?? undefined }
          : request,
      ),
    )
  }

  const addStockItem = (item: StockItem) => {
    setStockItems((prev) => [...prev, item])
  }

  const updateStockItem = (id: string, updates: Partial<StockItem>) => {
    setStockItems((previous) =>
      previous.map((item) => (item.id === id ? { ...item, ...updates } : item)),
    )
    refreshNotifications()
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
      case "purchase":
        setBudgetRequests((prev) => replaceOrInsert(prev, action.snapshot))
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

  const addStockLog = (log: StockLog, quantity: number) => {
    setStockLogs((previous) => [log, ...previous])
    updateStockItem(log.itemId, { quantity })
  }

  const addCampaign = (c: Campaign) => {
    setCampaigns((prev) => [...prev, c])
  }

  const updateCampaign = (id: string, updates: Partial<Campaign>) => {
    setCampaigns((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...updates } : c)),
    )
  }

  const addLead = (l: Lead) => {
    setLeads((prev) => [l, ...prev])
    refreshNotifications()
  }

  const updateLead = (id: string, updates: Partial<Lead>) => {
    setLeads((prev) =>
      prev.map((l) => (l.id === id ? { ...l, ...updates } : l)),
    )
  }

  const markNotificationRead = async (id: string) => {
    await markNotificationReadOnServer(id)
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    )
  }

  const markAllNotificationsRead = async () => {
    await markAllNotificationsReadOnServer()
    const visibleIds = new Set(visibleNotifications.map((n) => n.id))
    setNotifications((prev) =>
      prev.map((n) => (visibleIds.has(n.id) ? { ...n, read: true } : n)),
    )
  }

  const toggleTheme = () => {
    setThemePreference(theme === "dark" ? "light" : "dark")
  }

  const useSystemTheme = () => setThemePreference(null)

  const setNotificationPreferences = async (
    preferences: NotificationPreferences,
  ) => {
    const savedPreferences = await saveNotificationPreferencesOnServer(preferences)
    setNotificationPreferenceState(savedPreferences)
    setNotificationPreferencesError(null)
  }

  return (
    <AppContext.Provider
      value={{
        currentUser,
        transactions,
        budgetRequests,
        financeLoading,
        financeError,
        stockItems,
        stockLogs,
        stockLoading,
        stockError,
        campaigns,
        leads,
        marketingLoading,
        marketingError,
        notifications: visibleNotifications,
        notificationsLoading,
        notificationsError,
        activePage,
        sidebarOpen,
        theme,
        themePreference,
        notificationPreferences,
        notificationPreferencesLoading,
        notificationPreferencesError,
        setCurrentUser,
        setActivePage,
        setSidebarOpen,
        addTransaction,
        addPersistedTransaction,
        addBudgetRequest,
        updateBudgetRequest,
        setBudgetRequestPurchased,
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