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
import { endSession, loginWithPassword, restoreSession } from "./lib/authApi"

const GAP = 8
const COLLAPSED_W = 68
const EXPANDED_W = 216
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
      className="app-shell relative h-full overflow-hidden bg-(--bg)"
      data-page={activePage.toLowerCase()}
    >
      <Sidebar onSignOut={onSignOut} />
      <div
        className="main-offset relative z-10 flex h-full flex-col overflow-hidden transition-[padding-left] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          paddingLeft: sidebarOffset,
          paddingTop: GAP,
          paddingRight: GAP,
          paddingBottom: GAP,
        }}
      >
        <div className="app-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-(--radius) border border-(--border) bg-(--panel) shadow-(--shadow)">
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
  const { currentUser, setCurrentUser } = useApp()
  const [authReady, setAuthReady] = useState(false)

  useEffect(() => {
    let active = true

    restoreSession()
      .then((user) => {
        if (active && user) setCurrentUser(user)
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setAuthReady(true)
      })

    return () => {
      active = false
    }
  }, [setCurrentUser])

  if (!authReady) {
    return (
      <main className="login-shell flex min-h-dvh items-center justify-center">
        <p role="status" className="text-sm text-(--text-secondary)">
          Checking your session...
        </p>
      </main>
    )
  }

  if (!currentUser) {
    return (
      <Login
        onLogin={async (email, password) => {
          const user = await loginWithPassword(email, password)
          setCurrentUser(user)
        }}
      />
    )
  }

  const handleSignOut = () => {
    void endSession()
      .catch((error: unknown) => {
        console.error("Could not end the server session", error)
      })
      .finally(() => setCurrentUser(null))
  }

  return <AppShell onSignOut={handleSignOut} />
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
