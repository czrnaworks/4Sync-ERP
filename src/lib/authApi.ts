import type { User } from "../context/AppContext"

const API_URL = "http://localhost/foursync-api"

let csrfToken: string | null = null
let csrfTokenRequest: Promise<string> | null = null

class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = "ApiError"
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}/${path}`, {
    ...init,
    credentials: "include",
    headers: new Headers(init.headers),
  })

  let payload: { error?: string } & Record<string, unknown> = {}
  try {
    payload = (await response.json()) as typeof payload
  } catch {
    if (response.ok) throw new Error("The API returned an invalid response")
  }

  if (!response.ok) {
    throw new ApiError(
      typeof payload.error === "string" ? payload.error : "Request failed",
      response.status,
    )
  }

  return payload as T
}

async function ensureCsrfToken(): Promise<string> {
  if (csrfToken) return csrfToken

  if (!csrfTokenRequest) {
    csrfTokenRequest = request<{ csrfToken: string }>("csrf.php")
      .then((response) => {
        csrfToken = response.csrfToken
        return response.csrfToken
      })
      .finally(() => {
        csrfTokenRequest = null
      })
  }

  return csrfTokenRequest
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  protectWithCsrf = false,
): Promise<T> {
  const headers = new Headers(init.headers)
  if (protectWithCsrf) {
    headers.set("X-CSRF-Token", await ensureCsrfToken())
  }
  return request<T>(path, { ...init, headers })
}

export async function loginWithPassword(
  email: string,
  password: string,
): Promise<User> {
  const token = await ensureCsrfToken()
  const response = await request<{ user: User; csrfToken: string }>("login.php", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token": token,
    },
    body: JSON.stringify({ email, password }),
  })

  csrfToken = response.csrfToken
  return response.user
}

export async function restoreSession(): Promise<User | null> {
  await ensureCsrfToken()

  try {
    const response = await request<{ user: User }>("me.php")
    return response.user
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

export async function endSession(): Promise<void> {
  const token = await ensureCsrfToken()
  await request<{ ok: boolean }>("logout.php", {
    method: "POST",
    headers: { "X-CSRF-Token": token },
  })
  csrfToken = null
}
