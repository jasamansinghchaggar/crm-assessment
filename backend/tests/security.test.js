import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { after, before, beforeEach, describe, it } from "node:test"
import { env } from "@/config/env.js"
import {
  closeDatabase,
  createUser,
  resetDatabase,
  seedRoles,
  uniqueEmail,
} from "./helpers/database.js"
import {
  api,
  cookieValue,
  loginAgent,
  resetRateLimits,
} from "./helpers/http.js"

const PASSWORD = "Password123!"
const PRODUCTION_ORIGIN = "https://crm.example.com"

const productionEnv = {
  ...process.env,
  NODE_ENV: "production",
  DATABASE_URL: env.TEST_DATABASE_URL,
  JWT_SECRET: "p".repeat(48),
  FRONTEND_ORIGIN: PRODUCTION_ORIGIN,
  APP_URL: PRODUCTION_ORIGIN,
  RESEND_API_KEY: "re_test_placeholder",
  EMAIL_FROM: "CRM <no-reply@example.com>",
  COOKIE_SAMESITE: "lax",
  TRUST_PROXY: "1",
}

function runIsolated(script, environment) {
  return spawnSync(
    process.execPath,
    [
      "--import",
      "./src/config/register-alias.js",
      "--input-type=module",
      "-e",
      script,
    ],
    { env: environment, encoding: "utf8" }
  )
}

before(async () => {
  await resetDatabase()
  await seedRoles()
})

beforeEach(() => resetRateLimits())

after(() => closeDatabase())

describe("CORS", () => {
  it("allows the configured development origin with credentials", async () => {
    const res = await api()
      .get("/api/health")
      .set("Origin", env.FRONTEND_ORIGIN)

    assert.equal(
      res.headers["access-control-allow-origin"],
      env.FRONTEND_ORIGIN
    )
    assert.equal(res.headers["access-control-allow-credentials"], "true")
  })

  it("does not allow unknown origins", async () => {
    const res = await api()
      .get("/api/health")
      .set("Origin", "https://evil.example.com")

    assert.equal(res.headers["access-control-allow-origin"], undefined)
  })

  it("answers preflight requests for cookie authenticated calls", async () => {
    const res = await api()
      .options("/api/auth/login")
      .set("Origin", env.FRONTEND_ORIGIN)
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "content-type,x-csrf-token")

    assert.equal(res.status, 204)
    assert.ok(
      res.headers["access-control-allow-headers"].includes("x-csrf-token")
    )
    assert.ok(res.headers["access-control-allow-methods"].includes("POST"))
  })
})

describe("production configuration", () => {
  it("uses the configured https origin and marks cookies as secure", () => {
    const script = `
      import request from "supertest"
      import express from "express"
      import app from "@/app.js"
      import { setAuthCookies } from "@/utils/cookie.js"

      const origin = process.env.FRONTEND_ORIGIN

      const allowed = await request(app)
        .get("/api/health")
        .set("Origin", origin)

      const denied = await request(app)
        .get("/api/health")
        .set("Origin", "https://evil.example.com")

      const preflight = await request(app)
        .options("/api/auth/login")
        .set("Origin", origin)
        .set("Access-Control-Request-Method", "POST")

      const cookieApp = express()
      cookieApp.get("/cookies", (_req, res) => {
        setAuthCookies(res, {
          accessToken: "access",
          refreshToken: "refresh",
          csrfToken: "csrf",
          refreshMaxAge: 60000,
        })
        res.status(204).end()
      })

      const cookies = await request(cookieApp).get("/cookies")

      console.log(JSON.stringify({
        allowedOrigin: allowed.headers["access-control-allow-origin"],
        credentials: allowed.headers["access-control-allow-credentials"],
        deniedOrigin: denied.headers["access-control-allow-origin"] ?? null,
        preflightStatus: preflight.status,
        preflightHeaders: preflight.headers["access-control-allow-headers"],
        cookies: cookies.headers["set-cookie"],
      }))
    `

    const result = runIsolated(script, productionEnv)

    assert.equal(result.status, 0, result.stderr)

    const output = JSON.parse(result.stdout.trim().split("\n").at(-1))

    assert.equal(output.allowedOrigin, PRODUCTION_ORIGIN)
    assert.equal(output.credentials, "true")
    assert.equal(output.deniedOrigin, null)
    assert.equal(output.preflightStatus, 204)
    assert.ok(output.preflightHeaders.includes("x-csrf-token"))

    const accessCookie = output.cookies.find((cookie) =>
      cookie.startsWith("access_token=")
    )
    const refreshCookie = output.cookies.find((cookie) =>
      cookie.startsWith("refresh_token=")
    )
    const csrfCookie = output.cookies.find((cookie) =>
      cookie.startsWith("csrf_token=")
    )

    assert.ok(accessCookie.includes("Secure"))
    assert.ok(refreshCookie.includes("Secure"))
    assert.ok(refreshCookie.includes("HttpOnly"))
    assert.ok(refreshCookie.includes("Path=/api/auth"))
    assert.ok(!csrfCookie.includes("HttpOnly"))
  })

  it("refuses insecure frontend origins in production", () => {
    const script = 'await import("@/config/env.js"); console.log("loaded")'

    const result = runIsolated(script, {
      ...productionEnv,
      FRONTEND_ORIGIN: "http://insecure.example.com",
    })

    assert.notEqual(result.status, 0)
  })
})

