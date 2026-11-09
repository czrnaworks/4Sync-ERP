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

const USERS: User[] = [
  {
    id: "u1",
    name: "Alex Rivera",
    username: "alex.rivera",
    email: "alex@4sync.io",
    role: "admin",
    department: null,
    avatarColor: "#2563EB",
    initials: "AR",
  },
  {
    id: "u2",
    name: "Dana Park",
    username: "dana.park",
    email: "dana@4sync.io",
    role: "finance_staff",
    department: "Finance",
    avatarColor: "#10B981",
    initials: "DP",
  },
  {
    id: "u3",
    name: "Jordan Lee",
    username: "jordan.lee",
    email: "jordan@4sync.io",
    role: "inventory_staff",
    department: "Inventory",
    avatarColor: "#F59E0B",
    initials: "JL",
  },
  {
    id: "u4",
    name: "Morgan Chen",
    username: "morgan.chen",
    email: "morgan@4sync.io",
    role: "marketing_staff",
    department: "Marketing",
    avatarColor: "#8B5CF6",
    initials: "MC",
  },
  {
    id: "u5",
    name: "Sam Torres",
    username: "sam.torres",
    email: "sam@4sync.io",
    role: "accounting_staff",
    department: "Accounting",
    avatarColor: "#0EA5E9",
    initials: "ST",
  },
]

const SEED_TRANSACTIONS: Transaction[] = []

const SEED_BUDGET_REQUESTS: BudgetRequest[] = []

const SEED_STOCK: StockItem[] = []

const SEED_STOCK_LOGS: StockLog[] = []

const SEED_CAMPAIGNS: Campaign[] = []

const SEED_LEADS: Lead[] = []

const SEED_NOTIFICATIONS: Notification[] = []

interface AppState {
  currentUser: User
  allUsers: User[]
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
  setCurrentUser: (user: User) => void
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
  resetDemoData: () => void
}

const AppContext = createContext<AppState & AppActions | null>(null)

const STORAGE_KEY = "4sync:prototype:v1"
const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  budget: true,
  stock: true,
  lead: true,
  system: false,
}

/* Bump when seed records are added so saved sessions receive them once. */
const SEED_REVISION = 2

interface PersistedState {
  version: 1
  seedRevision?: number
  currentUserId: string
  users: User[]
  transactions: Transaction[]
  budgetRequests: BudgetRequest[]
  stockItems: StockItem[]
  stockLogs: StockLog[]
  campaigns: Campaign[]
  leads: Lead[]
  notifications: Notification[]
  notificationPreferences: NotificationPreferences
  activePage: string
  sidebarOpen: boolean
  themePreference: Theme | null
}

function getSystemTheme(): Theme {
  return typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light"
}

/* Appends seed records missing from saved data (by id), keeping edits. */
function mergeMissing<T extends { id: string }>(saved: T[], seed: T[]): T[] {
  const ids = new Set(saved.map((item) => item.id))
  return [...saved, ...seed.filter((item) => !ids.has(item.id))]
}

const byNewest = (a: Notification, b: Notification) =>
  b.date.localeCompare(a.date)

function getSeedState(): PersistedState {
  return {
    version: 1,
    seedRevision: SEED_REVISION,
    currentUserId: USERS[0].id,
    users: USERS,
    transactions: SEED_TRANSACTIONS,
    budgetRequests: SEED_BUDGET_REQUESTS,
    stockItems: SEED_STOCK,
    stockLogs: SEED_STOCK_LOGS,
    campaigns: SEED_CAMPAIGNS,
    leads: SEED_LEADS,
    notifications: [...SEED_NOTIFICATIONS].sort(byNewest),
    notificationPreferences: DEFAULT_NOTIFICATION_PREFERENCES,
    activePage: "Finance",
    sidebarOpen: typeof window === "undefined" || window.innerWidth > 768,
    themePreference: null,
  }
}

/* Sessions saved by older versions lack newer fields; fill them in so the
   app never crashes on old browser data. */
const DEPARTMENT_BY_NOTIFICATION_TYPE: Record<Notification["type"], Department> = {
  budget: "Finance",
  stock: "Inventory",
  lead: "Marketing",
  system: "Accounting",
}

function usernameFor(user: User, seedUsers: User[]): string {
  const seeded = seedUsers.find((candidate) => candidate.id === user.id)
  if (seeded) return seeded.username
  return user.name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ".")
    .replace(/[^a-z0-9._-]/g, "")
}

