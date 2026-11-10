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
  /* Set once the requesting department confirms the approved funds were spent. */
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

const USERS: User[] = [
  {
    id: "u1",
    name: "Alex Rivera",
    email: "alex@4sync.io",
    role: "admin",
    department: null,
    avatarColor: "#2563EB",
    initials: "AR",
  },
  {
    id: "u2",
    name: "Dana Park",
    email: "dana@4sync.io",
    role: "finance_staff",
    department: "Finance",
    avatarColor: "#10B981",
    initials: "DP",
  },
  {
    id: "u3",
    name: "Jordan Lee",
    email: "jordan@4sync.io",
    role: "inventory_staff",
    department: "Inventory",
    avatarColor: "#F59E0B",
    initials: "JL",
  },
  {
    id: "u4",
    name: "Morgan Chen",
    email: "morgan@4sync.io",
    role: "marketing_staff",
    department: "Marketing",
    avatarColor: "#8B5CF6",
    initials: "MC",
  },
  {
    id: "u5",
    name: "Sam Torres",
    email: "sam@4sync.io",
    role: "accounting_staff",
    department: "Accounting",
    avatarColor: "#0EA5E9",
    initials: "ST",
  },
]

const SEED_TRANSACTIONS: Transaction[] = [
  /* ── Oct 2026 ─────────────────────────────────────────────────── */
  {
    id: "t32",
    type: "expense",
    amount: 3400,
    description: "Packing Supplies Restock",
    category: "Equipment",
    date: "2026-10-27",
    department: "Inventory",
    status: "completed",
  },
  {
    id: "t31",
    type: "expense",
    amount: 2400,
    description: "Quarter-Close Audit Support",
    category: "Operations",
    date: "2026-10-20",
    department: "Accounting",
    status: "completed",
  },
  {
    id: "t30",
    type: "expense",
    amount: 7600,
    description: "Q4 Paid Social Launch",
    category: "Marketing",
    date: "2026-10-14",
    department: "Marketing",
    status: "completed",
  },
  {
    id: "t29",
    type: "expense",
    amount: 9800,
    description: "Budget Approved: Stock Replenishment (Inventory)",
    category: "Equipment",
    date: "2026-10-06",
    department: "Inventory",
    status: "completed",
    linkedBudgetRequestId: "br9",
  },
  /* ── Sep 2026 ─────────────────────────────────────────────────── */
  {
    id: "t1",
    type: "income",
    amount: 48500,
    description: "Q4 Product License Revenue",
    category: "Sales",
    date: "2026-09-05",
    department: "Finance",
    status: "completed",
  },
  {
    id: "t2",
    type: "expense",
    amount: 12300,
    description: "Office Lease — September",
    category: "Operations",
    date: "2026-09-01",
    department: "Finance",
    status: "completed",
  },
  {
    id: "t22",
    type: "income",
    amount: 29500,
    description: "Enterprise Contract — Meridian Co",
    category: "Sales",
    date: "2026-09-04",
    department: "Finance",
    status: "completed",
  },
  {
    id: "t23",
    type: "expense",
    amount: 7800,
    description: "Cloud Infrastructure — September",
    category: "IT",
    date: "2026-09-03",
    department: "Finance",
    status: "completed",
  },
  {
    id: "t24",
    type: "income",
    amount: 11200,
    description: "Consulting Retainer — Apex Ltd",
    category: "Services",
    date: "2026-09-02",
    department: "Finance",
    status: "completed",
  },
  /* ── Aug 2026 ─────────────────────────────────────────────────── */
  {
    id: "t3",
    type: "income",
    amount: 22000,
    description: "Enterprise Contract — Nexus Corp",
    category: "Sales",
    date: "2026-08-22",
    department: "Finance",
    status: "completed",
  },
  {
    id: "t4",
    type: "expense",
    amount: 3200,
    description: "Cloud Infrastructure — August",
    category: "IT",
    date: "2026-08-18",
    department: "Finance",
    status: "completed",
  },
  {
    id: "t5",
    type: "income",
    amount: 16400,
    description: "Consulting Services — August",
    category: "Services",
    date: "2026-08-14",
    department: "Finance",
    status: "completed",
  },
  {
    id: "t21",
    type: "expense",
    amount: 5900,
    description: "Marketing Campaign — Q3 Push",
    category: "Marketing",
    date: "2026-08-08",
    department: "Marketing",
    status: "completed",
  },
  {
    id: "t25",
    type: "income",
    amount: 9800,
    description: "SaaS Subscription Renewals",
    category: "Sales",
    date: "2026-08-05",
    department: "Finance",
    status: "completed",
  },
  /* ── Jul 2026 ─────────────────────────────────────────────────── */
  {
    id: "t6",
    type: "income",
    amount: 33000,
    description: "Software Upgrade — GlobalTech",
    category: "Sales",
    date: "2026-07-25",
    department: "Finance",
    status: "completed",
  },
  {
    id: "t7",
    type: "expense",
    amount: 6800,
    description: "Trade Show — TechSummit",
    category: "Marketing",
    date: "2026-07-18",
    department: "Marketing",
    status: "completed",
  },
  {
    id: "t20",
    type: "expense",
    amount: 4100,
    description: "Equipment Maintenance",
    category: "Equipment",
    date: "2026-07-10",
    department: "Inventory",
    status: "completed",
  },
  {
    id: "t26",
    type: "income",
    amount: 14500,
    description: "Professional Services — BridgeCo",
    category: "Services",
    date: "2026-07-05",
    department: "Finance",
    status: "completed",
  },
  /* ── Jun 2026 ─────────────────────────────────────────────────── */
  {
    id: "t8",
    type: "income",
    amount: 27000,
    description: "Annual Support Contracts — Batch A",
    category: "Services",
    date: "2026-06-28",
    department: "Finance",
    status: "completed",
  },
  {
    id: "t19",
    type: "expense",
    amount: 9200,
    description: "LinkedIn & Google Ad Spend",
    category: "Marketing",
    date: "2026-06-15",
    department: "Marketing",
    status: "completed",
  },
  {
    id: "t27",
    type: "income",
    amount: 8500,
    description: "Consulting — Retail Sector",
    category: "Services",
    date: "2026-06-08",
    department: "Finance",
    status: "completed",
  },
  /* ── May 2026 ─────────────────────────────────────────────────── */
  {
    id: "t9",
    type: "income",
    amount: 19800,
    description: "New Deals — Q2 Closings",
    category: "Sales",
    date: "2026-05-22",
    department: "Finance",
    status: "completed",
  },
  {
    id: "t18",
    type: "expense",
    amount: 8900,
    description: "Warehouse Equipment Purchase",
    category: "Equipment",
    date: "2026-05-14",
    department: "Inventory",
    status: "completed",
  },
  {
    id: "t28",
    type: "expense",
    amount: 5300,
    description: "HR Onboarding — New Hires",
    category: "HR",
    date: "2026-05-06",
    department: "Finance",
    status: "completed",
  },
  /* ── Apr 2026 ─────────────────────────────────────────────────── */
  {
    id: "t10",
    type: "income",
    amount: 41000,
    description: "Q1 License Revenue — Year Close",
    category: "Sales",
    date: "2026-04-20",
    department: "Finance",
    status: "completed",
  },
  {
    id: "t17",
    type: "expense",
    amount: 11500,
    description: "Office Lease — April + Deposit",
    category: "Operations",
    date: "2026-04-08",
    department: "Finance",
    status: "completed",
  },
  /* ── Mar 2026 ─────────────────────────────────────────────────── */
  {
    id: "t15",
    type: "income",
    amount: 24000,
    description: "Enterprise Renewal — Vertex Corp",
    category: "Sales",
    date: "2026-03-18",
    department: "Finance",
    status: "completed",
  },
  {
    id: "t16",
    type: "expense",
    amount: 7200,
    description: "Platform Infrastructure Upgrade",
    category: "IT",
    date: "2026-03-10",
    department: "Finance",
    status: "completed",
  },
  /* ── Feb 2026 ─────────────────────────────────────────────────── */
  {
    id: "t13",
    type: "income",
    amount: 18500,
    description: "Consulting Services — Q1 Batch",
    category: "Services",
    date: "2026-02-20",
    department: "Finance",
    status: "completed",
  },
  {
    id: "t14",
    type: "expense",
    amount: 6400,
    description: "Marketing Agency Retainer",
    category: "Marketing",
    date: "2026-02-12",
    department: "Marketing",
    status: "completed",
  },
  /* ── Jan 2026 ─────────────────────────────────────────────────── */
  {
    id: "t11",
    type: "income",
    amount: 32000,
    description: "New Year Enterprise Deals",
    category: "Sales",
    date: "2026-01-28",
    department: "Finance",
    status: "completed",
  },
  {
    id: "t12",
    type: "expense",
    amount: 9500,
    description: "Office Supplies & Equipment — Q1",
    category: "Operations",
    date: "2026-01-15",
    department: "Finance",
    status: "completed",
  },
]

