import type { Notification } from "../context/AppContext"
import { apiRequest } from "./authApi"

export async function fetchNotifications(): Promise<Notification[]> {
  const response = await apiRequest<{ notifications: Notification[] }>(
    "notifications.php",
  )
  return response.notifications
}

export async function markNotificationReadOnServer(id: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(
    "notification-reads.php",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "read", id }),
    },
    true,
  )
}

export async function markAllNotificationsReadOnServer(): Promise<void> {
  await apiRequest<{ ok: boolean }>(
    "notification-reads.php",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "all" }),
    },
    true,
  )
}
