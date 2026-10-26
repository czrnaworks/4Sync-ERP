import { useEffect, useState } from "react"
import { AppProvider, useApp } from "./context/AppContext"
import Sidebar from "./components/layout/Sidebar"
import Header from "./components/layout/Header"
import Finance from "./pages/Finance"
import Inventory from "./pages/Inventory"
import Marketing from "./pages/Marketing"
import Accounting from "./pages/Accounting"
import ProfileSettings from "./pages/ProfileSettings"
import Overview from "./pages/Overview"
import Login from "./pages/Login"
import { ToastProvider } from "./components/ui/Toast"
import { isMobileViewport } from "./hooks/useIsMobile"

const GAP = 8
const COLLAPSED_W = 68
const EXPANDED_W = 216
const AUTH_STORAGE_KEY = "4sync:auth-user:v1"

function AppShell({ onSignOut }: { onSignOut: () => void }) {
  const { activePage, sidebarOpen } = useApp()

  /* Track whether viewport is desktop-wide enough to support expanded sidebar */
  const [isLg, setIsLg] = useState(() => window.innerWidth >= 1024)
  useEffect(() => {
    const handler = () => setIsLg(window.innerWidth >= 1024)
    window.addEventListener("resize", handler)
    return () => window.removeEventListener("resize", handler)
  }, [])

  /* Modals and dropdowns portal to <body>; mirror the page so they pick
     up the same department accent tokens as the shell. */
  useEffect(() => {
    document.body.dataset.page = activePage.toLowerCase()
    return () => {
      delete document.body.dataset.page
    }
  }, [activePage])

  const PAGE_MAP: Record<string, React.ReactNode> = {
    Overview: <Overview />,
    Finance: <Finance />,
    Inventory: <Inventory />,
    Marketing: <Marketing />,
    Accounting: <Accounting />,
    Settings: <ProfileSettings />,
  }

  const currentPage = PAGE_MAP[activePage] ?? <Finance />

  /* Below lg: sidebar is always icon-width regardless of sidebarOpen state.
     Mobile (<= 768px): no sidebar; CSS resets .main-offset to 0. */
  const effectiveSidebarOpen = sidebarOpen && isLg
  const sidebarOffset =
    (effectiveSidebarOpen ? EXPANDED_W : COLLAPSED_W) + GAP * 2

  return (
    <div
      className="app-shell h-full overflow-hidden relative bg-[var(--bg)]"
      data-page={activePage.toLowerCase()}
    >
      <Sidebar onSignOut={onSignOut} />
      <div
        className="main-offset h-full flex flex-col overflow-hidden transition-[padding-left] duration-[400ms] ease-[cubic-bezier(0.22,1,0.36,1)] relative z-10"
        style={{
          paddingLeft: sidebarOffset,
          paddingTop: GAP,
          paddingRight: GAP,
          paddingBottom: GAP,
        }}
      >
        <div className="app-panel flex-1 min-h-0 flex flex-col overflow-hidden bg-[var(--panel)] border border-[var(--border)] rounded-[var(--radius)] shadow-[var(--shadow)]">
          <Header onSignOut={onSignOut} />
          <main
            className="app-content flex-1 overflow-y-auto overflow-x-hidden"
          >
            <div key={activePage} className="max-w-7xl mx-auto min-w-0 page-enter">
              {currentPage}
            </div>
          </main>
        </div>
      </div>
    </div>
  )
}

function AuthGate() {
  const {
    allUsers,
    currentUser,
    setCurrentUser,
    setActivePage,
    setSidebarOpen,
  } = useApp()
  const [authenticatedUserId, setAuthenticatedUserId] = useState<string | null>(
    () => {
      try {
        return window.localStorage.getItem(AUTH_STORAGE_KEY)
      } catch {
        return null
      }
    },
  )

  const authenticatedUser = allUsers.find(
    (user) => user.id === authenticatedUserId,
  )

  useEffect(() => {
    if (authenticatedUser && currentUser.id !== authenticatedUser.id) {
      setCurrentUser(authenticatedUser)
    }
  }, [authenticatedUser, currentUser.id, setCurrentUser])

  function login(user: typeof allUsers[number]) {
    setCurrentUser(user)
    setActivePage(user.department ?? "Overview")
    setSidebarOpen(!isMobileViewport())
    try {
      window.localStorage.setItem(AUTH_STORAGE_KEY, user.id)
    } catch {
      // Authentication still works for the current in-memory session.
    }
    setAuthenticatedUserId(user.id)
  }

  function signOut() {
    try {
      window.localStorage.removeItem(AUTH_STORAGE_KEY)
    } catch {
      // The in-memory session can still be cleared.
    }
    setAuthenticatedUserId(null)
  }

  if (!authenticatedUser) {
    return <Login users={allUsers} onLogin={login} />
  }

  if (currentUser.id !== authenticatedUser.id) return null

  return <AppShell onSignOut={signOut} />
}

export default function App() {
  return (
    <AppProvider>
      <ToastProvider>
        <AuthGate />
      </ToastProvider>
    </AppProvider>
  )
}