const SEED_BUDGET_REQUESTS: BudgetRequest[] = [
  {
    id: "br9",
    fromDept: "Inventory",
    amount: 9800,
    purpose: "Stock Replenishment",
    description: "Q4 restock of HDMI cables, adapters and surge protectors",
    status: "approved",
    date: "2026-10-02",
    linkedTransactionId: "t29",
    purchasedDate: "2026-10-09",
  },
  {
    id: "br1",
    fromDept: "Inventory",
    amount: 18500,
    purpose: "Stock Replenishment",
    description: "Restock low-level SKUs: connectors, cables, power units",
    status: "pending",
    date: "2026-09-04",
  },
  {
    id: "br2",
    fromDept: "Marketing",
    amount: 9000,
    purpose: "Campaign Funding",
    description: "Q4 digital ad spend for product launch",
    status: "pending",
    date: "2026-09-02",
  },
  {
    id: "br3",
    fromDept: "Marketing",
    amount: 4500,
    purpose: "Campaign Funding",
    description: "Email nurture campaign — software segment",
    status: "approved",
    date: "2026-08-20",
    linkedTransactionId: "t7",
  },
  {
    id: "br4",
    fromDept: "Inventory",
    amount: 6200,
    purpose: "Stock Replenishment",
    description: "Emergency restock of warehouse packing supplies",
    status: "rejected",
    date: "2026-08-10",
  },
  {
    id: "br5",
    fromDept: "Accounting",
    amount: 3200,
    purpose: "Audit Software Renewal",
    description: "Annual license renewal for reconciliation and audit tooling",
    status: "pending",
    date: "2026-09-01",
  },
  {
    id: "br6",
    fromDept: "Marketing",
    amount: 7400,
    purpose: "Event Sponsorship",
    description: "Booth and sponsorship package for the regional SMB summit",
    status: "pending",
    date: "2026-08-28",
  },
  {
    id: "br7",
    fromDept: "Inventory",
    amount: 2800,
    purpose: "Warehouse Shelving",
    description: "Additional racking for the overflow storage bay",
    status: "approved",
    date: "2026-08-16",
  },
  {
    id: "br8",
    fromDept: "Accounting",
    amount: 5600,
    purpose: "Contract Bookkeeper",
    description: "Temporary bookkeeping support during quarter-end close",
    status: "rejected",
    date: "2026-08-04",
  },
]

