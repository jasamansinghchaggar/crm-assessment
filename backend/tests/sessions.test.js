import assert from "node:assert/strict"
import { after, before, beforeEach, describe, it } from "node:test"
import {
  closeDatabase,
  createUser,
  prisma,
  resetDatabase,
  seedRoles,
} from "./helpers/database.js"
import { api, loginAgent, resetRateLimits } from "./helpers/http.js"

const PASSWORD = "Password123!"

before(async () => {
  await resetDatabase()
  await seedRoles()
})

beforeEach(() => resetRateLimits())

after(() => closeDatabase())

describe("session management", () => {
  it("lists only the current user's active sessions without sensitive data", async () => {
    const user = await createUser({ password: PASSWORD })
    const other = await createUser({ password: PASSWORD })

    const first = await loginAgent({ email: user.email, password: PASSWORD })
    await loginAgent({ email: user.email, password: PASSWORD })
    await loginAgent({ email: other.email, password: PASSWORD })

    const res = await first.client.get("/api/auth/sessions")

    assert.equal(res.status, 200)
    assert.equal(res.body.data.sessions.length, 2)
    assert.equal(
      res.body.data.sessions.filter((session) => session.current).length,
      1
    )

    const serialized = JSON.stringify(res.body)
    assert.ok(!serialized.includes("refreshTokenHash"))
    assert.ok(!serialized.includes("tokenHash"))
    assert.ok(!serialized.includes(first.refreshToken))
  })

  it("does not let a user revoke another user's session", async () => {
    const owner = await createUser({ password: PASSWORD })
    const attacker = await createUser({ password: PASSWORD })

    const ownerLogin = await loginAgent({
      email: owner.email,
      password: PASSWORD,
    })
    const attackerLogin = await loginAgent({
      email: attacker.email,
      password: PASSWORD,
    })

    const ownerSessions = await ownerLogin.client.get("/api/auth/sessions")
    const ownerSession = ownerSessions.body.data.sessions[0]

    const res = await attackerLogin.client
      .delete(`/api/auth/sessions/${ownerSession.id}`)
      .set("x-csrf-token", attackerLogin.csrf)

    assert.equal(res.status, 404)
    assert.equal((await ownerLogin.client.get("/api/auth/me")).status, 200)
  })

  it("revokes another session of the same user", async () => {
    const user = await createUser({ password: PASSWORD })
    const first = await loginAgent({ email: user.email, password: PASSWORD })
    const second = await loginAgent({ email: user.email, password: PASSWORD })

    const sessions = await first.client.get("/api/auth/sessions")
    const other = sessions.body.data.sessions.find(
      (session) => !session.current
    )

    const res = await first.client
      .delete(`/api/auth/sessions/${other.id}`)
      .set("x-csrf-token", first.csrf)

    assert.equal(res.status, 200)
    assert.equal((await second.client.get("/api/auth/me")).status, 401)
    assert.equal((await first.client.get("/api/auth/me")).status, 200)
  })

  it("clears cookies when the current session is revoked", async () => {
    const user = await createUser({ password: PASSWORD })
    const { client, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    const sessions = await client.get("/api/auth/sessions")
    const current = sessions.body.data.sessions.find(
      (session) => session.current
    )

    const res = await client
      .delete(`/api/auth/sessions/${current.id}`)
      .set("x-csrf-token", csrf)

    assert.equal(res.status, 200)
    assert.ok(
      res.headers["set-cookie"].every((cookie) =>
        cookie.includes("Expires=Thu, 01 Jan 1970")
      )
    )
    assert.equal((await client.get("/api/auth/me")).status, 401)
  })

  it("logs out of every device", async () => {
    const user = await createUser({ password: PASSWORD })
    const first = await loginAgent({ email: user.email, password: PASSWORD })
    const second = await loginAgent({ email: user.email, password: PASSWORD })

    const res = await first.client
      .post("/api/auth/logout-all")
      .set("x-csrf-token", first.csrf)

    assert.equal(res.status, 200)
    assert.equal((await first.client.get("/api/auth/me")).status, 401)
    assert.equal((await second.client.get("/api/auth/me")).status, 401)

    const active = await prisma.session.count({
      where: { userId: user.id, revokedAt: null },
    })
    assert.equal(active, 0)
  })

  it("requires authentication", async () => {
    assert.equal((await api().get("/api/auth/sessions")).status, 401)
  })
})
