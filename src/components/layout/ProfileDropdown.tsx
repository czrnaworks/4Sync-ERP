import { useEffect } from "react"
import { createPortal } from "react-dom"
import { useAuthenticatedApp } from "../../context/AppContext"
import Avatar from "../ui/Avatar"

const ROLE_LABELS: Record<string, string> = {
  admin: "Administrator",
  finance_staff: "Finance Staff",
  inventory_staff: "Inventory Staff",
  marketing_staff: "Marketing Staff",
  accounting_staff: "Accounting Staff",
}

interface ProfileDropdownProps {
  onClose: () => void
  onNavigateSettings: () => void
  onSignOut: () => void
}

export default function ProfileDropdown({
  onClose,
  onNavigateSettings,
  onSignOut,
}: ProfileDropdownProps) {
  const { currentUser } = useAuthenticatedApp()

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    document.addEventListener("keydown", handler)
    return () => document.removeEventListener("keydown", handler)
  }, [onClose])

  return createPortal(
    <div className="fixed inset-0 z-80 flex items-center justify-center p-4">
      <div className="fixed inset-0 fade-in overlay" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Account menu"
        className="relative z-10 w-80 pop-in overflow-hidden bg-(--surface) border border-(--border) rounded-2xl shadow-(--shadow-lg)"
      >
        {/* Header: avatar + info + settings button */}
        <div
          className="px-4 py-4"
          style={{ borderBottom: "1px solid var(--border)" }}
        >
          <div className="flex items-center gap-3">
            <Avatar
              initials={currentUser.initials}
              avatarColor={currentUser.avatarColor}
              avatarUrl={currentUser.avatarUrl}
              className="h-10 w-10 rounded-full text-sm"
            />
            <div className="flex-1 min-w-0">
              <p className="truncate text-[14px] font-semibold leading-tight text-(--text)">
                {currentUser.name}
              </p>
              <p className="mt-0.5 truncate text-[12px] text-(--text-secondary)">
                {currentUser.email}
              </p>
              <span className="badge mt-1.5 inline-flex bg-(--purple-bg) text-(--purple)">
                {ROLE_LABELS[currentUser.role]}
              </span>
            </div>
            {/* Profile Settings shortcut button */}
            <button
              onClick={() => {
                onNavigateSettings()
                onClose()
              }}
              title="Profile Settings"
              className="h-8 w-8 shrink-0 rounded-lg flex items-center justify-center text-(--text-muted) transition-all duration-150 hover:text-(--primary) hover:bg-(--primary)/10"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-4 h-4"
              >
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </button>
          </div>
        </div>

        <div className="p-2">
          <button
            type="button"
            onClick={() => {
              onClose()
              onSignOut()
            }}
            className="w-full rounded-lg px-3 py-2.5 text-left text-[13px] font-medium text-(--danger) transition-colors hover:bg-(--danger-bg)"
          >
            Sign out
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