const SEED_STOCK: StockItem[] = [
  {
    id: "s1",
    name: "USB-C Cables (1m)",
    sku: "CAB-UC-01",
    category: "Cables",
    quantity: 8,
    unit: "pcs",
    threshold: 25,
    costPerUnit: 4.5,
  },
  {
    id: "s2",
    name: "Power Adapters 65W",
    sku: "PWR-65W-02",
    category: "Power",
    quantity: 4,
    unit: "pcs",
    threshold: 15,
    costPerUnit: 22.0,
  },
  {
    id: "s3",
    name: "Ethernet Patch Cables 5m",
    sku: "CAB-ETH-5M",
    category: "Cables",
    quantity: 62,
    unit: "pcs",
    threshold: 20,
    costPerUnit: 8.0,
  },
  {
    id: "s4",
    name: "HDMI Splitters",
    sku: "VID-HDMI-SP",
    category: "AV",
    quantity: 19,
    unit: "pcs",
    threshold: 10,
    costPerUnit: 15.5,
  },
  {
    id: "s5",
    name: "Wireless Keyboards",
    sku: "HID-WKB-01",
    category: "Peripherals",
    quantity: 3,
    unit: "pcs",
    threshold: 10,
    costPerUnit: 48.0,
  },
  {
    id: "s6",
    name: "Packing Tape Rolls",
    sku: "PKG-TAPE-01",
    category: "Packaging",
    quantity: 120,
    unit: "rolls",
    threshold: 50,
    costPerUnit: 1.2,
  },
  {
    id: "s7",
    name: "Anti-static Bags (100pk)",
    sku: "PKG-ASB-100",
    category: "Packaging",
    quantity: 30,
    unit: "packs",
    threshold: 15,
    costPerUnit: 9.0,
  },
  {
    id: "s8",
    name: "Label Printer Rolls",
    sku: "PKG-LBL-01",
    category: "Packaging",
    quantity: 6,
    unit: "rolls",
    threshold: 12,
    costPerUnit: 9.75,
  },
]

