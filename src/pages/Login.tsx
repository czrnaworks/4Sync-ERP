import { FormEvent, useState } from "react"
import {
  ArrowRight,
  Boxes,
  CircleDollarSign,
  Megaphone,
  ReceiptText,
  ShieldCheck,
} from "lucide-react"
import Button from "../components/ui/Button"
import BrandLogo from "../components/ui/BrandLogo"
import Input from "../components/ui/Input"
import InlineMessage from "../components/ui/InlineMessage"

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
  onLogin: (email: string, password: string) => Promise<void>
}

export default function Login({ onLogin }: LoginProps) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setIsSubmitting(true)
    try {
      await onLogin(email.trim(), password)
    } catch (loginError) {
      setError(
        loginError instanceof Error ? loginError.message : "Unable to sign in.",
      )
    } finally {
      setIsSubmitting(false)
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

              {error && (
                <div className="mb-4">
                  <InlineMessage tone="danger">{error}</InlineMessage>
                </div>
              )}

              <form className="flex flex-col gap-3 md:gap-4" onSubmit={submit}>
                <Input
                  label="Email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  placeholder="name@company.com"
                  required
                  disabled={isSubmitting}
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
                  disabled={isSubmitting}
                  className="login-input"
                />
                <Button
                  type="submit"
                  size="lg"
                  disabled={isSubmitting}
                  className="login-submit w-full justify-between px-4 md:mt-2"
                >
                  <span>{isSubmitting ? "Signing in..." : "Enter workspace"}</span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[color-mix(in_srgb,var(--page-accent-contrast)_12%,transparent)]">
                    <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                  </span>
                </Button>
              </form>
            </div>

            {/* Group 3 — access footer */}
            <div className="login-footer">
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