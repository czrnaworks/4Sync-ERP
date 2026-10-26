import { useEffect } from "react"
import { LogOut, Moon, Settings, Sun } from "lucide-react"
import { useApp } from "../../context/AppContext"
import Avatar from "../ui/Avatar"
import { NAV_ITEMS, NavIcon } from "./navigation"

interface MobileNavMenuProps {
  id: string
  onClose: () => void
  onSignOut: () => void
}

export default function MobileNavMenu({
  id,
  onClose,
  onSignOut,
}: MobileNavMenuProps) {
  const { activePage, setActivePage, currentUser, theme, toggleTheme } =
    useApp()
  const visibleItems = NAV_ITEMS.filter((item) =>
    item.roles.includes(currentUser.role),
  )
  const isDark = theme === "dark"

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    document.addEventListener("keydown", closeOnEscape)
    return () => document.removeEventListener("keydown", closeOnEscape)
  }, [onClose])

  function navigate(page: string) {
    setActivePage(page)
    onClose()
  }

  return (
    <>
      <div
        className="mobile-menu-backdrop fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <div id={id} className="mobile-menu fade-down">
        <div className="flex min-w-0 items-center gap-2 pb-2">
          <Avatar
            initials={currentUser.initials}
            avatarColor={currentUser.avatarColor}
            avatarUrl={currentUser.avatarUrl}
            className="h-10 w-10 rounded-full text-xs"
          />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-[var(--text)]">
              {currentUser.name}
            </span>
            <span className="mt-1 block truncate text-xs capitalize text-[var(--text-muted)]">
              {currentUser.role.replace("_", " ")}
            </span>
          </span>
        </div>

        <nav aria-label="Primary" className="mobile-menu-section">
          {visibleItems.map((item) => {
            const active = activePage === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                aria-current={active ? "page" : undefined}
                className="mobile-menu-item"
              >
                <span className="mobile-menu-icon">
                  <NavIcon id={item.id} />
                </span>
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
              </button>
            )
          })}
          <button
            type="button"
            onClick={() => navigate("Settings")}
            aria-current={activePage === "Settings" ? "page" : undefined}
            className="mobile-menu-item"
          >
            <span className="mobile-menu-icon">
              <Settings
                aria-hidden="true"
                className="h-[18px] w-[18px]"
                strokeWidth={1.8}
              />
            </span>
            <span className="min-w-0 flex-1 truncate">Settings</span>
          </button>
        </nav>

        <div className="mobile-menu-section">
          <button
            type="button"
            role="switch"
            aria-checked={isDark}
            onClick={toggleTheme}
            className="mobile-menu-item"
          >
            <span className="mobile-menu-icon">
              {isDark ? (
                <Moon aria-hidden="true" className="h-[18px] w-[18px]" />
              ) : (
                <Sun aria-hidden="true" className="h-[18px] w-[18px]" />
              )}
            </span>
            <span className="min-w-0 flex-1 truncate">Dark mode</span>
            <span className="theme-switch" data-on={isDark} aria-hidden="true">
              <span className="theme-switch-thumb" />
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose()
              onSignOut()
            }}
            className="mobile-menu-item mobile-menu-item--danger"
          >
            <span className="mobile-menu-icon">
              <LogOut aria-hidden="true" className="h-[18px] w-[18px]" />
            </span>
            <span className="min-w-0 flex-1 truncate">Sign out</span>
          </button>
        </div>
      </div>
    </>
  )
}
