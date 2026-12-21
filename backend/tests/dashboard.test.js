import assert from "node:assert/strict"
import { after, before, beforeEach, describe, it } from "node:test"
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
let emails

before(async () => {
  emails = mockEmails()
})

beforeEach(async () => {
  resetRateLimits()
  await resetDatabase()
  await seedRoles()
})

after(async () => {
  emails.restore()
  await closeDatabase()
})

function makeUser(role, overrides = {}) {
  return createUser({ role, password: PASSWORD, ...overrides })
}

async function loginAs(user) {
  return loginAgent({ email: user.email, password: PASSWORD })
}

function createLeadRequest(client, csrf, overrides = {}) {
  return client
    .post("/api/leads")
    .set("x-csrf-token", csrf)
    .send({
      contactName: "Test Contact",
      email: uniqueEmail("lead"),
      company: "Acme Corp",
      ...overrides,
    })
}

describe("dashboard summary", () => {
  it("requires authentication and dashboard access", async () => {
    const res = await api().get("/api/dashboard/summary")
    assert.equal(res.status, 401)
  })

  it("returns permission-aware summary for an admin", async () => {
    const admin = await makeUser("ADMIN")
    const rep = await makeUser("SALES_REP")
    const { client, csrf } = await loginAs(admin)

    await prisma.department.create({ data: { name: "Sales" } })
    await createLeadRequest(client, csrf, {
      contactName: "Owned Lead",
      assignedToId: rep.id,
    })
    await createLeadRequest(client, csrf, {
      contactName: "New Lead",
      email: uniqueEmail("lead2"),
      company: "Beta Corp",
    })

    const res = await client.get("/api/dashboard/summary")

    assert.equal(res.status, 200)
    const { summary } = res.body.data
    assert.equal(summary.leads.total, 2)
    assert.equal(summary.leads.byStatus.NEW, 2)
    assert.equal(typeof summary.team.total, "number")
    assert.equal(typeof summary.team.active, "number")
    assert.equal(typeof summary.invitations.pending, "number")
    assert.equal(summary.departments.total, 1)
    assert.ok(summary.team.total >= 2)
    assert.ok(summary.team.active >= 2)
  })

  it("scopes leads and hides unauthorized sections for a sales rep", async () => {
    const admin = await makeUser("ADMIN")
    const rep = await makeUser("SALES_REP")
    const otherRep = await makeUser("SALES_REP")
    const { client: adminClient, csrf: adminCsrf } = await loginAs(admin)
    const { client: repClient } = await loginAs(rep)

    await createLeadRequest(adminClient, adminCsrf, {
      contactName: "Rep Lead",
      assignedToId: rep.id,
    })
    await createLeadRequest(adminClient, adminCsrf, {
      contactName: "Other Rep Lead",
      email: uniqueEmail("lead2"),
      company: "Other Corp",
      assignedToId: otherRep.id,
    })
    await createLeadRequest(adminClient, adminCsrf, {
      contactName: "Unassigned Lead",
      email: uniqueEmail("lead3"),
      company: "Third Corp",
    })

    const res = await repClient.get("/api/dashboard/summary")

    assert.equal(res.status, 200)
    const { summary } = res.body.data
    assert.deepEqual(Object.keys(summary).sort(), ["leads"])
    assert.equal(summary.leads.total, 1)
    assert.equal(summary.leads.byStatus.NEW, 1)
    assert.equal(summary.team, undefined)
    assert.equal(summary.invitations, undefined)
    assert.equal(summary.departments, undefined)
  })
})
