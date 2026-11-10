import type { User } from "../context/AppContext"
import { apiRequest } from "./authApi"

export async function saveProfile(input: {
  name: string
  email: string
  avatarUrl?: string
}): Promise<User> {
  const response = await apiRequest<{ user: User }>(
    "profile.php",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
    true,
  )
  return response.user
}
