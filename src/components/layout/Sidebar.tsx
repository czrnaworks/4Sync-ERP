import { useEffect, useState } from "react"
import { ChevronLeft, Settings } from "lucide-react"
import { useApp } from "../../context/AppContext"
import useIsMobile from "../../hooks/useIsMobile"
import BrandLogo from "../ui/BrandLogo"
import Avatar from "../ui/Avatar"
import { NAV_ITEMS, NavIcon } from "./navigation"
import ProfileDropdown from "./ProfileDropdown"

const COLLAPSED_W = 68
const EXPANDED_W = 216
const GAP = 8

export default function Sidebar({ onSignOut }: { onSignOut: () => void }) {
  const {
    activePage,
    setActivePage,
    sidebarOpen,
    setSidebarOpen,
    currentUser,
  } = useApp()
  const [showProfile, setShowProfile] = useState(false)
  const isMobile = useIsMobile()

  /* Mirror of App.tsx — sidebar expands on lg+ screens. Tablet stays an icon
     rail; mobile (<= 768px) uses the header menu instead of this sidebar. */
  const [isLg, setIsLg] = useState(() => window.innerWidth >= 1024)
  useEffect(() => {
    const handler = () => setIsLg(window.innerWidth >= 1024)
    window.addEventListener("resize", handler)
    return () => window.removeEventListener("resize", handler)
  }, [])

  const effectiveOpen = sidebarOpen && isLg
  const sidebarWidth = effectiveOpen ? EXPANDED_W : COLLAPSED_W

  const visibleItems = NAV_ITEMS.filter((item) =>
    item.roles.includes(currentUser.role),
  )

  if (isMobile) return null

  return (
    <>
      <aside
        onClick={() => {
          if (isLg && !effectiveOpen) setSidebarOpen(true)
        }}
        style={{
          width: sidebarWidth,
          top: GAP,
          left: GAP,
          bottom: GAP,
        }}
        className={`sidebar-transition ${
          effectiveOpen ? "sidebar-expanded" : "sidebar-collapsed"
        } fixed flex flex-col z-40 rounded-[var(--radius)] bg-[var(--panel)] border border-[var(--border)] shadow-[var(--shadow)] ${
          isLg && !effectiveOpen ? "cursor-pointer" : ""
        }
          overflow-hidden`}
      >
        {/* Logo row */}
        <div
          className={`flex px-3 pt-3 pb-3 flex-shrink-0 ${
            effectiveOpen
              ? "min-h-14 flex-row items-center justify-between"
              : "min-h-14 items-center justify-center"
          }`}
        >
          {/* Brand mark / wordmark */}
          <div
            className={`flex min-w-0 items-center overflow-hidden ${
              effectiveOpen ? "gap-2.5" : "gap-0"
            }`}
          >
            <span className="flex h-9 w-9 flex-none items-center justify-center">
              <BrandLogo className="sidebar-brand-mark h-8 w-8 max-w-none" />
            </span>
            <span
              className="label-fade text-[15px] font-bold tracking-tight text-[var(--text)] whitespace-nowrap"
              style={{
                opacity: effectiveOpen ? 1 : 0,
                maxWidth: effectiveOpen ? 120 : 0,
                transform: effectiveOpen ? "translateX(0)" : "translateX(-8px)",
              }}
            >
              4<span style={{ color: "var(--primary)" }}>SYNC</span>
            </span>
          </div>

          {/* Set-aside control — visible only while desktop navigation is expanded */}
          {isLg && effectiveOpen && (
            <button
              onClick={() => setSidebarOpen(false)}
              className="flex-shrink-0 w-7 h-7 rounded-[8px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--sidebar-hover)] transition-all duration-150"
              title="Set navigation aside"
              aria-label="Set navigation aside"
            >
              <ChevronLeft
                aria-hidden="true"
                className="h-3.5 w-3.5"
                strokeWidth={2}
              />
            </button>
          )}
        </div>

        {/* Profile */}
        <div className="px-2.5 pb-3 flex-shrink-0">
          <button
            onClick={() => setShowProfile((v) => !v)}
            title={!effectiveOpen ? currentUser.name : undefined}
            aria-label={`Open profile for ${currentUser.name}`}
            className={`flex items-center w-full px-2 py-2 rounded-[10px] bg-transparent border border-[var(--border)] hover:bg-[var(--sidebar-hover)] hover:border-[var(--border-strong)] transition-all duration-150 ${
              effectiveOpen ? "gap-2.5" : "gap-0 justify-center"
            }`}
          >
            <Avatar
              initials={currentUser.initials}
              avatarColor={currentUser.avatarColor}
              avatarUrl={currentUser.avatarUrl}
              className="h-7 w-7 rounded-full text-[10px]"
            />
            <div
              className="label-fade flex flex-col min-w-0 text-left"
              style={{
                opacity: effectiveOpen ? 1 : 0,
                maxWidth: effectiveOpen ? 130 : 0,
                transform: effectiveOpen ? "translateX(0)" : "translateX(-8px)",
              }}
            >
              <span className="text-[13px] font-semibold text-[var(--text)] truncate leading-tight">
                {currentUser.name}
              </span>
              <span className="text-[11px] text-[var(--text-muted)] truncate capitalize leading-tight">
                {currentUser.role.replace("_", " ")}
              </span>
            </div>
          </button>
        </div>

        {/* Divider */}
        <div
          className="mx-3 mb-2 h-px flex-shrink-0"
          style={{ background: "var(--border)" }}
        />

        {/* Nav */}
        <div className="flex-1 relative min-h-0">
          <nav className="h-full flex flex-col gap-0.5 overflow-y-auto overflow-x-hidden px-2 pb-2">
            {effectiveOpen && (
              <p className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-[0.08em] px-3 py-1.5 mb-0.5 whitespace-nowrap">
                Navigation
              </p>
            )}
            {visibleItems.map((item) => {
              const active = activePage === item.id
              return (
                <button
                  key={item.id}
                  onClick={() => setActivePage(item.id)}
                  title={!effectiveOpen ? item.label : undefined}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                  className={`sidebar-nav-item relative flex min-h-11 items-center rounded-[10px] text-left w-full overflow-hidden
                    ${
                      effectiveOpen
                        ? "gap-3 px-3 py-2.5"
                        : "gap-0 px-0 py-2.5 justify-center"
                    }
                    ${
                      active
                        ? "bg-[var(--page-accent-nav-bg)]"
                        : "hover:bg-[var(--sidebar-hover)]"
                    }`}
                >
                  {active && (
                    <span
                      className={`absolute top-1/2 -translate-y-1/2 bg-[var(--page-accent)] transition-all duration-300 ${
                        effectiveOpen
                          ? "left-0 h-5 w-[3px] rounded-r-full"
                          : "left-1 h-1.5 w-1.5 rounded-full"
                      }`}
                    />
                  )}
                  <span
                    className={`sidebar-nav-icon pointer-events-none flex-shrink-0 w-7 h-7 flex items-center justify-center rounded-[8px] ${
                      active ? "bg-[var(--page-accent-nav-bg)]" : ""
                    }`}
                    style={{
                      color: active
                        ? "var(--page-accent)"
                        : "var(--text-muted)",
                    }}
                  >
                    <NavIcon id={item.id} />
                  </span>
                  <span
                    className="label-fade pointer-events-none text-[13px] font-semibold truncate"
                    style={{
                      opacity: effectiveOpen ? 1 : 0,
                      maxWidth: effectiveOpen ? 150 : 0,
                      color: active
                        ? "var(--page-accent)"
                        : "var(--text-secondary)",
                      transform: effectiveOpen
                        ? "translateX(0)"
                        : "translateX(-8px)",
                    }}
                  >
                    {item.label}
                  </span>
                </button>
              )
            })}
          </nav>
        </div>

        {/* Settings link at bottom */}
        <div className="px-2 pb-3 flex-shrink-0">
          <div
            className="h-px mx-1 mb-2"
            style={{ background: "var(--border)" }}
          />
          <button
            onClick={() => setActivePage("Settings")}
            title={!effectiveOpen ? "Settings" : undefined}
            aria-label="Settings"
            className={`sidebar-nav-item relative flex min-h-11 items-center rounded-[10px] text-left w-full overflow-hidden
              ${
                effectiveOpen
                  ? "gap-3 px-3 py-2.5"
                  : "gap-0 px-0 py-2.5 justify-center"
              }
              hover:bg-[var(--sidebar-hover)]`}
          >
            <span className="sidebar-nav-icon pointer-events-none flex-shrink-0 w-7 h-7 flex items-center justify-center rounded-[8px] text-[var(--text-muted)]">
              <Settings
                aria-hidden="true"
                className="h-[18px] w-[18px]"
                strokeWidth={1.8}
              />
            </span>
            <span
              className="label-fade pointer-events-none text-[13px] font-semibold truncate"
              style={{
                opacity: effectiveOpen ? 1 : 0,
                maxWidth: effectiveOpen ? 150 : 0,
                color: "var(--text-secondary)",
                transform: effectiveOpen ? "translateX(0)" : "translateX(-8px)",
              }}
            >
              Settings
            </span>
          </button>
        </div>
      </aside>

      {showProfile && (
        <ProfileDropdown
          onClose={() => setShowProfile(false)}
          onSignOut={onSignOut}
          onNavigateSettings={() => {
            setActivePage("Settings")
            setShowProfile(false)
          }}
        />
      )}
    </>
  )
}
