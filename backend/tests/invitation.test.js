import assert from "node:assert/strict"
import { after, before, beforeEach, describe, it } from "node:test"
import { INVITATION_TTL_MS } from "@/constants/auth.js"
import {
  closeDatabase,
  createUser,
  getRole,
  prisma,
  resetDatabase,
  seedRoles,
  uniqueEmail,
} from "./helpers/database.js"
import { api, loginAgent, mockEmails, resetRateLimits } from "./helpers/http.js"
import { verifyPassword } from "@/utils/password.js"

const PASSWORD = "Password123!"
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

async function adminSession() {
  const admin = await createUser({ role: "ADMIN", password: PASSWORD })
  return loginAgent({ email: admin.email, password: PASSWORD })
}

async function createInvitation({ client, csrf, email, role = "SALES_REP" }) {
  const roleRecord = await getRole(role)

  return client
    .post("/api/invitations")
    .set("x-csrf-token", csrf)
    .send({ email, roleId: roleRecord.id })
}

describe("invitations", () => {
  it("creates a pending user and stores only a hashed invitation token", async () => {
    const { client, csrf } = await adminSession()
    const email = uniqueEmail("invitee")

    const res = await createInvitation({ client, csrf, email })

    assert.equal(res.status, 201)
    assert.equal(res.body.data.invitation.email, email)
    assert.equal(res.body.data.invitation.token, undefined)

    const user = await prisma.user.findUnique({ where: { email } })
    assert.equal(user.status, "PENDING")
    assert.equal(user.passwordHash, null)

    const invitation = await prisma.invitation.findFirst({ where: { email } })
    const token = emails.lastToken()

    assert.ok(token)
    assert.equal(invitation.tokenHash.length, 64)
    assert.notEqual(invitation.tokenHash, token)
    assert.ok(
      Math.abs(
        invitation.expiresAt.getTime() - Date.now() - INVITATION_TTL_MS
      ) < 60000
    )
    assert.equal(emails.messages.at(-1).to, email)
  })

  it("verifies an invitation without consuming it", async () => {
    const { client, csrf } = await adminSession()
    const email = uniqueEmail("verify")
    await createInvitation({ client, csrf, email })

    const token = emails.lastToken()

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const res = await api().post("/api/invitations/verify").send({ token })

      assert.equal(res.status, 200)
      assert.equal(res.body.data.invitation.email, email)
      assert.equal(res.body.data.invitation.role, "SALES_REP")
    }

    const invitation = await prisma.invitation.findFirst({ where: { email } })
    assert.equal(invitation.acceptedAt, null)
  })

  it("registers the invited user and activates the account", async () => {
    const { client, csrf } = await adminSession()
    const email = uniqueEmail("register")
    await createInvitation({ client, csrf, email })

    const token = emails.lastToken()

    const res = await api()
      .post("/api/auth/register")
      .send({ token, name: "New Rep", password: "BrandNew123!" })

    assert.equal(res.status, 201)
    assert.equal(res.body.data.user.email, email)

    const user = await prisma.user.findUnique({ where: { email } })
    assert.equal(user.status, "ACTIVE")
    assert.equal(user.name, "New Rep")
    assert.ok(user.emailVerifiedAt)
    assert.ok(await verifyPassword("BrandNew123!", user.passwordHash))

    const invitation = await prisma.invitation.findFirst({ where: { email } })
    assert.ok(invitation.acceptedAt)

    const login = await loginAgent({ email, password: "BrandNew123!" })
    assert.equal(login.res.status, 200)
    assert.equal(login.res.body.data.user.role.name, "SALES_REP")
  })

  it("rejects an invitation token that was already used", async () => {
    const { client, csrf } = await adminSession()
    const email = uniqueEmail("reuse")
    await createInvitation({ client, csrf, email })

    const token = emails.lastToken()
    const body = { token, password: "BrandNew123!" }

    assert.equal(
      (await api().post("/api/auth/register").send(body)).status,
      201
    )

    const reuse = await api().post("/api/auth/register").send(body)

    assert.equal(reuse.status, 400)
    assert.equal(reuse.body.error.code, "INVALID_INVITATION")
  })

  it("rejects expired invitations", async () => {
    const { client, csrf } = await adminSession()
    const email = uniqueEmail("expired")
    await createInvitation({ client, csrf, email })

    const token = emails.lastToken()

    await prisma.invitation.updateMany({
      where: { email },
      data: { expiresAt: new Date(Date.now() - 1000) },
    })

    const verify = await api().post("/api/invitations/verify").send({ token })
    const register = await api()
      .post("/api/auth/register")
      .send({ token, password: "BrandNew123!" })

    assert.equal(verify.status, 400)
    assert.equal(register.status, 400)
  })

  it("resends an invitation and invalidates the previous token", async () => {
    const { client, csrf } = await adminSession()
    const email = uniqueEmail("resend")
    const created = await createInvitation({ client, csrf, email })
    const invitationId = created.body.data.invitation.id
    const firstToken = emails.lastToken()

    const resend = await client
      .post(`/api/invitations/${invitationId}/resend`)
      .set("x-csrf-token", csrf)

    assert.equal(resend.status, 200)

    const secondToken = emails.lastToken()
    assert.notEqual(firstToken, secondToken)

    const oldToken = await api()
      .post("/api/invitations/verify")
      .send({ token: firstToken })
    const newToken = await api()
      .post("/api/invitations/verify")
      .send({ token: secondToken })

    assert.equal(oldToken.status, 400)
    assert.equal(newToken.status, 200)

    const previous = await prisma.invitation.findUnique({
      where: { id: invitationId },
    })
    assert.ok(previous.revokedAt)
  })

  it("does not resend an accepted invitation", async () => {
    const { client, csrf } = await adminSession()
    const email = uniqueEmail("accepted")
    const created = await createInvitation({ client, csrf, email })
    const invitationId = created.body.data.invitation.id

    await api()
      .post("/api/auth/register")
      .send({ token: emails.lastToken(), password: "BrandNew123!" })

    const res = await client
      .post(`/api/invitations/${invitationId}/resend`)
      .set("x-csrf-token", csrf)

    assert.equal(res.status, 409)
    assert.equal(res.body.error.code, "INVITATION_ALREADY_ACCEPTED")
  })

  it("rejects inviting an email that already has an account", async () => {
    const { client, csrf } = await adminSession()
    const user = await createUser()

    const res = await createInvitation({
      client,
      csrf,
      email: user.email,
    })

    assert.equal(res.status, 409)
    assert.equal(res.body.error.code, "EMAIL_ALREADY_REGISTERED")
  })

  it("keeps invitations recoverable when email delivery fails", async () => {
    const { client, csrf } = await adminSession()
    const email = uniqueEmail("mailfail")
    emails.failNextDelivery()

    const failed = await createInvitation({ client, csrf, email })

    assert.equal(failed.status, 502)
    assert.equal(failed.body.error.code, "EMAIL_DELIVERY_FAILED")

    const invitation = await prisma.invitation.findFirst({ where: { email } })
    assert.ok(invitation.revokedAt)

    emails.stopFailing()

    const resent = await client
      .post(`/api/invitations/${invitation.id}/resend`)
      .set("x-csrf-token", csrf)

    assert.equal(resent.status, 200)

    const verify = await api()
      .post("/api/invitations/verify")
      .send({ token: emails.lastToken() })

    assert.equal(verify.status, 200)
  })

  it("revokes a pending invitation and clears its link", async () => {
    const { client, csrf } = await adminSession()
    const email = uniqueEmail("revoke")
    const created = await createInvitation({ client, csrf, email })
    const invitationId = created.body.data.invitation.id
    const token = emails.lastToken()

    const res = await client
      .post(`/api/invitations/${invitationId}/revoke`)
      .set("x-csrf-token", csrf)

    assert.equal(res.status, 200)
    assert.equal(res.body.data.invitation.id, invitationId)

    const invitation = await prisma.invitation.findUnique({
      where: { id: invitationId },
    })
    assert.ok(invitation)
    assert.ok(invitation.revokedAt)
    assert.equal(invitation.acceptedAt, null)

    const verify = await api().post("/api/invitations/verify").send({ token })
    const register = await api()
      .post("/api/auth/register")
      .send({ token, password: "BrandNew123!" })

    assert.equal(verify.status, 400)
    assert.equal(verify.body.error.code, "INVALID_INVITATION")
    assert.equal(register.status, 400)
    assert.equal(register.body.error.code, "INVALID_INVITATION")

    const list = await client.get("/api/invitations")
    const row = list.body.data.invitations.find(({ id }) => id === invitationId)
    assert.equal(row.status, "REVOKED")
    assert.equal(row.canRevoke, false)
    assert.equal(row.canResend, false)

    const again = await client
      .post(`/api/invitations/${invitationId}/revoke`)
      .set("x-csrf-token", csrf)
    assert.equal(again.status, 200)
  })

  it("does not revoke an accepted invitation", async () => {
    const { client, csrf } = await adminSession()
    const email = uniqueEmail("revokeaccepted")
    const created = await createInvitation({ client, csrf, email })
    const invitationId = created.body.data.invitation.id

    await api()
      .post("/api/auth/register")
      .send({ token: emails.lastToken(), password: "BrandNew123!" })

    const res = await client
      .post(`/api/invitations/${invitationId}/revoke`)
      .set("x-csrf-token", csrf)

    assert.equal(res.status, 409)
    assert.equal(res.body.error.code, "INVITATION_ALREADY_ACCEPTED")
  })

  it("returns 404 when revoking an unknown invitation", async () => {
    const { client, csrf } = await adminSession()

    const res = await client
      .post("/api/invitations/missing-invitation/revoke")
      .set("x-csrf-token", csrf)

    assert.equal(res.status, 404)
    assert.equal(res.body.error.code, "INVITATION_NOT_FOUND")
  })

  it("normalizes invited email addresses", async () => {
    const { client, csrf } = await adminSession()
    const email = uniqueEmail("MixedCase")

    const res = await createInvitation({
      client,
      csrf,
      email: email.toUpperCase(),
    })

    assert.equal(res.status, 201)
    assert.equal(res.body.data.invitation.email, email.toLowerCase())

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    })
    assert.ok(user)
  })
})
