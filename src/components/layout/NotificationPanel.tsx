import { useEffect, useRef } from "react"
import { ChevronRight } from "lucide-react"
import { useAuthenticatedApp, Notification } from "../../context/AppContext"
import { resolveNotificationTarget } from "../../lib/notificationTarget"
import useRecordNavigation from "../../hooks/useRecordNavigation"
import DateText from "../ui/DateText"
import ScrollArea from "../ui/ScrollArea"

const TYPE_LABEL: Record<Notification["type"], string> = {
  stock: "S",
  budget: "B",
  lead: "L",
  system: "i",
}

const TYPE_COLOR: Record<Notification["type"], string> = {
  stock: "bg-[var(--warning-bg)] text-[var(--warning)]",
  budget: "bg-[var(--purple-bg)] text-[var(--purple)]",
  lead: "bg-[var(--primary)]/14 text-[var(--primary)]",
  system: "bg-[var(--sidebar-hover)] text-[var(--text-secondary)]",
}

interface NotificationPanelProps {
  id: string
  /** `restoreFocus` returns focus to the bell (Escape); navigation keeps it on the record. */
  onClose: (restoreFocus?: boolean) => void
}

/* Dropdown anchored under the header. It renders inside the header's
   stacking context, so its backdrop never covers the header buttons. */
export default function NotificationPanel({
  id,
  onClose,
}: NotificationPanelProps) {
  const {
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    currentUser,
    transactions,
    stockItems,
    campaigns,
    budgetRequests,
    leads,
  } = useAuthenticatedApp()
  const panelRef = useRef<HTMLDivElement>(null)
  const openRecord = useRecordNavigation()
  const unread = notifications.filter((n) => !n.read).length
  const targetData = {
    role: currentUser.role,
    transactions,
    stockItems,
    campaigns,
    budgetRequests,
    leads,
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose(true)
    }
    // Clicks outside the panel close it (e.g. the desktop sidebar). Header
    // actions are excluded: they toggle or close the panel themselves.
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null
      if (!target || panelRef.current?.contains(target)) return
      if (target.closest("[data-header-action]")) return
      onClose()
    }
    document.addEventListener("keydown", onKey)
    document.addEventListener("pointerdown", onPointerDown)
    return () => {
      document.removeEventListener("keydown", onKey)
      document.removeEventListener("pointerdown", onPointerDown)
    }
  }, [onClose])

  function openNotification(notification: Notification) {
    markNotificationRead(notification.id)
    onClose()
    const target = resolveNotificationTarget(notification, targetData)
    if (target) openRecord(target)
  }

  return (
    <>
      <div
        className="header-dropdown-backdrop notification-backdrop fade-in"
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        id={id}
        role="dialog"
        aria-label="Notifications"
        className="header-dropdown notification-dropdown fade-down"
      >
        <div className="notification-dropdown-head">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-[15px] font-semibold text-[var(--text)]">
              Notifications
            </span>
            {unread > 0 && (
              <span
                className="flex-none rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                style={{
                  background: "var(--primary)",
                  color: "var(--primary-dark)",
                }}
              >
                {unread}
              </span>
            )}
          </div>
          <div className="flex flex-none items-center gap-1">
            {unread > 0 && (
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="h-7 cursor-pointer rounded-[8px] px-2.5 text-[12px] font-semibold text-[var(--primary)] transition-colors hover:bg-[var(--primary)]/8 hover:text-[var(--primary-hover)]"
              >
                Mark all read
              </button>
            )}
            <button
              type="button"
              onClick={() => onClose(true)}
              aria-label="Close notifications"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-[8px] text-xl leading-none text-[var(--text-muted)] transition-colors hover:bg-[var(--sidebar-hover)] hover:text-[var(--text)]"
            >
              ×
            </button>
          </div>
        </div>

        <ScrollArea fill={false} className="notification-list">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10">
              <p className="text-[14px] text-[var(--text-secondary)]">
                No notifications
              </p>
            </div>
          ) : (
            notifications.map((n) => {
              const target = resolveNotificationTarget(n, targetData)
              return (
                <button
                  key={n.id}
                  type="button"
                  data-unread={!n.read}
                  onClick={() => openNotification(n)}
                  aria-label={`${n.read ? "" : "Unread: "}${n.message}${
                    target ? `. Open in ${target.page}` : ""
                  }`}
                  className="notification-item"
                >
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-[8px] text-xs font-bold ${TYPE_COLOR[n.type]}`}
                  >
                    {TYPE_LABEL[n.type]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={`clamp-2 text-[13px] leading-relaxed ${
                        n.read
                          ? "text-[var(--text-secondary)]"
                          : "font-medium text-[var(--text)]"
                      }`}
                    >
                      {n.message}
                    </span>
                    <span className="mt-1 flex min-w-0 items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                      <DateText value={n.date} format="relative" />
                      {target && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{target.page}</span>
                        </>
                      )}
                    </span>
                  </span>
                  <span
                    className="mt-1 flex flex-none items-center gap-1.5"
                    aria-hidden="true"
                  >
                    {!n.read && (
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ background: "var(--primary)" }}
                      />
                    )}
                    <ChevronRight className="notification-item-chevron h-3.5 w-3.5" />
                  </span>
                </button>
              )
            })
          )}
        </ScrollArea>
      </div>
    </>
  )
}
