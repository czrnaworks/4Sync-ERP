import { useEffect, useRef } from "react"
import { ChevronRight } from "lucide-react"
import { useAuthenticatedApp, Notification } from "../../context/AppContext"
import { resolveNotificationTarget } from "../../lib/notificationTarget"
import useRecordNavigation from "../../hooks/useRecordNavigation"
import DateText from "../ui/DateText"
import ScrollArea from "../ui/ScrollArea"
import { useToast } from "../ui/Toast"

const TYPE_LABEL: Record<Notification["type"], string> = {
  stock: "S",
  budget: "B",
  lead: "L",
  system: "i",
}

const TYPE_COLOR: Record<Notification["type"], string> = {
  stock: "bg-(--warning-bg) text-(--warning)",
  budget: "bg-(--purple-bg) text-(--purple)",
  lead: "bg-(--primary)/14 text-(--primary)",
  system: "bg-(--sidebar-hover) text-(--text-secondary)",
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
    notificationsLoading,
    notificationsError,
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
  const toast = useToast()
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

  async function openNotification(notification: Notification) {
    try {
      await markNotificationRead(notification.id)
    } catch (error) {
      toast({
        message:
          error instanceof Error ? error.message : "Unable to mark notification read",
        tone: "danger",
      })
    }
    onClose()
    const target = resolveNotificationTarget(notification, targetData)
    if (target) openRecord(target)
  }

  async function markAllRead() {
    try {
      await markAllNotificationsRead()
    } catch (error) {
      toast({
        message:
          error instanceof Error ? error.message : "Unable to mark notifications read",
        tone: "danger",
      })
    }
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
            <span className="truncate text-[15px] font-semibold text-(--text)">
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
                onClick={() => void markAllRead()}
                className="h-7 cursor-pointer rounded-lg px-2.5 text-[12px] font-semibold text-(--primary) transition-colors hover:bg-(--primary)/8 hover:text-(--primary-hover)"
              >
                Mark all read
              </button>
            )}
            <button
              type="button"
              onClick={() => onClose(true)}
              aria-label="Close notifications"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-xl leading-none text-(--text-muted) transition-colors hover:bg-(--sidebar-hover) hover:text-(--text)"
            >
              ×
            </button>
          </div>
        </div>

        <ScrollArea fill={false} className="notification-list">
          {notificationsError ? (
            <div className="px-4 py-8 text-center text-sm text-(--danger)" role="alert">
              {notificationsError}
            </div>
          ) : notificationsLoading ? (
            <div className="px-4 py-8 text-center text-sm text-(--text-secondary)" role="status">
              Loading notifications...
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10">
              <p className="text-[14px] text-(--text-secondary)">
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
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${TYPE_COLOR[n.type]}`}
                  >
                    {TYPE_LABEL[n.type]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={`clamp-2 text-[13px] leading-relaxed ${
                        n.read
                          ? "text-(--text-secondary)"
                          : "font-medium text-(--text)"
                      }`}
                    >
                      {n.message}
                    </span>
                    <span className="mt-1 flex min-w-0 items-center gap-1.5 text-[11px] text-(--text-muted)">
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
