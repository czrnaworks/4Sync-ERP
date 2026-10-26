import {
  useState,
  useRef,
  useEffect,
  useMemo,
  useCallback,
  ReactNode,
} from "react"
import { Download, Menu, Moon, Sun, X } from "lucide-react"
import { useApp } from "../../context/AppContext"
import { formatDate } from "../../lib/date"
import { SOURCE_ARCHIVE_NAME, SOURCE_ARCHIVE_URL } from "../../lib/sourceArchive"
import useIsMobile from "../../hooks/useIsMobile"
import BrandLogo from "../ui/BrandLogo"
import MobileNavMenu from "./MobileNavMenu"
import NotificationPanel from "./NotificationPanel"

type PageTitle = {
  label: string
  sub: string
}

const PAGE_TITLES: Record<string, PageTitle> = {
  Overview: { label: "Overview", sub: "All departments at a glance" },
  Finance: { label: "Finance", sub: "Transactions & budget management" },
  Inventory: { label: "Inventory", sub: "Stock items & movement tracking" },
  Marketing: { label: "Marketing", sub: "Campaigns & lead management" },
  Accounting: { label: "Accounting", sub: "Reports & consolidated records" },
  Settings: { label: "Profile Settings", sub: "Manage your account" },
}

const ALL_PAGES = [
  {
    id: "Overview",
    label: "Overview",
    sub: "All departments at a glance",
    icon: "grid",
  },
  {
    id: "Finance",
    label: "Finance",
    sub: "Transactions & budget management",
    icon: "dollar",
  },
  {
    id: "Inventory",
    label: "Inventory",
    sub: "Stock items & movement tracking",
    icon: "box",
  },
  {
    id: "Marketing",
    label: "Marketing",
    sub: "Campaigns & lead management",
    icon: "megaphone",
  },
  {
    id: "Accounting",
    label: "Accounting",
    sub: "Reports & consolidated records",
    icon: "chart",
  },
  {
    id: "Settings",
    label: "Settings",
    sub: "Manage your account",
    icon: "cog",
  },
]

type SearchResult = {
  key: string
  category: "Page" | "Transaction" | "Stock Item" | "Campaign" | "Budget Request" | "Lead"
  label: string
  sub: string
  page: string
  meta?: string
}

const PAGE_ICONS: Record<string, ReactNode> = {
  grid: (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      className="w-3.5 h-3.5"
    >
      <rect x="1" y="1" width="6" height="6" rx="1.2" />
      <rect x="9" y="1" width="6" height="6" rx="1.2" />
      <rect x="1" y="9" width="6" height="6" rx="1.2" />
      <rect x="9" y="9" width="6" height="6" rx="1.2" />
    </svg>
  ),
  dollar: (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      className="w-3.5 h-3.5"
    >
      <circle cx="8" cy="8" r="6.5" />
      <path d="M8 4v8M6 6h3a1.5 1.5 0 0 1 0 3H7a1.5 1.5 0 0 0 0 3h3" />
    </svg>
  ),
  box: (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      className="w-3.5 h-3.5"
    >
      <path d="M2 5.5l6-3 6 3M2 5.5v5l6 3 6-3v-5M2 5.5L8 8.5l6-3M8 8.5v5" />
    </svg>
  ),
  megaphone: (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      className="w-3.5 h-3.5"
    >
      <path d="M3 6v4h2l5 3V3L5 6H3z" />
      <path d="M13 5a3 3 0 0 1 0 6" />
    </svg>
  ),
  chart: (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      className="w-3.5 h-3.5"
    >
      <rect x="1" y="1" width="14" height="14" rx="2" />
      <path d="M4 10l2.5-3 2.5 2 3-4" />
    </svg>
  ),
  cog: (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      className="w-3.5 h-3.5"
    >
      <circle cx="8" cy="8" r="2.5" />
      <path d="M8 1v2M8 13v2M1 8h2M13 8h2M3.1 3.1l1.4 1.4M11.5 11.5l1.4 1.4M11.5 4.5l1.4-1.4M3.1 12.9l1.4-1.4" />
    </svg>
  ),
}

const CATEGORY_ORDER: SearchResult["category"][] = [
  "Page",
  "Transaction",
  "Stock Item",
  "Campaign",
  "Budget Request",
  "Lead",
]

