import assert from "node:assert/strict"
import { after, before, it } from "node:test"

process.env.APP_ENV = "staging"

const { env } = await import("@/config/env.js")
const { seedDemoFixtures } = await import("@/services/demo-seed.service.js")
const { closeDatabase, createUser, prisma, resetDatabase } =
  await import("./helpers/database.js")
const { agent, api, cookieValue, csrfFrom, loginAgent, mockEmails } =
  await import("./helpers/http.js")

let emails

before(async () => {
  await resetDatabase()
  await seedDemoFixtures()
  emails = mockEmails()
})

after(async () => {
  emails?.restore()
  await closeDatabase()
})

it("adds fictional records idempotently and preserves changes after seeding again", async () => {
  await prisma.lead.update({
    where: { id: "demo-lead-open" },
    data: { value: "128000.50" },
  })
  await seedDemoFixtures()
  assert.equal(await prisma.user.count(), 5)
  assert.equal(await prisma.lead.count(), 4)
  assert.equal(await prisma.interaction.count(), 1)
  assert.equal(await prisma.followUp.count(), 1)
  const lead = await prisma.lead.findUniqueOrThrow({
    where: { id: "demo-lead-open" },
  })
  assert.equal(lead.value.toFixed(2), "128000.50")
})

it("starts a demo and switches among all four scoped roles with rotated cookies", async () => {
  const client = agent()
  await client.post("/api/auth/demo").expect(403)
  const started = await client
    .post("/api/auth/demo")
    .set("origin", env.FRONTEND_ORIGIN)
    .expect(200)
  const access = cookieValue(started, "access_token")
  const csrf = csrfFrom(started)
  assert.equal(started.body.data.user.role.systemKey, "SALES_REP")
  assert.equal(started.body.data.user.isDemo, true)
  assert.equal(
    (await client.get("/api/leads").expect(200)).body.data.leads.length,
    2
  )

  await client.post("/api/auth/demo/role").send({ role: "ADMIN" }).expect(403)
  await client
    .post("/api/auth/demo/role")
    .set("x-csrf-token", csrf)
    .send({ role: "OTHER" })
    .expect(422)

  for (const role of ["ADMIN", "SALES_MANAGER", "VIEWER", "SALES_REP"]) {
    const switched = await client
      .post("/api/auth/demo/role")
      .set("x-csrf-token", csrf)
      .send({ role })
      .expect(200)
    assert.equal(switched.body.data.user.role.systemKey, role)
    assert.equal(switched.body.data.user.isDemo, true)
    const current = await client.get("/api/auth/me").expect(200)
    assert.equal(current.body.data.user.role.systemKey, role)
    const leadCounts = { ADMIN: 4, SALES_MANAGER: 3, VIEWER: 4, SALES_REP: 2 }
    const list = await client.get("/api/leads").expect(200)
    assert.equal(list.body.data.leads.length, leadCounts[role])
    if (role === "VIEWER") {
      await client
        .post("/api/leads")
        .set("x-csrf-token", csrf)
        .send({})
        .expect(403)
    }
  }

  await api()
    .get("/api/auth/me")
    .set("cookie", `access_token=${access}`)
    .expect(401)
  const refreshed = await client
    .post("/api/auth/refresh")
    .set("x-csrf-token", csrf)
    .expect(200)
  assert.equal(refreshed.body.data.user.isDemo, true)
})

it("rejects switching from regular sessions and suppresses outbound staging emails", async () => {
  const admin = await createUser({ role: "ADMIN" })
  const { client, csrf } = await loginAgent({ email: admin.email })
  await client
    .post("/api/auth/demo/role")
    .set("x-csrf-token", csrf)
    .send({ role: "ADMIN" })
    .expect(403)
  await client
    .post("/api/auth/forgot-password")
    .send({ email: admin.email })
    .expect(200)
  assert.equal(emails.messages.length, 0)
  assert.equal(
    await prisma.passwordResetToken.count({ where: { userId: admin.id } }),
    1
  )
})
