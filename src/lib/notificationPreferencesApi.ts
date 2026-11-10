import type { NotificationPreferences } from "../context/AppContext"
import { apiRequest } from "./authApi"

export async function fetchNotificationPreferences(): Promise<NotificationPreferences> {
  const response = await apiRequest<{ preferences: NotificationPreferences }>(
    "notification-preferences.php",
  )
  return response.preferences
}

export async function saveNotificationPreferences(
  preferences: NotificationPreferences,
): Promise<NotificationPreferences> {
  const response = await apiRequest<{ preferences: NotificationPreferences }>(
    "notification-preferences.php",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(preferences),
    },
    true,
  )
  return response.preferences
}
