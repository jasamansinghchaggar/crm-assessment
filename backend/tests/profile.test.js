import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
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
  it("updates the caller's name and email", async () => {
    const user = await createUser({ password: PASSWORD, name: "Old Name" })
    const { client, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    const res = await client
      .patch("/api/auth/profile")
      .set("x-csrf-token", csrf)
      .send({ name: "New Name", email: "new.address@example.com" })

    assert.equal(res.status, 200)
    assert.equal(res.body.message, "Profile updated")
    assert.equal(res.body.data.user.name, "New Name")
    assert.equal(res.body.data.user.email, "new.address@example.com")
    assert.equal(res.body.data.user.passwordHash, undefined)

    const stored = await prisma.user.findUnique({ where: { id: user.id } })
    assert.equal(stored.name, "New Name")
    assert.equal(stored.email, "new.address@example.com")

    assert.equal((await client.get("/api/auth/me")).status, 200)
  })

  it("normalizes a mixed-case email before storing it", async () => {
    const user = await createUser({ password: PASSWORD })
    const { client, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })
    const target = `Mixed.Case.${randomUUID()}@Example.COM`

    const res = await client
      .patch("/api/auth/profile")
      .set("x-csrf-token", csrf)
      .send({ email: `  ${target}  ` })

    assert.equal(res.status, 200)
    assert.equal(res.body.data.user.email, target.toLowerCase())
  })

  it("accepts the current email without a duplicate conflict", async () => {
    const user = await createUser({ password: PASSWORD })
    const { client, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    const res = await client
      .patch("/api/auth/profile")
      .set("x-csrf-token", csrf)
      .send({ name: "Renamed", email: user.email })

    assert.equal(res.status, 200)
    assert.equal(res.body.data.user.email, user.email)
  })

  it("rejects an email another account already uses", async () => {
    const user = await createUser({ password: PASSWORD })
    const other = await createUser({ password: PASSWORD })
    const { client, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    const res = await client
      .patch("/api/auth/profile")
      .set("x-csrf-token", csrf)
      .send({ email: other.email })

    assert.equal(res.status, 409)
    assert.equal(res.body.error.code, "DUPLICATE_EMAIL")

    const stored = await prisma.user.findUnique({ where: { id: user.id } })
    assert.equal(stored.email, user.email)
  })

  it("clears the verification time when the email changes", async () => {
    const user = await createUser({ password: PASSWORD })
    assert.ok(user.emailVerifiedAt)

    const { client, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    await client
      .patch("/api/auth/profile")
      .set("x-csrf-token", csrf)
      .send({ email: "changed@example.com" })

    const stored = await prisma.user.findUnique({ where: { id: user.id } })
    assert.equal(stored.emailVerifiedAt, null)
  })

  it("rejects an invalid email and an empty name", async () => {
    const user = await createUser({ password: PASSWORD })
    const { client, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    const res = await client
      .patch("/api/auth/profile")
      .set("x-csrf-token", csrf)
      .send({ name: "   ", email: "not-an-email" })

    assert.equal(res.status, 422)
    assert.equal(res.body.error.code, "VALIDATION_ERROR")

    const fields = res.body.error.details.map((detail) => detail.field)
    assert.ok(fields.includes("name"))
    assert.ok(fields.includes("email"))
  })

  it("requires at least one field", async () => {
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
  })

  it("refuses fields outside name and email", async () => {
    const user = await createUser({ password: PASSWORD })
    const { client, csrf } = await loginAgent({
      email: user.email,
      password: PASSWORD,
    })

    const res = await client
      .patch("/api/auth/profile")
      .set("x-csrf-token", csrf)
      .send({ role: "ADMIN", status: "ACTIVE" })

    assert.equal(res.status, 422)

    const stored = await prisma.user.findUnique({
      where: { id: user.id },
      include: { role: true },
    })
    assert.equal(stored.role.name, "SALES_REP")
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
