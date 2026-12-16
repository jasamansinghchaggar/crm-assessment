import assert from "node:assert/strict"
import { after, before, beforeEach, describe, it } from "node:test"
import { PASSWORD_RESET_TTL_MS } from "@/constants/auth.js"
import {
  closeDatabase,
  createUser,
  prisma,
  resetDatabase,
  seedRoles,
  uniqueEmail,
} from "./helpers/database.js"
import { api, loginAgent, mockEmails, resetRateLimits } from "./helpers/http.js"

const PASSWORD = "Password123!"
const GENERIC_MESSAGE =
  "If an account exists for that email, a password reset link has been sent"

let emails

before(async () => {
  await resetDatabase()
  await seedRoles()
  emails = mockEmails()
})

beforeEach(() => resetRateLimits())

after(async () => {
  emails.restore()
  await closeDatabase()
})

async function forgot(email) {
  return api().post("/api/auth/forgot-password").send({ email })
}

describe("password recovery", () => {
  it("returns a generic response and only emails known accounts", async () => {
    const user = await createUser({ password: PASSWORD })
    const sentBefore = emails.messages.length

    const known = await forgot(user.email)
    const unknown = await forgot(uniqueEmail("unknown"))

    assert.equal(known.status, 200)
    assert.equal(unknown.status, 200)
    assert.equal(known.body.message, GENERIC_MESSAGE)
    assert.equal(unknown.body.message, GENERIC_MESSAGE)
    assert.equal(emails.messages.length, sentBefore + 1)
    assert.equal(emails.messages.at(-1).to, user.email)

    const resetToken = await prisma.passwordResetToken.findFirst({
      where: { userId: user.id },
    })
    const token = emails.lastToken()

    assert.ok(token)
    assert.equal(resetToken.tokenHash.length, 64)
    assert.notEqual(resetToken.tokenHash, token)
    assert.ok(
      Math.abs(
        resetToken.expiresAt.getTime() - Date.now() - PASSWORD_RESET_TTL_MS
      ) < 60000
    )
  })

  it("resets the password, revokes sessions and rejects token reuse", async () => {
    const user = await createUser({ password: PASSWORD })
    await loginAgent({ email: user.email, password: PASSWORD })

    await forgot(user.email)
    const token = emails.lastToken()

    const reset = await api()
      .post("/api/auth/reset-password")
      .send({ token, password: "Recovered123!" })

    assert.equal(reset.status, 200)

    const sessions = await prisma.session.findMany({
      where: { userId: user.id },
    })
    assert.ok(sessions.every((session) => session.revokedAt))

    const newPassword = await loginAgent({
      email: user.email,
      password: "Recovered123!",
    })
    assert.equal(newPassword.res.status, 200)

    const oldPassword = await api()
      .post("/api/auth/login")
      .send({ email: user.email, password: PASSWORD })
    assert.equal(oldPassword.status, 401)

    const reuse = await api()
      .post("/api/auth/reset-password")
      .send({ token, password: "Another123!" })

    assert.equal(reuse.status, 400)
    assert.equal(reuse.body.error.code, "INVALID_RESET_TOKEN")
  })

  it("rejects unknown and expired reset tokens", async () => {
    const unknown = await api()
      .post("/api/auth/reset-password")
      .send({ token: "not-a-real-token", password: "Another123!" })

    assert.equal(unknown.status, 400)

    const user = await createUser({ password: PASSWORD })
    await forgot(user.email)
    const token = emails.lastToken()

    await prisma.passwordResetToken.updateMany({
      where: { userId: user.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    })

    const expired = await api()
      .post("/api/auth/reset-password")
      .send({ token, password: "Another123!" })

    assert.equal(expired.status, 400)
  })

  it("invalidates previous reset tokens when a new one is issued", async () => {
    const user = await createUser({ password: PASSWORD })

    await forgot(user.email)
    const firstToken = emails.lastToken()

    await forgot(user.email)
    const secondToken = emails.lastToken()

    const first = await api()
      .post("/api/auth/reset-password")
      .send({ token: firstToken, password: "Another123!" })

    assert.equal(first.status, 400)

    const second = await api()
      .post("/api/auth/reset-password")
      .send({ token: secondToken, password: "Another123!" })

    assert.equal(second.status, 200)
  })

  it("validates the submitted password", async () => {
    const user = await createUser({ password: PASSWORD })
    await forgot(user.email)

    const res = await api()
      .post("/api/auth/reset-password")
      .send({ token: emails.lastToken(), password: "weak" })

    assert.equal(res.status, 422)
    assert.equal(res.body.error.code, "VALIDATION_ERROR")
  })
})

describe("password changes", () => {
  it("requires the current password and validates the new one", async () => {
    const user = await createUser({ password: PASSWORD })
    const { client, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    const wrongCurrent = await client
      .patch("/api/auth/change-password")
      .set("x-csrf-token", csrf)
      .send({
        currentPassword: "WrongPassword123!",
        newPassword: "Another123!",
      })

    assert.equal(wrongCurrent.status, 400)
    assert.equal(wrongCurrent.body.error.code, "INVALID_CURRENT_PASSWORD")

    const weakNew = await client
      .patch("/api/auth/change-password")
      .set("x-csrf-token", csrf)
      .send({ currentPassword: PASSWORD, newPassword: "weak" })

    assert.equal(weakNew.status, 422)
  })

  it("revokes other sessions by default", async () => {
    const user = await createUser({ password: PASSWORD })
    const first = await loginAgent({ email: user.email, password: PASSWORD })
    const second = await loginAgent({ email: user.email, password: PASSWORD })

    const res = await first.client
      .patch("/api/auth/change-password")
      .set("x-csrf-token", first.csrf)
      .send({ currentPassword: PASSWORD, newPassword: "Another123!" })

    assert.equal(res.status, 200)
    assert.equal((await first.client.get("/api/auth/me")).status, 200)
    assert.equal((await second.client.get("/api/auth/me")).status, 401)

    const login = await loginAgent({
      email: user.email,
      password: "Another123!",
    })
    assert.equal(login.res.status, 200)
  })

  it("keeps other sessions when revokeOtherSessions is false", async () => {
    const user = await createUser({ password: PASSWORD })
    const first = await loginAgent({ email: user.email, password: PASSWORD })
    const second = await loginAgent({ email: user.email, password: PASSWORD })

    const res = await first.client
      .patch("/api/auth/change-password")
      .set("x-csrf-token", first.csrf)
      .send({
        currentPassword: PASSWORD,
        newPassword: "Another123!",
        revokeOtherSessions: false,
      })

    assert.equal(res.status, 200)
    assert.equal((await first.client.get("/api/auth/me")).status, 200)
    assert.equal((await second.client.get("/api/auth/me")).status, 200)
  })

  it("requires authentication", async () => {
    const res = await api().patch("/api/auth/change-password").send({
      currentPassword: PASSWORD,
      newPassword: "Another123!",
    })

    assert.equal(res.status, 401)
  })
})
