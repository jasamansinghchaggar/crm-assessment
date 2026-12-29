const apiUrl = import.meta.env.VITE_API_URL?.replace(/\/+$/, "")
const sessionLock = `crm-auth:${apiUrl}`
let restoringSession

export class AuthError extends Error {
  constructor(response, payload) {
    super(
      payload?.message ||
        "The server could not complete the request. Try again."
    )
    this.status = response.status
    this.code = payload?.error?.code
    this.details = payload?.error?.details
  }
}

function readCsrfToken() {
  return document.cookie
    .split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith("csrf_token="))
    ?.slice("csrf_token=".length)
}

async function request(
  path,
  { method = "GET", body, csrf = false, signal } = {}
) {
  if (!apiUrl) throw new Error("The CRM sign-in service is not configured.")

  const headers = { Accept: "application/json" }
  if (body) headers["Content-Type"] = "application/json"
  if (csrf) {
    const token = readCsrfToken()
    if (token) headers["x-csrf-token"] = token
  }

  let response
  try {
    response = await fetch(`${apiUrl}/${path}`, {
      method,
      headers,
      body: body && JSON.stringify(body),
      credentials: "include",
      cache: "no-store",
      signal,
    })
  } catch {
    throw new Error("Could not reach the CRM sign-in service. Try again.")
  }

  const payload = await response.json().catch(() => null)
  if (!response.ok || !payload?.success) throw new AuthError(response, payload)
  return payload.data
}

function withSessionLock(operation) {
  // Tabs on this origin share cookies. Let the next tab check /me after rotation.
  return navigator.locks
    ? navigator.locks.request(sessionLock, operation)
    : operation()
}

export function signIn(credentials) {
  return withSessionLock(async () => {
    const { user } = await request("auth/login", {
      method: "POST",
      body: credentials,
    })
    return user
  })
}

export function startDemo() {
  return withSessionLock(async () => {
    const { user } = await request("auth/demo", { method: "POST" })
    return user
  })
}

export async function switchDemoRole(role) {
  const { user } = await authenticatedRequest("auth/demo/role", {
    method: "POST",
    body: { role },
    csrf: true,
  })
  return user
}

export function restoreSession() {
  // Share the whole restore operation, including React Strict Mode's second mount.
  restoringSession ??= withSessionLock(async () => {
    try {
      const { user } = await request("auth/me")
      return user
    } catch (error) {
      if (error.status !== 401) throw error
    }

    // A signed-out visitor has no CSRF cookie and cannot refresh.
    if (!readCsrfToken()) return null

    try {
      const { user } = await request("auth/refresh", {
        method: "POST",
        csrf: true,
      })
      return user
    } catch (error) {
      if (error.status === 401 || error.code === "CSRF_TOKEN_INVALID")
        return null
      throw error
    }
  }).finally(() => {
    restoringSession = undefined
  })

  return restoringSession
}

export function signOut() {
  return withSessionLock(() =>
    request("auth/logout", { method: "POST", csrf: true })
  )
}

export async function verifyInvitation(token, signal) {
  const { invitation } = await request("invitations/verify", {
    method: "POST",
    body: { token },
    signal,
  })
  return invitation
}

export function registerAccount(values) {
  return request("auth/register", { method: "POST", body: values })
}

export function requestPasswordReset(values) {
  return request("auth/forgot-password", { method: "POST", body: values })
}

export function resetPassword(values) {
  return withSessionLock(() =>
    request("auth/reset-password", { method: "POST", body: values })
  )
}

export async function authenticatedRequest(path, options = {}) {
  const send = () =>
    options.csrf
      ? withSessionLock(() => request(path, options))
      : request(path, options)

  try {
    return await send()
  } catch (error) {
    if (error.code !== "UNAUTHENTICATED" || options.signal?.aborted) throw error
    if (!(await restoreSession())) throw error
    return send()
  }
}

export function changePassword(values) {
  return authenticatedRequest("auth/change-password", {
    method: "PATCH",
    csrf: true,
    body: values,
  })
}

export function updateProfile(values) {
  return authenticatedRequest("auth/profile", {
    method: "PATCH",
    csrf: true,
    body: values,
  })
}

export async function listSessions(signal) {
  const { sessions } = await authenticatedRequest("auth/sessions", { signal })
  return sessions
}

export function revokeSession(id) {
  return authenticatedRequest(`auth/sessions/${encodeURIComponent(id)}`, {
    method: "DELETE",
    csrf: true,
  })
}

export function signOutEverywhere() {
  return authenticatedRequest("auth/logout-all", { method: "POST", csrf: true })
}