const CATEGORY_COLOR: Record<SearchResult["category"], string> = {
  Page: "var(--primary)",
  Transaction: "var(--success)",
  "Stock Item": "var(--info)",
  Campaign: "var(--danger)",
  "Budget Request": "var(--warning)",
  Lead: "var(--purple)",
}

function fmtMoney(n: number) {
  if (n >= 1000000) return "$" + (n / 1000000).toFixed(1) + "M"
  if (n >= 1000) return "$" + (n / 1000).toFixed(0) + "k"
  return "$" + n
}

export default function Header({ onSignOut }: { onSignOut: () => void }) {
  const {
    notifications,
    activePage,
    setActivePage,
    transactions,
    stockItems,
    campaigns,
    budgetRequests,
    leads,
    theme,
    toggleTheme,
  } = useApp()

  const [showNotif, setShowNotif] = useState(false)
  const [searchVal, setSearchVal] = useState("")
  const [open, setOpen] = useState(false)
  const [activeIdx, setActiveIdx] = useState(-1)
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const isMobile = useIsMobile()
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const bellRef = useRef<HTMLButtonElement>(null)
  const mobileInputRef = useRef<HTMLInputElement>(null)

  const inputRef = useRef<HTMLInputElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const unread = notifications.filter((n) => !n.read).length
  const page = PAGE_TITLES[activePage] || { label: activePage, sub: "" }

  useEffect(() => {
    if (!isMobile) setMobileMenuOpen(false)
  }, [isMobile])

  function closeMobileMenu() {
    setMobileMenuOpen(false)
    menuButtonRef.current?.focus()
  }

  const closeNotifications = useCallback((restoreFocus?: boolean) => {
    setShowNotif(false)
    if (restoreFocus) bellRef.current?.focus()
  }, [])

  /* Header dropdowns are mutually exclusive: any header action first
     closes whichever panel is open, then performs its own action. */
  function closeHeaderDropdowns() {
    setShowNotif(false)
    setMobileMenuOpen(false)
  }

  /* ── Build results ─────────────────────────────────────────────── */
  const results: SearchResult[] = useMemo(() => {
    const q = searchVal.trim().toLowerCase()

    if (!q) {
      /* Suggested: all pages + up to 3 low-stock items */
      const suggestions: SearchResult[] = ALL_PAGES.map((p) => ({
        key: "page-" + p.id,
        category: "Page" as const,
        label: p.label,
        sub: p.sub,
        page: p.id,
      }))
      const low = stockItems.filter((s) => s.quantity < s.threshold).slice(0, 3)
      low.forEach((s) =>
        suggestions.push({
          key: "stock-" + s.id,
          category: "Stock Item",
          label: s.name,
          sub: `Low stock · ${s.quantity} ${s.unit} remaining`,
          page: "Inventory",
          meta: "LOW",
        }),
      )
      return suggestions
    }

    const hits: SearchResult[] = []

    /* Pages */
    ALL_PAGES.forEach((p) => {
      if (
        p.label.toLowerCase().includes(q) ||
        p.sub.toLowerCase().includes(q)
      ) {
        hits.push({
          key: "page-" + p.id,
          category: "Page",
          label: p.label,
          sub: p.sub,
          page: p.id,
        })
      }
    })

    /* Transactions */
    transactions.forEach((t) => {
      if (
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q) ||
        t.type.toLowerCase().includes(q)
      ) {
        hits.push({
          key: "tx-" + t.id,
          category: "Transaction",
          label: t.description,
          sub: `${
            t.type === "income" ? "+" : "-"
          }${fmtMoney(t.amount)} · ${t.department} · ${formatDate(t.date)}`,
          page: "Finance",
          meta: t.type,
        })
      }
    })

    /* Stock items */
    stockItems.forEach((s) => {
      if (
        s.name.toLowerCase().includes(q) ||
        s.sku.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      ) {
        const low = s.quantity < s.threshold
        hits.push({
          key: "stock-" + s.id,
          category: "Stock Item",
          label: s.name,
          sub: `${s.sku} · ${s.quantity} ${s.unit} in stock · ${s.category}`,
          page: "Inventory",
          meta: low ? "LOW" : undefined,
        })
      }
    })

    /* Campaigns */
    campaigns.forEach((c) => {
      if (
        c.name.toLowerCase().includes(q) ||
        c.channel.toLowerCase().includes(q) ||
        c.status.toLowerCase().includes(q)
      ) {
        hits.push({
          key: "camp-" + c.id,
          category: "Campaign",
          label: c.name,
          sub: `${c.channel} · ${c.status} · ${fmtMoney(c.budget)} budget`,
          page: "Marketing",
          meta: c.status,
        })
      }
    })

    /* Budget requests */
    budgetRequests.forEach((r) => {
      if (
        r.purpose.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.fromDept.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q)
      ) {
        hits.push({
          key: "br-" + r.id,
          category: "Budget Request",
          label: r.purpose,
          sub: `${r.fromDept} · ${fmtMoney(r.amount)} · ${r.status}`,
          page: "Finance",
          meta: r.status,
        })
      }
    })

    /* Leads */
    leads.forEach((l) => {
      if (
        l.name.toLowerCase().includes(q) ||
        l.company.toLowerCase().includes(q) ||
        l.status.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q)
      ) {
        hits.push({
          key: "lead-" + l.id,
          category: "Lead",
          label: l.name,
          sub: `${l.company} · ${l.status}${
            l.dealValue ? " · " + fmtMoney(l.dealValue) : ""
          }`,
          page: "Marketing",
          meta: l.status,
        })
      }
    })

    return hits.slice(0, 12)
  }, [searchVal, transactions, stockItems, campaigns, budgetRequests, leads])

  /* Group by category preserving order */
  const grouped = CATEGORY_ORDER.reduce<Record<string, SearchResult[]>>(
    (acc, cat) => {
      const items = results.filter((r) => r.category === cat)
      if (items.length) acc[cat] = items
      return acc
    },
    {},
  )

  const flatList = CATEGORY_ORDER.flatMap((c) => grouped[c] ?? [])

  /* ── Keyboard nav ──────────────────────────────────────────────── */
  function handleKey(e: React.KeyboardEvent) {
    if (!open) return
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setActiveIdx((i) => Math.min(i + 1, flatList.length - 1))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setActiveIdx((i) => Math.max(i - 1, 0))
    } else if (e.key === "Enter" && activeIdx >= 0) {
      e.preventDefault()
      navigate(flatList[activeIdx])
    } else if (e.key === "Escape") {
      setOpen(false)
      inputRef.current?.blur()
    }
  }

  function navigate(r: SearchResult) {
    setActivePage(r.page)
    setSearchVal("")
    setOpen(false)
    setActiveIdx(-1)
  }

  /* Close on outside click */
  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(e.target as Node)
      ) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", onDown)
    return () => document.removeEventListener("mousedown", onDown)
  }, [])

  const isEmpty = searchVal.trim() === ""

  /* Shared dropdown body — used by both desktop and mobile */
  function buildDropdownContent() {
    return (
      <>
        <div
          className="px-3 py-2 flex items-center justify-between"
          style={{ borderBottom: "1px solid var(--border)" }}
        >
          <span
            className="text-[10px] font-semibold tracking-widest uppercase"
            style={{ color: "var(--text-muted)" }}
          >
            {isEmpty
              ? "Suggested"
              : `${flatList.length} result${flatList.length !== 1 ? "s" : ""}`}
          </span>
          <span
            className="text-[10px] font-medium tracking-wide hidden sm:inline"
            style={{ color: "var(--text-muted)" }}
          >
            ↑↓ navigate · ↵ go · esc close
          </span>
        </div>

        {flatList.length === 0 && !isEmpty && (
          <div className="px-4 py-6 text-center">
            <p
              className="text-[13px]"
              style={{ color: "var(--text-secondary)" }}
            >
              No results for{" "}
              <span className="text-[var(--text)] font-medium">
                "{searchVal}"
              </span>
            </p>
            <p
              className="text-[11px] mt-1"
              style={{ color: "var(--text-muted)" }}
            >
              Try a transaction name, SKU, campaign, or department
            </p>
          </div>
        )}

        <div
          style={{ maxHeight: 340, overflowY: "auto" }}
          className="table-scroll"
        >
          {CATEGORY_ORDER.map((cat) => {
            const items = grouped[cat]
            if (!items) return null
            return (
              <div key={cat}>
                <div
                  className="px-3 py-1.5 text-[10px] font-semibold tracking-widest uppercase flex items-center gap-2"
                  style={{
                    color: "var(--text-muted)",
                    borderBottom: "1px solid var(--border)",
                  }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                    style={{ background: CATEGORY_COLOR[cat] }}
                  />
                  {cat}
                </div>
                {items.map((r) => {
                  const globalIdx = flatList.indexOf(r)
                  const isActive = activeIdx === globalIdx
                  return (
                    <button
                      key={r.key}
                      onMouseDown={(e) => {
                        e.preventDefault()
                        navigate(r)
                      }}
                      onMouseEnter={() => setActiveIdx(globalIdx)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors"
                      style={{
                        background: isActive
                          ? "var(--surface-raised)"
                          : "transparent",
                        borderLeft: isActive
                          ? "2px solid var(--primary)"
                          : "2px solid transparent",
                      }}
                    >
                      <span
                        className="w-7 h-7 rounded-[8px] flex items-center justify-center flex-shrink-0"
                        style={{
                          background: `color-mix(in srgb, ${CATEGORY_COLOR[cat]} 14%, transparent)`,
                          color: CATEGORY_COLOR[cat],
                        }}
                      >
                        {cat === "Page" ? (
                          (PAGE_ICONS[
                            ALL_PAGES.find((p) => p.label === r.label)?.icon ??
                              "grid"
                          ] ?? PAGE_ICONS.grid)
                        ) : (
                          <svg
                            viewBox="0 0 16 16"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            className="w-3.5 h-3.5"
                          >
                            {cat === "Transaction" && (
                              <>
                                <path d="M2 5h12M2 11h12M6 2l-3 3 3 3M10 14l3-3-3-3" />
                              </>
                            )}
                            {cat === "Stock Item" && (
                              <>
                                <path d="M2 5.5l6-3 6 3v5l-6 3-6-3v-5z" />
                                <path d="M8 8.5v5M2 5.5l6 3 6-3" />
                              </>
                            )}
                            {cat === "Campaign" && (
                              <>
                                <path d="M3 6v4h2l5 3V3L5 6H3z" />
                                <path d="M13 5a3 3 0 0 1 0 6" />
                              </>
                            )}
                            {cat === "Budget Request" && (
                              <>
                                <rect
                                  x="2"
                                  y="3"
                                  width="12"
                                  height="10"
                                  rx="1.5"
                                />
                                <path d="M8 6v4M6 8h4" />
                              </>
                            )}
                            {cat === "Lead" && (
                              <>
                                <circle cx="8" cy="6" r="3" />
                                <path d="M2 14c0-3 2.7-5 6-5s6 2 6 5" />
                              </>
                            )}
                          </svg>
                        )}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-medium text-[var(--text)] truncate leading-snug">
                          {r.label}
                        </p>
                        <p
                          className="text-[11px] truncate mt-0.5"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {r.sub}
                        </p>
                      </div>
                      {r.meta && (
                        <span
                          className="flex-shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full"
                          style={
                            r.meta === "LOW" || r.meta === "pending"
                              ? {
                                  background: "var(--warning-bg)",
                                  color: "var(--warning)",
                                }
                              : r.meta === "income" ||
                                  r.meta === "active" ||
                                  r.meta === "approved" ||
                                  r.meta === "converted"
                                ? {
                                    background: "var(--success-bg)",
                                    color: "var(--success)",
                                  }
                                : r.meta === "expense" || r.meta === "rejected"
                                  ? {
                                      background: "var(--danger-bg)",
                                      color: "var(--danger)",
                                    }
                                  : {
                                      background: "var(--info-bg)",
                                      color: "var(--info)",
                                    }
                          }
                        >
                          {r.meta.charAt(0).toUpperCase() + r.meta.slice(1)}
                        </span>
                      )}
                      <svg
                        viewBox="0 0 12 12"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="w-3 h-3 flex-shrink-0 transition-opacity"
                        style={{
                          color: "var(--text-muted)",
                          opacity: isActive ? 1 : 0,
                        }}
                      >
                        <path d="M3 6h6M7 4l2 2-2 2" />
                      </svg>
                    </button>
                  )
                })}
              </div>
            )
          })}
        </div>

        <div
          className="px-3 py-2 flex items-center gap-1.5 text-[11px]"
          style={{
            borderTop: "1px solid var(--border)",
            color: "var(--text-muted)",
          }}
        >
          <svg
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            className="w-3 h-3 flex-shrink-0"
          >
            <circle cx="8" cy="8" r="6.5" />
            <path d="M8 7v4M8 5.5v.5" />
          </svg>
          Search across transactions, stock, campaigns, budget requests, and
          leads
        </div>
      </>
    )
  }

  /* Focus mobile search input when it opens */
  useEffect(() => {
    if (mobileSearchOpen) {
      setTimeout(() => mobileInputRef.current?.focus(), 60)
    } else {
      setOpen(false)
    }
  }, [mobileSearchOpen])

  return (
    <header className="app-header flex flex-col flex-shrink-0 relative z-[100] border-b border-[var(--border)]">
      {/* ── Main bar ─────────────────────────── */}
      <div className="app-header-bar app-header-main h-14 flex min-w-0 items-center gap-2 sm:gap-4">
        {/* Mobile brand — the header becomes the top navigation bar */}
        <BrandLogo decorative className="h-8 w-8 flex-none md:hidden" />

        {/* Title */}
        <div key={activePage} className="fade-down flex-1 sm:flex-none min-w-0">
          <h1 className="page-title text-[15px] sm:text-[16px] font-semibold text-[var(--text)] leading-[22px] tracking-tight truncate">
            {page.label}
          </h1>
        </div>

        {/* Desktop Search */}
        <div className="flex-1 flex justify-center px-4 hidden sm:flex">
          <div
            className="relative w-full transition-all duration-200"
            style={{ maxWidth: open ? 420 : 280 }}
          >
            {/* Input */}
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none"
              style={{ color: "var(--text-muted)" }}
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              ref={inputRef}
              type="text"
              value={searchVal}
              onChange={(e) => {
                setSearchVal(e.target.value)
                setActiveIdx(-1)
              }}
              onFocus={() => {
                closeHeaderDropdowns()
                setOpen(true)
              }}
              onKeyDown={handleKey}
              data-header-action
              role="combobox"
              aria-expanded={open}
              aria-label="Search the dashboard"
              aria-autocomplete="list"
              placeholder="Search transactions, stock, campaigns…"
              className="w-full pl-9 pr-3 py-1.5 text-[13px] rounded-[8px] outline-none transition-all duration-200 bg-[var(--surface-raised)] border border-[var(--border)] text-[var(--text)] focus:border-[var(--primary)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--primary)_18%,transparent)]"
            />
            {searchVal && (
              <button
                onMouseDown={(e) => {
                  e.preventDefault()
                  setSearchVal("")
                  setActiveIdx(-1)
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-secondary)] text-base leading-none"
              >
                ×
              </button>
            )}

            {/* Dropdown */}
            {open && (
              <div
                ref={dropdownRef}
                role="listbox"
                className="absolute top-[calc(100%+6px)] left-0 right-0 rounded-[12px] overflow-hidden pop-in bg-[var(--surface)] border border-[var(--border)] shadow-[var(--shadow-lg)] z-50"
              >
                {buildDropdownContent()}
              </div>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
          <a
            href={SOURCE_ARCHIVE_URL}
            download={SOURCE_ARCHIVE_NAME}
            data-header-action
            onClick={closeHeaderDropdowns}
            aria-label="Download project source (ZIP)"
            title="Download project source (ZIP)"
            className="inline-flex p-2 rounded-[8px] bg-[var(--surface-raised)] border border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text)] hover:border-[var(--border-strong)] transition-colors"
          >
            <Download aria-hidden="true" className="w-[17px] h-[17px]" />
          </a>
          <button
            type="button"
            data-header-action
            onClick={(e) => {
              e.stopPropagation()
              closeHeaderDropdowns()
              toggleTheme()
            }}
            aria-label={`Switch to ${
              theme === "dark" ? "light" : "dark"
            } theme`}
            aria-pressed={theme === "dark"}
            title={`Use ${theme === "dark" ? "light" : "dark"} theme`}
            className="hidden md:inline-flex p-2 rounded-[8px] bg-[var(--surface-raised)] border border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text)] hover:border-[var(--border-strong)] transition-colors"
          >
            {theme === "dark" ? (
              <Sun className="w-[17px] h-[17px]" />
            ) : (
              <Moon className="w-[17px] h-[17px]" />
            )}
          </button>
          {/* Mobile search toggle */}
          <button
            type="button"
            data-header-action
            className="sm:hidden p-2 rounded-[8px] transition-colors"
            style={{
              background: mobileSearchOpen
                ? "var(--surface-raised)"
                : "transparent",
              border: `1px solid ${
                mobileSearchOpen
                  ? "color-mix(in srgb, var(--primary) 45%, transparent)"
                  : "transparent"
              }`,
              color: mobileSearchOpen
                ? "var(--primary)"
                : "var(--text-secondary)",
            }}
            onClick={(e) => {
              e.stopPropagation()
              closeHeaderDropdowns()
              setMobileSearchOpen((v) => !v)
            }}
            title="Search"
            aria-label="Search"
            aria-expanded={mobileSearchOpen}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-[17px] h-[17px]"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </button>

          <button
            ref={bellRef}
            type="button"
            data-header-action
            onClick={(e) => {
              e.stopPropagation()
              setMobileMenuOpen(false)
              setMobileSearchOpen(false)
              setOpen(false)
              setShowNotif((prev) => !prev)
            }}
            className="relative p-2 rounded-[8px] transition-colors"
            style={{
              background: "var(--surface-raised)",
              border: "1px solid var(--border)",
              color: "var(--text-secondary)",
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = "var(--text)")}
            onMouseLeave={(e) =>
              (e.currentTarget.style.color = "var(--text-secondary)")
            }
            title="Notifications"
            aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
            aria-expanded={showNotif}
            aria-controls="notification-panel"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-[17px] h-[17px]"
            >
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
            {unread > 0 && (
              <span
                className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 text-[9px] font-bold rounded-full flex items-center justify-center"
                style={{
                  background: "var(--primary)",
                  color: "var(--primary-dark)",
                }}
              >
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </button>

          {/* Mobile hamburger — sits to the right of notifications */}
          <button
            ref={menuButtonRef}
            type="button"
            data-header-action
            className="md:hidden p-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface-raised)] text-[var(--text-secondary)] hover:text-[var(--text)] transition-colors"
            onClick={(e) => {
              e.stopPropagation()
              setShowNotif(false)
              setMobileSearchOpen(false)
              setOpen(false)
              setMobileMenuOpen((prev) => !prev)
            }}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation-menu"
          >
            {mobileMenuOpen ? (
              <X aria-hidden="true" className="w-[17px] h-[17px]" />
            ) : (
              <Menu aria-hidden="true" className="w-[17px] h-[17px]" />
            )}
          </button>
        </div>
      </div>
      {/* end main bar */}

      {showNotif && (
        <NotificationPanel
          id="notification-panel"
          onClose={closeNotifications}
        />
      )}

      {isMobile && mobileMenuOpen && (
        <MobileNavMenu
          id="mobile-navigation-menu"
          onClose={closeMobileMenu}
          onSignOut={onSignOut}
        />
      )}

      {/* ── Mobile search row ─────────────────── */}
      {mobileSearchOpen && (
        <div
          className="app-header-bar sm:hidden pt-2 pb-2 relative"
          style={{ borderTop: "1px solid var(--border)" }}
        >
          <div className="relative">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none"
              style={{ color: "var(--text-muted)" }}
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              ref={mobileInputRef}
              type="text"
              value={searchVal}
              onChange={(e) => {
                setSearchVal(e.target.value)
                setActiveIdx(-1)
                setOpen(true)
              }}
              onFocus={() => setOpen(true)}
              onKeyDown={handleKey}
              role="combobox"
              aria-expanded={open}
              aria-label="Search the dashboard"
              aria-autocomplete="list"
              placeholder="Search transactions, stock, campaigns…"
              className="w-full pl-9 pr-8 py-2 text-[13px] rounded-[8px] outline-none bg-[var(--surface-raised)] border border-[var(--primary)] text-[var(--text)] ring-2 ring-[color-mix(in_srgb,var(--primary)_18%,transparent)]"
            />
            {searchVal && (
              <button
                onMouseDown={(e) => {
                  e.preventDefault()
                  setSearchVal("")
                  setActiveIdx(-1)
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-secondary)] text-base leading-none"
              >
                ×
              </button>
            )}

            {/* Mobile dropdown */}
            {open && (
              <div
                ref={dropdownRef}
                role="listbox"
                className="absolute top-[calc(100%+6px)] left-0 right-0 rounded-[12px] scroll-slim overflow-y-auto pop-in bg-[var(--surface)] border border-[var(--border)] shadow-[var(--shadow-lg)] z-50 max-h-[60vh]"
              >
                {buildDropdownContent()}
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
