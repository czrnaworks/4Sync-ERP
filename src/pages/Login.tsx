import { FormEvent, useEffect, useRef, useState } from "react"
import {
  ArrowRight,
  Boxes,
  Check,
  ChevronDown,
  CircleDollarSign,
  Download,
  Megaphone,
  ReceiptText,
  ShieldCheck,
} from "lucide-react"
import { Role, User } from "../context/AppContext"
import { SOURCE_ARCHIVE_NAME, SOURCE_ARCHIVE_URL } from "../lib/sourceArchive"
import Button from "../components/ui/Button"
import BrandLogo from "../components/ui/BrandLogo"
import InlineMessage from "../components/ui/InlineMessage"
import Input from "../components/ui/Input"

const ROLE_LABELS: Record<Role, string> = {
  admin: "Administrator",
  finance_staff: "Finance",
  inventory_staff: "Inventory",
  marketing_staff: "Marketing",
  accounting_staff: "Accounting",
}

const ROLE_CODES: Record<Role, string> = {
  admin: "AD",
  finance_staff: "FN",
  inventory_staff: "IN",
  marketing_staff: "MK",
  accounting_staff: "AC",
}

const DEMO_PASSWORDS: Record<Role, string> = {
  admin: "admin123",
  finance_staff: "finance123",
  inventory_staff: "inventory123",
  marketing_staff: "marketing123",
  accounting_staff: "accounting123",
}

/* Sign in with either the username or the email address. */
function matchesLogin(user: User, value: string) {
  const typed = value.trim().toLowerCase()
  return (
    (user.username ?? "").toLowerCase() === typed ||
    (user.email ?? "").toLowerCase() === typed
  )
}

const SYSTEM_NODES = [
  {
    label: "Finance",
    className: "login-node--finance",
    icon: CircleDollarSign,
  },
  { label: "Inventory", className: "login-node--inventory", icon: Boxes },
  { label: "Marketing", className: "login-node--marketing", icon: Megaphone },
  {
    label: "Accounting",
    className: "login-node--accounting",
    icon: ReceiptText,
  },
]

/* Concentric system map: full size behind the desktop story panel, and a
   compact atmospheric copy in the mobile top-right corner. */
function OrbitMap({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`login-map ${compact ? "login-map--compact md:hidden" : ""}`}
      aria-hidden="true"
    >
      <div className="login-map-ring login-map-ring--outer" />
      <div className="login-map-ring login-map-ring--inner" />
      <div className="login-core">
        <BrandLogo
          decorative
          className={compact ? "h-7 w-7" : "h-12 w-12"}
        />
        <span className="mt-2 text-[9px] font-bold uppercase tracking-[0.18em] text-(--text-secondary)">
          Core
        </span>
      </div>
      {SYSTEM_NODES.map(({ label, className, icon: Icon }) => (
        <div key={label} className={`login-node ${className}`}>
          <Icon aria-hidden="true" className="h-3.5 w-3.5" />
          <span>{label}</span>
        </div>
      ))}
    </div>
  )
}

interface LoginProps {
  users: User[]
  onLogin: (user: User) => void
}