function loadPersistedState(): PersistedState {
  const seed = getSeedState()
  if (typeof window === "undefined") return seed
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return seed
    const value = JSON.parse(raw) as Partial<PersistedState>
    if (
      value.version !== 1 ||
      !Array.isArray(value.users) ||
      !Array.isArray(value.transactions) ||
      !Array.isArray(value.stockItems) ||
      !Array.isArray(value.campaigns)
    ) {
      return seed
    }
    if ((value.seedRevision ?? 1) < SEED_REVISION) {
      const listOr = <T,>(list: T[] | undefined, fallback: T[]) =>
        Array.isArray(list) ? list : fallback
      value.budgetRequests = mergeMissing(
        listOr(value.budgetRequests, []),
        seed.budgetRequests,
      )
      value.stockItems = mergeMissing(value.stockItems, seed.stockItems)
      value.stockLogs = mergeMissing(
        listOr(value.stockLogs, []),
        seed.stockLogs,
      )
      value.campaigns = mergeMissing(value.campaigns, seed.campaigns)
      value.leads = mergeMissing(listOr(value.leads, []), seed.leads)
      value.notifications = mergeMissing(
        listOr(value.notifications, []),
        seed.notifications,
      ).sort(byNewest)
      value.seedRevision = SEED_REVISION
    }
    return {
      ...seed,
      ...value,
      users: value.users.map((user) => ({
        ...user,
        username: user.username || usernameFor(user, seed.users),
      })),
      notifications: (Array.isArray(value.notifications)
        ? value.notifications
        : seed.notifications
      ).map((n) => ({
        ...n,
        department: n.department ?? DEPARTMENT_BY_NOTIFICATION_TYPE[n.type],
      })),
      notificationPreferences: {
        ...DEFAULT_NOTIFICATION_PREFERENCES,
        ...value.notificationPreferences,
      },
      themePreference:
        value.themePreference === "light" || value.themePreference === "dark"
          ? value.themePreference
          : null,
    }
  } catch {
    return seed
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [initialState] = useState(loadPersistedState)
  const [allUsers, setAllUsers] = useState<User[]>(initialState.users)
  const [currentUserId, setCurrentUserId] = useState(initialState.currentUserId)
  const [transactions, setTransactions] = useState<Transaction[]>(
    initialState.transactions,
  )
  const [budgetRequests, setBudgetRequests] = useState<BudgetRequest[]>(
    initialState.budgetRequests,
  )
  const [stockItems, setStockItems] = useState<StockItem[]>(
    initialState.stockItems,
  )
  const [stockLogs, setStockLogs] = useState<StockLog[]>(initialState.stockLogs)
  const [campaigns, setCampaigns] = useState<Campaign[]>(initialState.campaigns)
  const [leads, setLeads] = useState<Lead[]>(initialState.leads)
  const [notifications, setNotifications] = useState<Notification[]>(
    initialState.notifications,
  )
  const [notificationPreferences, setNotificationPreferences] =
    useState<NotificationPreferences>(initialState.notificationPreferences)
  const [activePage, setActivePage] = useState(initialState.activePage)
  const [sidebarOpen, setSidebarOpen] = useState(initialState.sidebarOpen)
  const [themePreference, setThemePreference] = useState<Theme | null>(
    initialState.themePreference,
  )
  const [systemTheme, setSystemTheme] = useState<Theme>(getSystemTheme)
  const currentUser = useMemo(
    () =>
      allUsers.find((user) => user.id === currentUserId) ??
      allUsers[0] ??
      USERS[0],
    [allUsers, currentUserId],
  )
  const theme = themePreference ?? systemTheme

  /* Staff only see their own department's notifications; admins see all. */
  const visibleNotifications = useMemo(
    () =>
      currentUser.role === "admin"
        ? notifications
        : notifications.filter((n) => n.department === currentUser.department),
    [notifications, currentUser.role, currentUser.department],
  )

  useEffect(() => {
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
  }, [activePage, currentUser.department, currentUser.role])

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

  useEffect(() => {
    const persisted: PersistedState = {
      version: 1,
      seedRevision: SEED_REVISION,
      currentUserId: currentUser.id,
      users: allUsers,
      transactions,
      budgetRequests,
      stockItems,
      stockLogs,
      campaigns,
      leads,
      notifications,
      notificationPreferences,
      activePage,
      sidebarOpen,
      themePreference,
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted))
    } catch {
      // Storage can be disabled or full; the in-memory prototype still works.
    }
  }, [
    activePage,
    allUsers,
    budgetRequests,
    campaigns,
    currentUser.id,
    leads,
    notificationPreferences,
    notifications,
    sidebarOpen,
    stockItems,
    stockLogs,
    themePreference,
    transactions,
  ])

  const setCurrentUser = (user: User) => {
    setAllUsers((previous) => {
      const exists = previous.some((candidate) => candidate.id === user.id)
      return exists
        ? previous.map((candidate) =>
            candidate.id === user.id ? user : candidate,
          )
        : [...previous, user]
    })
    setCurrentUserId(user.id)
  }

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

  const resetDemoData = () => {
    const seed = getSeedState()
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Reset the in-memory state even when browser storage is unavailable.
    }
    setAllUsers(seed.users)
    setCurrentUserId(seed.currentUserId)
    setTransactions(seed.transactions)
    setBudgetRequests(seed.budgetRequests)
    setStockItems(seed.stockItems)
    setStockLogs(seed.stockLogs)
    setCampaigns(seed.campaigns)
    setLeads(seed.leads)
    setNotifications(seed.notifications)
    setNotificationPreferences(seed.notificationPreferences)
    setActivePage(seed.activePage)
    setSidebarOpen(seed.sidebarOpen)
    setThemePreference(seed.themePreference)
    reversibleRef.current = {}
    setReversible({})
    setRedirect(null)
  }

  return (
    <AppContext.Provider
      value={{
        currentUser,
        allUsers,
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
        resetDemoData,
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