describe("CSRF and origin validation", () => {
  it("requires a matching CSRF token on cookie authenticated writes", async () => {
    const user = await createUser({ password: PASSWORD })
    const { client, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    const missing = await client.post("/api/auth/logout")
    assert.equal(missing.status, 403)
    assert.equal(missing.body.error.code, "CSRF_TOKEN_INVALID")

    const wrong = await client
      .post("/api/auth/logout")
      .set("x-csrf-token", "wrong-token")
    assert.equal(wrong.status, 403)

    const accepted = await client
      .post("/api/auth/logout")
      .set("x-csrf-token", csrf)
    assert.equal(accepted.status, 200)
  })

  it("rejects writes from untrusted origins", async () => {
    const user = await createUser({ password: PASSWORD })
    const { client, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    const res = await client
      .post("/api/auth/logout")
      .set("Origin", "https://evil.example.com")
      .set("x-csrf-token", csrf)

    assert.equal(res.status, 403)
    assert.equal(res.body.error.code, "INVALID_ORIGIN")
  })
})

describe("cookies", () => {
  it("sets secure development cookie attributes", async () => {
    const user = await createUser({ password: PASSWORD })
    const { res } = await loginAgent({ email: user.email, password: PASSWORD })

    const access = res.headers["set-cookie"].find((cookie) =>
      cookie.startsWith("access_token=")
    )
    const refresh = res.headers["set-cookie"].find((cookie) =>
      cookie.startsWith("refresh_token=")
    )
    const csrf = res.headers["set-cookie"].find((cookie) =>
      cookie.startsWith("csrf_token=")
    )

    assert.ok(access.includes("HttpOnly"))
    assert.ok(access.includes("Path=/"))
    assert.ok(access.includes("SameSite=Lax"))
    assert.ok(!access.includes("Secure"))

    assert.ok(refresh.includes("HttpOnly"))
    assert.ok(refresh.includes("Path=/api/auth"))

    assert.ok(!csrf.includes("HttpOnly"))
    assert.equal(cookieValue(res, "csrf_token").length > 20, true)
  })
})

describe("rate limiting", () => {
  it("blocks repeated authentication attempts", async () => {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const res = await api()
        .post("/api/auth/login")
        .send({ email: uniqueEmail("limit"), password: PASSWORD })

      assert.equal(res.status, 401)
    }

    const blocked = await api()
      .post("/api/auth/login")
      .send({ email: uniqueEmail("limit"), password: PASSWORD })

    assert.equal(blocked.status, 429)
    assert.equal(blocked.body.error.code, "RATE_LIMITED")
    assert.ok(blocked.headers["ratelimit"])
  })
})

describe("response standards", () => {
  it("keeps the health endpoint available", async () => {
    const res = await api().get("/api/health")

    assert.equal(res.status, 200)
    assert.deepEqual(res.body, {
      success: true,
      message: "CRM API is running",
    })
  })

  it("returns a structured not found response", async () => {
    const res = await api().get("/api/does-not-exist")

    assert.equal(res.status, 404)
    assert.equal(res.body.success, false)
    assert.equal(res.body.error.code, "NOT_FOUND")
  })

  it("returns structured validation details", async () => {
    const res = await api()
      .post("/api/auth/login")
      .send({ email: "nope", password: "" })

    assert.equal(res.status, 422)
    assert.equal(res.body.success, false)
    assert.equal(res.body.error.code, "VALIDATION_ERROR")
    assert.ok(Array.isArray(res.body.error.details))
    assert.deepEqual(Object.keys(res.body.error.details[0]), [
      "field",
      "message",
    ])
  })

  it("rejects malformed JSON", async () => {
    const res = await api()
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send("{invalid")

    assert.equal(res.status, 400)
    assert.equal(res.body.error.code, "INVALID_JSON")
  })

  it("does not leak stack traces", async () => {
    const res = await api().get("/api/does-not-exist")

    assert.ok(!JSON.stringify(res.body).includes("at "))
  })
})
