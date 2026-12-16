import request from "supertest"
import app from "@/app.js"
import { authRateLimiter, globalRateLimiter } from "@/middleware/rate-limit.js"

export function api() {
  return request(app)
}

export function agent() {
  return request.agent(app)
}

export function cookieValue(res, name) {
  const header = res.headers["set-cookie"]?.find((cookie) =>
    cookie.startsWith(`${name}=`)
  )

  if (!header) return undefined

  return decodeURIComponent(header.slice(name.length + 1).split(";")[0])
}

export function csrfFrom(res) {
  return cookieValue(res, "csrf_token")
}

export async function loginAgent({
  email,
  password = "Password123!",
  rememberMe,
} = {}) {
  const client = agent()
  const res = await client
    .post("/api/auth/login")
    .send({ email, password, rememberMe })

  return {
    client,
    res,
    csrf: csrfFrom(res),
    accessToken: cookieValue(res, "access_token"),
    refreshToken: cookieValue(res, "refresh_token"),
  }
}

export function resetRateLimits() {
  for (const limiter of [globalRateLimiter, authRateLimiter]) {
    for (const ip of ["127.0.0.1", "::1", "::ffff:127.0.0.1"]) {
      limiter.resetKey(ip)
    }
  }
}

export function tokenFromEmail(html) {
  const match = html.match(/href="([^"]+)"/)

  return match ? new URL(match[1]).searchParams.get("token") : undefined
}

export function mockEmails() {
  const messages = []
  const originalFetch = globalThis.fetch
  let failing = false

  globalThis.fetch = async (_url, options) => {
    if (failing) {
      return new Response(JSON.stringify({ message: "send failed" }), {
        status: 500,
        headers: { "content-type": "application/json" },
      })
    }

    messages.push(JSON.parse(options.body))

    return new Response(JSON.stringify({ id: "test-email" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    })
  }

  return {
    messages,
    lastToken() {
      return tokenFromEmail(messages.at(-1)?.html)
    },
    failNextDelivery() {
      failing = true
    },
    stopFailing() {
      failing = false
    },
    restore() {
      globalThis.fetch = originalFetch
    },
  }
}
