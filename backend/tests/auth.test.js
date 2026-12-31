import assert from "node:assert/strict"
import { after, before, beforeEach, describe, it } from "node:test"
import jwt from "jsonwebtoken"
import { env } from "@/config/env.js"
import {
  JWT_ALGORITHM,
  JWT_AUDIENCE,
  JWT_ISSUER,
  REMEMBER_ME_SESSION_TTL_MS,
  SESSION_TTL_MS,
} from "@/constants/auth.js"
import {
  closeDatabase,
  createUser,
  prisma,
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

before(async () => {
  await resetDatabase()
  await seedRoles()
})

beforeEach(() => resetRateLimits())

after(() => closeDatabase())

it("does not mount demo authentication outside staging", async () => {
  await api().post("/api/auth/demo").set("origin", env.FRONTEND_ORIGIN).expect(404)
  await api().post("/api/auth/demo/role").expect(404)
})

describe("login", () => {
  it("logs in an active user and stores a hashed refresh token", async () => {
    const user = await createUser({ password: PASSWORD })

    const { res, csrf, accessToken, refreshToken } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    assert.equal(res.status, 200)
    assert.equal(res.body.message, "Login successful")
    assert.equal(res.body.data.user.email, user.email)
    assert.equal(res.body.data.user.passwordHash, undefined)
    assert.ok(csrf)
    assert.ok(accessToken)
    assert.ok(refreshToken)

    const session = await prisma.session.findFirst({
      where: { userId: user.id },
    })

    assert.ok(session)
    assert.notEqual(session.refreshTokenHash, refreshToken)
    assert.equal(session.refreshTokenHash.length, 64)
  })

  it("returns the same generic error for unknown users and wrong passwords", async () => {
    const user = await createUser({ password: PASSWORD })

    const wrongPassword = await api()
      .post("/api/auth/login")
      .send({ email: user.email, password: "WrongPassword123!" })

    const unknownUser = await api()
      .post("/api/auth/login")
      .send({ email: uniqueEmail("missing"), password: PASSWORD })

    assert.equal(wrongPassword.status, 401)
    assert.equal(unknownUser.status, 401)
    assert.equal(wrongPassword.body.error.code, "INVALID_CREDENTIALS")
    assert.deepEqual(wrongPassword.body, unknownUser.body)
  })

  it("rejects malformed credentials with validation details", async () => {
    const res = await api()
      .post("/api/auth/login")
      .send({ email: "not-an-email" })

    assert.equal(res.status, 422)
    assert.equal(res.body.error.code, "VALIDATION_ERROR")
    assert.ok(res.body.error.details.some(({ field }) => field === "email"))
    assert.ok(res.body.error.details.some(({ field }) => field === "password"))
  })

  it("rejects pending, inactive, suspended and deleted accounts", async () => {
    for (const status of ["PENDING", "INACTIVE", "SUSPENDED"]) {
      const user = await createUser({ status, password: PASSWORD })
      const res = await api()
        .post("/api/auth/login")
        .send({ email: user.email, password: PASSWORD })

      assert.equal(res.status, 401, status)
      assert.equal(res.body.error.code, "INVALID_CREDENTIALS")
    }

    const deleted = await createUser({
      password: PASSWORD,
      deletedAt: new Date(),
    })

    const res = await api()
      .post("/api/auth/login")
      .send({ email: deleted.email, password: PASSWORD })

    assert.equal(res.status, 401)
  })

  it("normalizes email addresses before querying", async () => {
    const user = await createUser({ password: PASSWORD })

    const res = await api()
      .post("/api/auth/login")
      .send({ email: `  ${user.email.toUpperCase()}  `, password: PASSWORD })

    assert.equal(res.status, 200)
  })
})

describe("password validation", () => {
  it("enforces the password policy", async () => {
    const cases = [
      ["Short1!", "Password must be at least 8 characters long"],
      ["lowercase1!", "Password must contain an uppercase letter"],
      ["UPPERCASE1!", "Password must contain a lowercase letter"],
      ["NoNumbers!", "Password must contain a number"],
      ["NoSpecial1", "Password must contain a special character"],
    ]

    for (const [password, message] of cases) {
      const res = await api()
        .post("/api/auth/register")
        .send({ token: "unused-token", password })

      assert.equal(res.status, 422)
      assert.ok(
        res.body.error.details.some((detail) => detail.message === message),
        password
      )
    }
  })

  it("rejects passwords longer than 72 bytes", async () => {
    const res = await api()
      .post("/api/auth/register")
      .send({ token: "unused-token", password: `Aa1!${"é".repeat(40)}` })

    assert.equal(res.status, 422)
    assert.ok(
      res.body.error.details.some(({ message }) =>
        message.includes("72 UTF-8 bytes")
      )
    )
  })
})

describe("remember me", () => {
  it("uses 7 day and 30 day sessions", async () => {
    const user = await createUser({ password: PASSWORD })

    await loginAgent({ email: user.email, password: PASSWORD })
    await loginAgent({
      email: user.email,
      password: PASSWORD,
      rememberMe: true,
    })

    const sessions = await prisma.session.findMany({
      where: { userId: user.id },
      orderBy: { expiresAt: "asc" },
    })

    assert.equal(sessions.length, 2)

    const now = Date.now()
    assert.ok(
      Math.abs(sessions[0].expiresAt.getTime() - now - SESSION_TTL_MS) < 60000
    )
    assert.ok(
      Math.abs(
        sessions[1].expiresAt.getTime() - now - REMEMBER_ME_SESSION_TTL_MS
      ) < 60000
    )
  })
})

describe("access tokens", () => {
  it("rejects expired and incorrectly signed access tokens", async () => {
    const user = await createUser({ password: PASSWORD })
    const session = await prisma.session.create({
      data: {
        userId: user.id,
        refreshTokenHash: "a".repeat(64),
        expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      },
    })

    const baseClaims = {
      subject: user.id,
      algorithm: JWT_ALGORITHM,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    }

    const expired = jwt.sign({ sid: session.id }, env.JWT_SECRET, {
      ...baseClaims,
      expiresIn: -10,
    })

    const forged = jwt.sign({ sid: session.id }, "x".repeat(64), {
      ...baseClaims,
      expiresIn: 60,
    })

    for (const token of [expired, forged, "not-a-jwt"]) {
      const res = await api()
        .get("/api/auth/me")
        .set("Cookie", `access_token=${token}`)

      assert.equal(res.status, 401)
      assert.equal(res.body.error.code, "UNAUTHENTICATED")
    }
  })

  it("requires an access token on protected endpoints", async () => {
    const res = await api().get("/api/auth/me")

    assert.equal(res.status, 401)
  })

  it("stops accepting access tokens once the session is revoked", async () => {
    const user = await createUser({ password: PASSWORD })
    const { client, csrf, accessToken } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    const logout = await client
      .post("/api/auth/logout")
      .set("x-csrf-token", csrf)
    assert.equal(logout.status, 200)

    const res = await api()
      .get("/api/auth/me")
      .set("Cookie", `access_token=${accessToken}`)

    assert.equal(res.status, 401)
  })

  it("rejects access tokens whose session has expired", async () => {
    const user = await createUser({ password: PASSWORD })
    const { client, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    await prisma.session.updateMany({
      where: { userId: user.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    })

    const me = await client.get("/api/auth/me")
    const refresh = await client
      .post("/api/auth/refresh")
      .set("x-csrf-token", csrf)

    assert.equal(me.status, 401)
    assert.equal(refresh.status, 401)
  })

  it("blocks existing sessions once the account stops being active", async () => {
    for (const status of ["INACTIVE", "SUSPENDED"]) {
      const user = await createUser({ password: PASSWORD })
      const { client, csrf } = await loginAgent({
        email: user.email,
        password: PASSWORD,
      })

      assert.equal((await client.get("/api/auth/me")).status, 200)

      await prisma.user.update({
        where: { id: user.id },
        data: { status },
      })

      assert.equal((await client.get("/api/auth/me")).status, 401, status)
      assert.equal(
        (await client.post("/api/auth/refresh").set("x-csrf-token", csrf))
          .status,
        401
      )
    }

    const deleted = await createUser({ password: PASSWORD })
    const { client } = await loginAgent({
      email: deleted.email,
      password: PASSWORD,
    })

    await prisma.user.update({
      where: { id: deleted.id },
      data: { deletedAt: new Date() },
    })

    assert.equal((await client.get("/api/auth/me")).status, 401)
  })
})

describe("refresh tokens", () => {
  it("rotates the refresh token and invalidates the previous one", async () => {
    const user = await createUser({ password: PASSWORD })
    const { refreshToken, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    const cookies = `refresh_token=${refreshToken}; csrf_token=${csrf}`

    const first = await api()
      .post("/api/auth/refresh")
      .set("Cookie", cookies)
      .set("x-csrf-token", csrf)

    assert.equal(first.status, 200)
    assert.equal(first.body.message, "Session refreshed")

    const rotated = cookieValue(first, "refresh_token")
    assert.ok(rotated)
    assert.notEqual(rotated, refreshToken)

    const reuse = await api()
      .post("/api/auth/refresh")
      .set("Cookie", cookies)
      .set("x-csrf-token", csrf)

    assert.equal(reuse.status, 401)
    assert.equal(reuse.body.error.code, "INVALID_REFRESH_TOKEN")

    const accepted = await api()
      .post("/api/auth/refresh")
      .set("Cookie", `refresh_token=${rotated}; csrf_token=${csrf}`)
      .set("x-csrf-token", csrf)

    assert.equal(accepted.status, 200)
  })

  it("allows only one of two concurrent refreshes to rotate the token", async () => {
    const user = await createUser({ password: PASSWORD })
    const { refreshToken, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    const cookies = `refresh_token=${refreshToken}; csrf_token=${csrf}`

    const requests = [1, 2].map(() =>
      api()
        .post("/api/auth/refresh")
        .set("Cookie", cookies)
        .set("x-csrf-token", csrf)
    )

    const statuses = (await Promise.all(requests))
      .map(({ status }) => status)
      .sort()

    assert.deepEqual(statuses, [200, 401])
  })

  it("rejects unknown and revoked refresh tokens", async () => {
    const unknown = await api()
      .post("/api/auth/refresh")
      .set("Cookie", `refresh_token=${"a".repeat(64)}; csrf_token=abc`)
      .set("x-csrf-token", "abc")

    assert.equal(unknown.status, 401)

    const user = await createUser({ password: PASSWORD })
    const { client, refreshToken, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    await client.post("/api/auth/logout").set("x-csrf-token", csrf)

    const revoked = await api()
      .post("/api/auth/refresh")
      .set("Cookie", `refresh_token=${refreshToken}; csrf_token=${csrf}`)
      .set("x-csrf-token", csrf)

    assert.equal(revoked.status, 401)
  })

  it("keeps the absolute session expiry after rotating", async () => {
    const user = await createUser({ password: PASSWORD })
    const { refreshToken, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    const before = await prisma.session.findFirst({
      where: { userId: user.id },
    })

    const res = await api()
      .post("/api/auth/refresh")
      .set("Cookie", `refresh_token=${refreshToken}; csrf_token=${csrf}`)
      .set("x-csrf-token", csrf)

    assert.equal(res.status, 200)

    const after = await prisma.session.findFirst({
      where: { userId: user.id },
    })

    assert.equal(
      before.expiresAt.getTime(),
      after.expiresAt.getTime(),
      "refresh must not extend the session lifetime"
    )
  })
})

describe("logout and current user", () => {
  it("clears cookies on logout and blocks further access", async () => {
    const user = await createUser({ password: PASSWORD })
    const { client, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    const me = await client.get("/api/auth/me")
    assert.equal(me.status, 200)
    assert.equal(me.body.data.user.email, user.email)
    assert.ok(me.body.data.user.permissions.includes("leads:read"))
    assert.equal(me.body.data.user.passwordHash, undefined)

    const logout = await client
      .post("/api/auth/logout")
      .set("x-csrf-token", csrf)

    assert.equal(logout.status, 200)
    assert.ok(
      logout.headers["set-cookie"].every((cookie) =>
        cookie.includes("Expires=Thu, 01 Jan 1970")
      )
    )

    assert.equal((await client.get("/api/auth/me")).status, 401)
  })

  it("returns the current role and permissions", async () => {
    const user = await createUser({
      password: PASSWORD,
      role: "SALES_MANAGER",
    })
    const { client } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    const res = await client.get("/api/auth/me")

    assert.equal(res.status, 200)
    assert.deepEqual(res.body.data.user.role.name, "SALES_MANAGER")
    assert.deepEqual(res.body.data.user.permissions, [
      "chat:read",
      "chat:send",
      "dashboard:read",
      "followups:create",
      "followups:read",
      "followups:update",
      "leads:assign",
      "leads:create",
      "leads:read",
      "leads:update",
      "reports:read",
      "users:invite",
      "users:read",
    ])
  })
})
