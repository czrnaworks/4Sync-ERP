import { ArrowLeft, X } from "lucide-react"
import { useApp } from "../../context/AppContext"

const PAGE_LABELS: Record<string, string> = { Settings: "Settings" }

/* Compact pill shown on the destination of a cross-page jump. Matches the
   redirect's section, or renders page-level when `section` is omitted. */
export default function RedirectBar({ section }: { section?: string }) {
  const { redirect, setRedirect, setActivePage, activePage } = useApp()
  if (!redirect || redirect.page !== activePage || redirect.section !== section) {
    return null
  }
  const canGoBack = redirect.from !== redirect.page
  if (!canGoBack && !redirect.recordId) return null
  const fromLabel = PAGE_LABELS[redirect.from] ?? redirect.from

  return (
    <div className="redirect-bar" role="navigation" aria-label="Return navigation">
      {canGoBack && (
        <button
          type="button"
          className="redirect-pill"
          onClick={() => {
            setRedirect(null)
            setActivePage(redirect.from)
          }}
        >
          <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
          Back to {fromLabel}
        </button>
      )}
      {redirect.recordId && (
        <button
          type="button"
          className="redirect-pill redirect-pill--quiet"
          onClick={() => setRedirect(null)}
        >
          Clear highlight
        </button>
      )}
      <button
        type="button"
        className="redirect-dismiss"
        aria-label="Dismiss return navigation"
        onClick={() => setRedirect(null)}
      >
        <X aria-hidden="true" className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}