const SEED_STOCK_LOGS: StockLog[] = [
  {
    id: "sl1",
    itemId: "s1",
    itemName: "USB-C Cables (1m)",
    direction: "out",
    qty: 12,
    date: "2025-08-12",
    note: "Issued to IT dept",
  },
  {
    id: "sl2",
    itemId: "s3",
    itemName: "Ethernet Patch Cables 5m",
    direction: "in",
    qty: 30,
    date: "2025-08-10",
    note: "Supplier delivery — PO#2041",
  },
  {
    id: "sl3",
    itemId: "s5",
    itemName: "Wireless Keyboards",
    direction: "out",
    qty: 7,
    date: "2025-08-08",
    note: "New employee onboarding kit",
  },
  {
    id: "sl4",
    itemId: "s4",
    itemName: "HDMI Splitters",
    direction: "in",
    qty: 10,
    date: "2025-08-05",
    note: "Restocked from PO#2038",
  },
  {
    id: "sl5",
    itemId: "s6",
    itemName: "Packing Tape Rolls",
    direction: "out",
    qty: 24,
    date: "2025-08-03",
    note: "Weekly fulfilment allocation",
  },
  {
    id: "sl6",
    itemId: "s2",
    itemName: "Power Adapters 65W",
    direction: "out",
    qty: 6,
    date: "2025-08-01",
    note: "Replacement units for sales laptops",
  },
  {
    id: "sl7",
    itemId: "s7",
    itemName: "Anti-static Bags (100pk)",
    direction: "in",
    qty: 15,
    date: "2025-07-29",
    note: "Supplier delivery — PO#2033",
  },
  {
    id: "sl8",
    itemId: "s8",
    itemName: "Label Printer Rolls",
    direction: "out",
    qty: 10,
    date: "2025-07-26",
    note: "Shipping station restock",
  },
]

const SEED_CAMPAIGNS: Campaign[] = [
  {
    id: "c1",
    name: "Q3 Product Launch",
    status: "active",
    budget: 15000,
    spent: 6200,
    startDate: "2025-07-15",
    endDate: "2025-09-30",
    channel: "Multi-channel",
  },
  {
    id: "c2",
    name: "Email Nurture — SMB",
    status: "active",
    budget: 4500,
    spent: 4500,
    startDate: "2025-07-25",
    endDate: "2025-08-31",
    channel: "Email",
  },
  {
    id: "c3",
    name: "Trade Show — TechExpo",
    status: "completed",
    budget: 8000,
    spent: 7850,
    startDate: "2025-06-10",
    endDate: "2025-06-14",
    channel: "Events",
  },
  {
    id: "c4",
    name: "LinkedIn Lead Gen",
    status: "paused",
    budget: 6000,
    spent: 1200,
    startDate: "2025-08-01",
    endDate: "2025-10-31",
    channel: "Social",
  },
  {
    id: "c5",
    name: "Webinar Series — Automation",
    status: "active",
    budget: 3500,
    spent: 1450,
    startDate: "2025-08-05",
    endDate: "2025-10-15",
    channel: "Webinar",
  },
  {
    id: "c6",
    name: "Partner Referral Program",
    status: "draft",
    budget: 5000,
    spent: 0,
    startDate: "2025-09-15",
    endDate: "2025-12-15",
    channel: "Partners",
  },
  {
    id: "c7",
    name: "Search Ads — Brand Terms",
    status: "active",
    budget: 7200,
    spent: 5900,
    startDate: "2025-07-01",
    endDate: "2025-09-30",
    channel: "Search",
  },
  {
    id: "c8",
    name: "Spring Customer Newsletter",
    status: "completed",
    budget: 1200,
    spent: 1180,
    startDate: "2025-04-01",
    endDate: "2025-05-31",
    channel: "Email",
  },
]

