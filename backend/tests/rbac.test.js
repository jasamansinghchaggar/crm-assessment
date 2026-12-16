import assert from "node:assert/strict"
import { after, before, beforeEach, describe, it } from "node:test"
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

async function invite(client, csrf, { email, roleId }) {
  return client
    .post("/api/invitations")
    .set("x-csrf-token", csrf)
    .send({ email, roleId })
}

describe("role based access control", () => {
  it("returns 401 when an unauthenticated user tries to invite", async () => {
    const role = await getRole("SALES_REP")

    const res = await api()
      .post("/api/invitations")
      .send({ email: uniqueEmail("anon"), roleId: role.id })

    assert.equal(res.status, 401)
  })

  it("returns 403 when the role lacks users:invite", async () => {
    const viewer = await createUser({ password: PASSWORD, role: "VIEWER" })
    const { client, csrf } = await loginAgent({
      email: viewer.email,
      password: PASSWORD,
    })

    const res = await invite(client, csrf, {
      email: uniqueEmail("denied"),
      roleId: (await getRole("SALES_REP")).id,
    })

    assert.equal(res.status, 403)
    assert.equal(res.body.error.code, "FORBIDDEN")
  })

  it("prevents a manager from assigning a more privileged role", async () => {
    const manager = await createUser({
      password: PASSWORD,
      role: "SALES_MANAGER",
    })
    const { client, csrf } = await loginAgent({
      email: manager.email,
      password: PASSWORD,
    })

    const res = await invite(client, csrf, {
      email: uniqueEmail("escalation"),
      roleId: (await getRole("ADMIN")).id,
    })

    assert.equal(res.status, 403)
    assert.equal(res.body.error.code, "ROLE_NOT_ALLOWED")
  })

  it("allows a manager to invite a role within their own permissions", async () => {
    const manager = await createUser({
      password: PASSWORD,
      role: "SALES_MANAGER",
    })
    const { client, csrf } = await loginAgent({
      email: manager.email,
      password: PASSWORD,
    })

    const email = uniqueEmail("rep")
    const res = await invite(client, csrf, {
      email,
      roleId: (await getRole("SALES_REP")).id,
    })

    assert.equal(res.status, 201)
    assert.equal(res.body.data.invitation.email, email)

    const created = await prisma.user.findUnique({ where: { email } })
    assert.equal(created.status, "PENDING")
    assert.equal(created.passwordHash, null)
  })

  it("keeps working when permissions are read from the database", async () => {
    const manager = await createUser({
      password: PASSWORD,
      role: "SALES_MANAGER",
    })
    const { client, csrf } = await loginAgent({
      email: manager.email,
      password: PASSWORD,
    })

    const role = await getRole("SALES_MANAGER")
    const permission = await prisma.permission.findUniqueOrThrow({
      where: { name: "users:invite" },
    })

    await prisma.rolePermission.deleteMany({
      where: { roleId: role.id, permissionId: permission.id },
    })

    const denied = await invite(client, csrf, {
      email: uniqueEmail("revoked"),
      roleId: (await getRole("SALES_REP")).id,
    })

    assert.equal(denied.status, 403)

    const me = await client.get("/api/auth/me")
    assert.ok(!me.body.data.user.permissions.includes("users:invite"))

    await prisma.rolePermission.create({
      data: { roleId: role.id, permissionId: permission.id },
    })

    const allowed = await invite(client, csrf, {
      email: uniqueEmail("restored"),
      roleId: (await getRole("SALES_REP")).id,
    })

    assert.equal(allowed.status, 201)
  })
})
