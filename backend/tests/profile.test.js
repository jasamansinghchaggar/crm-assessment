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

describe("profile", () => {
  it("updates the caller's name", async () => {
    const user = await createUser({ password: PASSWORD, name: "Old Name" })
    const { client, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    const res = await client
      .patch("/api/auth/profile")
      .set("x-csrf-token", csrf)
      .send({ name: "New Name" })

    assert.equal(res.status, 200)
    assert.equal(res.body.message, "Profile updated")
    assert.equal(res.body.data.user.name, "New Name")
    assert.equal(res.body.data.user.email, user.email)
    assert.equal(res.body.data.user.passwordHash, undefined)

    const stored = await prisma.user.findUnique({ where: { id: user.id } })
    assert.equal(stored.name, "New Name")
    assert.equal(stored.email, user.email)

    assert.equal((await client.get("/api/auth/me")).status, 200)
  })

  it("keeps the name unchanged when the same value is sent", async () => {
    const user = await createUser({ password: PASSWORD, name: "Same Name" })
    const { client, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    const res = await client
      .patch("/api/auth/profile")
      .set("x-csrf-token", csrf)
      .send({ name: "Same Name" })

    assert.equal(res.status, 200)
    assert.equal(res.body.data.user.name, "Same Name")
  })

  it("refuses to change the email address", async () => {
    const user = await createUser({ password: PASSWORD })
    const other = await createUser({ password: PASSWORD })
    const { client, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    const res = await client
      .patch("/api/auth/profile")
      .set("x-csrf-token", csrf)
      .send({ name: "Renamed", email: other.email })

    assert.equal(res.status, 422)
    assert.equal(res.body.error.code, "VALIDATION_ERROR")

    const stored = await prisma.user.findUnique({ where: { id: user.id } })
    assert.equal(stored.email, user.email)
    assert.equal(stored.name, user.name)
  })

  it("refuses an email that is not in use as well", async () => {
    const user = await createUser({ password: PASSWORD })
    const { client, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    const res = await client
      .patch("/api/auth/profile")
      .set("x-csrf-token", csrf)
      .send({ email: "brand-new@example.com" })

    assert.equal(res.status, 422)

    const stored = await prisma.user.findUnique({ where: { id: user.id } })
    assert.equal(stored.email, user.email)
  })

  it("rejects an empty name", async () => {
    const user = await createUser({ password: PASSWORD })
    const { client, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    const res = await client
      .patch("/api/auth/profile")
      .set("x-csrf-token", csrf)
      .send({ name: "   " })

    assert.equal(res.status, 422)
    assert.equal(res.body.error.code, "VALIDATION_ERROR")
    assert.equal(res.body.error.details[0].field, "name")
  })

  it("requires a name", async () => {
    const user = await createUser({ password: PASSWORD })
    const { client, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    const res = await client
      .patch("/api/auth/profile")
      .set("x-csrf-token", csrf)
      .send({})

    assert.equal(res.status, 422)
    assert.equal(res.body.error.details[0].field, "name")
  })

  it("refuses fields outside name", async () => {
    const user = await createUser({ password: PASSWORD })
    const { client, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    const res = await client
      .patch("/api/auth/profile")
      .set("x-csrf-token", csrf)
      .send({ name: "Admin", role: "ADMIN", status: "ACTIVE" })

    assert.equal(res.status, 422)

    const stored = await prisma.user.findUnique({
      where: { id: user.id },
      include: { role: true },
    })
    assert.equal(stored.role.name, "SALES_REP")
    assert.equal(stored.name, user.name)
  })

  it("requires authentication", async () => {
    const res = await api()
      .patch("/api/auth/profile")
      .send({ name: "No One" })

    assert.equal(res.status, 401)
    assert.equal(res.body.error.code, "UNAUTHENTICATED")
  })

  it("requires a CSRF token", async () => {
    const user = await createUser({ password: PASSWORD })
    const { client } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    const res = await client.patch("/api/auth/profile").send({ name: "Nope" })

    assert.equal(res.status, 403)
    assert.equal(res.body.error.code, "CSRF_TOKEN_INVALID")
  })
})