const SEED_LEADS: Lead[] = [
  {
    id: "l1",
    name: "Claire Hoffman",
    company: "Nexus Corp",
    email: "claire@nexuscorp.com",
    campaignId: "c1",
    status: "converted",
    dealValue: 22000,
    convertedDate: "2025-07-28",
    date: "2025-07-15",
  },
  {
    id: "l2",
    name: "Ben Walters",
    company: "GlobalTech Ltd",
    email: "ben@globaltech.io",
    campaignId: "c1",
    status: "converted",
    dealValue: 15000,
    convertedDate: "2025-06-30",
    date: "2025-06-20",
  },
  {
    id: "l3",
    name: "Priya Nair",
    company: "SkyBridge Inc",
    email: "priya@skybridge.com",
    campaignId: "c2",
    status: "contacted",
    date: "2025-08-02",
  },
  {
    id: "l4",
    name: "Tom Ellison",
    company: "DataPoint Co",
    email: "tom@datapoint.co",
    campaignId: "c1",
    status: "contacted",
    date: "2025-08-05",
  },
  {
    id: "l5",
    name: "Sara Kim",
    company: "Vertex Systems",
    email: "sara@vertex.io",
    campaignId: "c4",
    status: "new",
    date: "2025-08-13",
  },
  {
    id: "l6",
    name: "Lucas Grant",
    company: "PrimeFlow",
    email: "lucas@primeflow.com",
    campaignId: "c4",
    status: "new",
    date: "2025-08-12",
  },
  {
    id: "l7",
    name: "Marcus Delgado",
    company: "Northwind Logistics",
    email: "marcus@northwind.io",
    campaignId: "c5",
    status: "new",
    date: "2025-08-11",
  },
  {
    id: "l8",
    name: "Hannah Okafor",
    company: "Brightline Health",
    email: "hannah@brightline.health",
    campaignId: "c7",
    status: "contacted",
    date: "2025-08-09",
  },
]

const SEED_NOTIFICATIONS: Notification[] = [
  {
    id: "n1",
    type: "stock",
    message:
      "Low stock alert: USB-C Cables (1m) — only 8 units remaining (threshold: 25)",
    read: false,
    date: "2025-08-13T09:22:00",
  },
  {
    id: "n2",
    type: "budget",
    message:
      "Inventory submitted a budget request for $18,500 — Stock Replenishment",
    read: false,
    date: "2025-08-13T08:45:00",
  },
  {
    id: "n3",
    type: "lead",
    message:
      "Sara Kim from Vertex Systems is a new lead from LinkedIn Lead Gen campaign",
    read: false,
    date: "2025-08-13T07:30:00",
  },
  {
    id: "n4",
    type: "budget",
    message: "Marketing budget request of $4,500 was approved by Finance",
    read: true,
    date: "2025-07-25T14:10:00",
  },
  {
    id: "n5",
    type: "system",
    message: "Q2 Financial Report is ready for review in Accounting",
    read: true,
    date: "2025-07-20T10:00:00",
  },
  {
    id: "n6",
    type: "lead",
    message: "Marcus Delgado from Northwind Logistics registered via the Automation webinar",
    read: false,
    date: "2025-08-12T16:05:00",
  },
  {
    id: "n7",
    type: "stock",
    message: "Low stock alert: Label Printer Rolls — only 6 rolls remaining (threshold: 12)",
    read: true,
    date: "2025-08-11T11:40:00",
  },
  {
    id: "n8",
    type: "budget",
    message: "Accounting submitted a budget request for $3,200 — Audit Software Renewal",
    read: true,
    date: "2025-08-10T09:15:00",
  },
]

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
  /** Records (date) or clears (null) the purchase of an approved request. */
  setBudgetRequestPurchased: (id: string, date: string | null) => void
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
const SEED_REVISION = 3

/* Records introduced in seed revision 3 (Q4 budget activity). Merged by id
   only, so sessions that deleted older seed records don't get them back. */
const SEED_R3_TRANSACTION_IDS = new Set(["t29", "t30", "t31", "t32"])
const SEED_R3_BUDGET_REQUEST_IDS = new Set(["br9"])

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

/* Like mergeMissing, but places the new (newest-dated) records first. */
function prependMissing<T extends { id: string }>(saved: T[], seed: T[]): T[] {
  const ids = new Set(saved.map((item) => item.id))
  return [...seed.filter((item) => !ids.has(item.id)), ...saved]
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
    const listOr = <T,>(list: T[] | undefined, fallback: T[]) =>
      Array.isArray(list) ? list : fallback
    if ((value.seedRevision ?? 1) < 2) {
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
    }
    if ((value.seedRevision ?? 1) < 3) {
      value.transactions = prependMissing(
        listOr(value.transactions, []),
        seed.transactions.filter((t) => SEED_R3_TRANSACTION_IDS.has(t.id)),
      )
      value.budgetRequests = prependMissing(
        listOr(value.budgetRequests, []),
        seed.budgetRequests.filter((r) => SEED_R3_BUDGET_REQUEST_IDS.has(r.id)),
      )
    }
    value.seedRevision = SEED_REVISION
    return {
      ...seed,
      ...value,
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

  const setBudgetRequestPurchased = (id: string, date: string | null) => {
    setBudgetRequests((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, purchasedDate: date ?? undefined } : r,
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
      case "purchase":
        setBudgetRequests((prev) => replaceOrInsert(prev, action.snapshot))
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
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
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
        notifications,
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