export default function Login({ users, onLogin }: LoginProps) {
  const [identifier, setIdentifier] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [demoOpen, setDemoOpen] = useState(false)
  const demoRef = useRef<HTMLDivElement>(null)
  const selectedUser = users.find((user) => matchesLogin(user, identifier))

  useEffect(() => {
    if (!demoOpen) return

    function closeOnOutsidePointer(event: PointerEvent) {
      if (!demoRef.current?.contains(event.target as Node)) setDemoOpen(false)
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return
      setDemoOpen(false)
      demoRef.current
        ?.querySelector<HTMLButtonElement>(".login-demo-trigger")
        ?.focus()
    }

    document.addEventListener("pointerdown", closeOnOutsidePointer)
    document.addEventListener("keydown", closeOnEscape)
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer)
      document.removeEventListener("keydown", closeOnEscape)
    }
  }, [demoOpen])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const user = users.find((candidate) => matchesLogin(candidate, identifier))

    if (!user || DEMO_PASSWORDS[user.role] !== password) {
      setError("Email or password is incorrect.")
      return
    }

    setError("")
    onLogin(user)
  }

  function fillAccount(user: User) {
    setIdentifier(user.username)
    setPassword(DEMO_PASSWORDS[user.role])
    setError("")
  }

  function selectDemoAccount(userId: string) {
    const user = users.find((candidate) => candidate.id === userId)
    if (user) {
      fillAccount(user)
      setDemoOpen(false)
    }
  }

  return (
    <main className="login-shell min-h-full overflow-y-auto">
      <div className="login-frame relative mx-auto min-h-dvh w-full max-w-360">
        <section className="login-story relative hidden min-h-dvh overflow-hidden lg:flex lg:flex-col">
          <div className="relative z-10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <BrandLogo decorative className="h-10 w-10 flex-none" />
              <p className="text-sm font-bold tracking-[-0.04em] text-(--text)">
                4<span className="text-(--primary)">SYNC</span>
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-auto max-w-xl">
            <h1 className="max-w-lg text-[clamp(2.75rem,5vw,5.25rem)] font-semibold leading-[0.98] tracking-[-0.06em] text-(--text)">
              Everything moves in sync.
            </h1>
            <p className="mt-6 max-w-md text-sm leading-7 text-(--text-secondary)">
              One operational layer connecting inventory, capital, campaigns,
              and accounting in real time.
            </p>
          </div>

          <OrbitMap />

          <div className="relative z-10 mt-16 flex items-center gap-8 border-t border-(--border) pt-6">
            <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-(--text-muted)">
              Five teams
            </p>
            <span className="h-3 w-px bg-(--border-strong)" />
            <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-(--text-muted)">
              One source of truth
            </p>
            <span className="h-3 w-px bg-(--border-strong)" />
            <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-(--text-muted)">
              Live control
            </p>
          </div>
        </section>

        <section className="login-access flex min-h-dvh items-center p-4 md:p-8 lg:absolute lg:inset-y-0 lg:right-0 lg:w-[48%] lg:p-10">
          <OrbitMap compact />
          <div className="login-access-card mx-auto w-full max-w-107.5">
            <a
              href={SOURCE_ARCHIVE_URL}
              download={SOURCE_ARCHIVE_NAME}
              className="login-source-banner"
            >
              <span className="login-source-icon" aria-hidden="true">
                <Download className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold leading-5 text-(--text)">
                  Download source code
                </span>
                <span className="block truncate text-[11px] leading-4 text-(--text-muted)">
                  Full project · {SOURCE_ARCHIVE_NAME}
                </span>
              </span>
              <span className="login-source-action" aria-hidden="true">
                ZIP
              </span>
            </a>

            {/* Top bar — tablet only; mobile shows the logo above the form */}
            <div className="login-top hidden items-center justify-between md:mb-10 md:flex lg:hidden">
              <div className="flex items-center gap-3">
                <BrandLogo decorative className="h-10 w-10 flex-none" />
                <p className="text-sm font-bold tracking-[-0.04em] text-(--text)">
                  4<span className="text-(--primary)">SYNC</span>
                </p>
              </div>
            </div>

            {/* Group 2 — centered main form */}
            <div className="login-main">
              <div className="mb-4 md:mb-8">
                <div className="login-brand-row md:hidden">
                  <BrandLogo decorative className="h-9 w-9 flex-none" />
                  <p className="text-base font-bold tracking-[-0.04em] text-(--text)">
                    4<span className="text-(--primary)">SYNC</span>
                  </p>
                </div>
                <h2 className="text-[26px] font-semibold leading-8 tracking-[-0.045em] text-(--text) md:text-3xl">
                  Welcome back.
                </h2>
                <p className="mt-1.5 text-sm leading-6 text-(--text-secondary) md:mt-2">
                  Enter your credentials to access the operations workspace.
                </p>
              </div>

              <form className="flex flex-col gap-3 md:gap-4" onSubmit={submit}>
                {error && <InlineMessage tone="danger">{error}</InlineMessage>}
                <Input
                  label="Username or email"
                  type="text"
                  value={identifier}
                  onChange={(event) => setIdentifier(event.target.value)}
                  autoComplete="username"
                  placeholder="username or name@4sync.io"
                  required
                  className="login-input"
                />
                <Input
                  label="Password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  required
                  className="login-input"
                />
                <Button
                  type="submit"
                  size="lg"
                  className="login-submit w-full justify-between px-4 md:mt-2"
                >
                  <span>Enter workspace</span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[color-mix(in_srgb,var(--page-accent-contrast)_12%,transparent)]">
                    <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                  </span>
                </Button>
              </form>
            </div>

            {/* Group 3 — demo access footer */}
            <div className="login-footer">
              <div className="my-8 hidden items-center gap-2 md:flex">
                <span className="h-px flex-1 bg-(--border)" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-(--text-muted)">
                  Demo access
                </span>
                <span className="h-px flex-1 bg-(--border)" />
              </div>

              <div ref={demoRef} className="login-demo relative">
                <div className="mb-2 hidden items-end justify-between gap-2 md:flex">
                  <p
                    id="demo-workspace-label"
                    className="text-xs font-semibold tracking-wide text-(--text-secondary)"
                  >
                    Demo workspace
                  </p>
                  <p
                    id="demo-workspace-help"
                    className="text-right text-[11px] text-(--text-muted)"
                  >
                    Autofills credentials
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="login-demo-trigger w-full justify-between gap-2 px-2"
                  aria-expanded={demoOpen}
                  aria-controls="demo-account-options"
                  aria-labelledby="demo-workspace-label demo-workspace-value"
                  aria-describedby="demo-workspace-help"
                  onClick={() => setDemoOpen((open) => !open)}
                >
                  <span
                    id="demo-workspace-value"
                    className="flex min-w-0 items-center gap-2 text-left"
                  >
                    <span
                      className="login-role-code login-demo-badge flex h-8 w-8 flex-none items-center justify-center rounded-md font-mono text-[10px] font-bold tracking-[0.08em]"
                      data-role={selectedUser?.role}
                    >
                      {selectedUser ? ROLE_CODES[selectedUser.role] : "4S"}
                    </span>
                    {/* Mobile: single-line pill label */}
                    <span className="min-w-0 truncate text-[13px] md:hidden">
                      <span className="font-normal text-(--text-muted)">
                        Demo role:{" "}
                      </span>
                      <span className="font-semibold text-(--text)">
                        {selectedUser
                          ? ROLE_LABELS[selectedUser.role]
                          : "Choose a role"}
                      </span>
                      <span className="font-normal text-(--text-muted)">
                        {selectedUser
                          ? ` (${selectedUser.name})`
                          : ` (${users.length} previews)`}
                      </span>
                    </span>
                    <span className="hidden min-w-0 md:block">
                      <span className="block truncate text-sm font-semibold">
                        {selectedUser
                          ? ROLE_LABELS[selectedUser.role]
                          : "Choose a role"}
                      </span>
                      <span className="mt-1 block truncate text-[11px] font-normal text-(--text-muted)">
                        {selectedUser ? selectedUser.name : "Five role previews"}
                      </span>
                    </span>
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-4 w-4 flex-none text-(--text-muted) transition-transform duration-200 ${
                      demoOpen ? "rotate-180" : ""
                    }`}
                  />
                </Button>

                <div
                  id="demo-account-options"
                  className="login-demo-popover"
                  data-open={demoOpen}
                  aria-hidden={!demoOpen}
                >
                  <div className="login-demo-options grid grid-cols-2 gap-1">
                    {users.map((user) => {
                      const isSelected = selectedUser?.id === user.id
                      return (
                        <Button
                          key={user.id}
                          type="button"
                          variant="ghost"
                          className="login-demo-option group min-w-0 justify-start p-2"
                          aria-pressed={isSelected}
                          tabIndex={demoOpen ? undefined : -1}
                          onClick={() => selectDemoAccount(user.id)}
                        >
                          <span
                            className="login-role-code flex h-8 w-8 flex-none items-center justify-center rounded-md font-mono text-[10px] font-bold tracking-[0.08em]"
                            data-role={user.role}
                          >
                            {ROLE_CODES[user.role]}
                          </span>
                          <span className="min-w-0 flex-1 text-left">
                            <span className="block truncate text-xs font-semibold text-(--text)">
                              {ROLE_LABELS[user.role]}
                            </span>
                            <span className="mt-1 block truncate text-[11px] font-normal text-(--text-muted)">
                              {user.name}
                            </span>
                          </span>
                          {isSelected && (
                            <Check
                              aria-hidden="true"
                              className="h-3.5 w-3.5 flex-none text-(--primary)"
                            />
                          )}
                        </Button>
                      )
                    })}
                  </div>
                </div>
              </div>

              <p className="mt-2.5 flex items-center justify-center gap-2 text-center text-[11px] text-(--text-muted) md:mt-6">
                <ShieldCheck aria-hidden="true" className="h-4 w-4" />
                Protected access · Role-based permissions
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}