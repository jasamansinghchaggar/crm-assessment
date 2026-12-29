import assert from "node:assert/strict"
import { after, before, beforeEach, describe, it } from "node:test"
import { getFollowUpStatistics } from "@/services/follow-up-statistics.service.js"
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

function createLeadRecord(createdById, overrides = {}) {
  return prisma.lead.create({
    data: {
      contactName: "Test Contact",
      createdById,
      ...overrides,
    },
  })
}

describe("dashboard follow-up snapshot", () => {
  const url = "/api/dashboard/followups"
  const past = "2020-01-01T00:00:00.000Z"
  const future = "2099-01-01T00:00:00.000Z"

  it("splits open follow-ups at the exact due time and counts completed work once", async () => {
    const now = new Date("2026-12-28T10:00:00.000Z")
    const admin = await makeUser("ADMIN")
    const lead = await createLeadRecord(admin.id)
    await prisma.followUp.createMany({
      data: [
        { title: "Upcoming", dueAt: new Date(now.getTime() + 1) },
        { title: "Due now", dueAt: now },
        {
          title: "Completed past due",
          dueAt: new Date(past),
          completedAt: now,
        },
      ].map((followup) => ({
        ...followup,
        leadId: lead.id,
        responsibleUserId: admin.id,
      })),
    })

    const actor = { ...admin, role: { scope: "ORGANIZATION" } }
    assert.deepEqual(await getFollowUpStatistics(actor, now), {
      upcoming: 1,
      overdue: 1,
      completed: 1,
      total: 3,
      asOf: now.toISOString(),
    })
  })

  it("returns zeros and reflects creation, rescheduling, and completion", async () => {
    const admin = await makeUser("ADMIN")
    const { client, csrf } = await loginAs(admin)
    const lead = await createLeadRecord(admin.id)

    async function assertCounts(expected) {
      const {
        body: { data },
      } = await client.get(url).expect(200)
      const { asOf, ...counts } = data
      assert.equal(new Date(asOf).toISOString(), asOf)
      assert.deepEqual(counts, expected)
    }

    await assertCounts({ upcoming: 0, overdue: 0, completed: 0, total: 0 })
    const {
      body: {
        data: { followup },
      },
    } = await client
      .post("/api/followups")
      .set("x-csrf-token", csrf)
      .send({ leadId: lead.id, title: "Call prospect", dueAt: future })
      .expect(201)
    await assertCounts({ upcoming: 1, overdue: 0, completed: 0, total: 1 })

    await client
      .patch(`/api/followups/${followup.id}`)
      .set("x-csrf-token", csrf)
      .send({ dueAt: past })
      .expect(200)
    await assertCounts({ upcoming: 0, overdue: 1, completed: 0, total: 1 })

    await client
      .post(`/api/followups/${followup.id}/complete`)
      .set("x-csrf-token", csrf)
      .expect(200)
    await assertCounts({ upcoming: 0, overdue: 0, completed: 1, total: 1 })
  })

  it("counts the same visible records as management across lead scopes", async () => {
    const department = await prisma.department.create({
      data: { name: "Regional sales" },
    })
    const manager = await makeUser("SALES_MANAGER", {
      departmentId: department.id,
    })
    const rep = await makeUser("SALES_REP", { departmentId: department.id })
    const otherRep = await makeUser("SALES_REP")
    const admin = await makeUser("ADMIN")
    const viewer = await makeUser("VIEWER")
    const inScope = await createLeadRecord(admin.id, { assignedToId: rep.id })
    const outside = await createLeadRecord(admin.id, {
      assignedToId: otherRep.id,
    })
    const unassigned = await createLeadRecord(admin.id)
    await prisma.followUp.createMany({
      data: [inScope, outside, unassigned].map((lead) => ({
        title: "Check progress",
        dueAt: new Date(past),
        leadId: lead.id,
        responsibleUserId: admin.id,
      })),
    })

    for (const [user, total] of [
      [rep, 1],
      [manager, 2],
      [admin, 3],
      [viewer, 3],
    ]) {
      const { client } = await loginAs(user)
      const {
        body: { data },
      } = await client.get(url).expect(200)
      const list = await client.get("/api/followups?status=OVERDUE").expect(200)
      assert.equal(data.total, total)
      assert.equal(data.overdue, list.body.data.followups.length)
    }

    const { client } = await loginAs(manager)
    await client.get(url).query({ leadId: outside.id }).expect(422)
    await client.get(url).query({ from: "2026-12", to: "2026-12" }).expect(422)
  })

  it("requires authentication and all three read permissions", async () => {
    await api().get(url).expect(401)

    for (const name of ["dashboard:read", "leads:read", "followups:read"]) {
      const user = await makeUser("ADMIN")
      const permission = await prisma.permission.findUniqueOrThrow({
        where: { name },
      })
      await prisma.userPermissionOverride.create({
        data: { userId: user.id, permissionId: permission.id, allowed: false },
      })

      const { client } = await loginAs(user)
      await client.get(url).expect(403)
      if (name === "followups:read")
        await client.get("/api/dashboard/summary").expect(200)
    }
  })
})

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
    assert.deepEqual(Object.keys(summary).sort(), [
      "conversion",
      "leads",
      "ownPerformance",
      "pipelineValue",
    ])
    assert.equal(summary.leads.total, 1)
    assert.equal(summary.leads.byStatus.NEW, 1)
    assert.equal(summary.conversion.closed, 0)
    assert.equal(summary.conversion.rate, null)
    assert.equal(summary.team, undefined)
    assert.equal(summary.invitations, undefined)
    assert.equal(summary.departments, undefined)
  })
})

describe("dashboard reporting", () => {
  it("reconciles decimal values and closed outcomes within scope after reassignment", async () => {
    const department = await prisma.department.create({
      data: { name: "Sales A" },
    })
    const admin = await makeUser("ADMIN")
    const manager = await makeUser("SALES_MANAGER", {
      departmentId: department.id,
    })
    const rep = await makeUser("SALES_REP", { departmentId: department.id })
    const otherRep = await makeUser("SALES_REP")
    const closedAt = new Date("2026-12-15T10:00:00.000Z")

    const [, , , won] = await Promise.all([
      createLeadRecord(admin.id, { assignedToId: rep.id, value: "0.10" }),
      createLeadRecord(admin.id, { value: "0.20" }),
      createLeadRecord(admin.id, { stage: "QUALIFIED" }),
      createLeadRecord(admin.id, {
        assignedToId: rep.id,
        closedAt,
        stage: "WON",
        value: "42.15",
      }),
      createLeadRecord(admin.id, { closedAt, stage: "LOST", value: "5.00" }),
      createLeadRecord(admin.id, {
        assignedToId: otherRep.id,
        value: "920.00",
      }),
    ])

    const { client: managerClient } = await loginAs(manager)
    const { client: repClient } = await loginAs(rep)
    const url = "/api/dashboard/summary?period=2026-12"
    const summary = (await managerClient.get(url).expect(200)).body.data.summary
    assert.equal(summary.pipelineValue.total, "0.30")
    assert.equal(summary.pipelineValue.missingValueCount, 1)
    assert.equal(summary.pipelineValue.byStage.NEW.value, "0.30")
    assert.equal(summary.performance.overall.closedValue, "47.15")
    assert.equal(summary.performance.overall.rate, summary.conversion.rate)
    assert.deepEqual(
      summary.performance.representatives.map((row) => [
        row.assigneeId,
        row.closedValue,
      ]),
      [
        [rep.id, "42.15"],
        [null, "5.00"],
      ]
    )

    const self = (await repClient.get(url).expect(200)).body.data.summary
    assert.equal(self.ownPerformance.closedValue, "42.15")
    assert.equal(self.ownPerformance.openPipelineValue, "0.10")
    assert.equal(self.performance, undefined)

    await prisma.lead.update({
      where: { id: won.id },
      data: { assignedToId: otherRep.id },
    })
    const refreshed = (await managerClient.get(url).expect(200)).body.data
      .summary
    assert.equal(refreshed.performance.overall.closedValue, "5.00")
    assert.equal(refreshed.conversion.won, 0)
    const january = (
      await managerClient
        .get("/api/dashboard/summary?period=2027-01")
        .expect(200)
    ).body.data.summary
    assert.deepEqual(january.pipelineValue, refreshed.pipelineValue)
    assert.equal(january.performance.overall.rate, null)
  })
})

describe("dashboard conversion metrics", () => {
  it("calculates conversion for an IST month with inclusive start and exclusive end", async () => {
    const admin = await makeUser("ADMIN")
    const { client } = await loginAs(admin)

    await createLeadRecord(admin.id, {
      contactName: "First instant",
      stage: "WON",
      closedAt: new Date("2026-11-30T18:30:00.000Z"),
    })
    await createLeadRecord(admin.id, {
      contactName: "Last instant",
      stage: "LOST",
      closedAt: new Date("2026-12-31T18:29:59.999Z"),
    })
    await createLeadRecord(admin.id, {
      contactName: "Before start",
      stage: "WON",
      closedAt: new Date("2026-11-30T18:29:59.999Z"),
    })
    await createLeadRecord(admin.id, {
      contactName: "At end",
      stage: "LOST",
      closedAt: new Date("2026-12-31T18:30:00.000Z"),
    })
    await createLeadRecord(admin.id, {
      contactName: "Missing closed date",
      stage: "WON",
      closedAt: null,
    })
    await createLeadRecord(admin.id, {
      contactName: "Open lead",
      stage: "QUALIFIED",
    })

    const res = await client.get("/api/dashboard/summary?period=2026-12")

    assert.equal(res.status, 200)
    assert.deepEqual(res.body.data.summary.conversion, {
      period: "2026-12",
      from: "2026-12",
      to: "2026-12",
      label: "December 2026 IST",
      start: "2026-11-30T18:30:00.000Z",
      end: "2026-12-31T18:30:00.000Z",
      won: 1,
      lost: 1,
      closed: 2,
      rate: 0.5,
    })
  })

  it("returns a null rate for zero closed leads and rejects malformed periods", async () => {
    const admin = await makeUser("ADMIN")
    const { client } = await loginAs(admin)

    const empty = await client.get("/api/dashboard/summary?period=2025-01")

    assert.equal(empty.status, 200)
    assert.deepEqual(empty.body.data.summary.conversion, {
      period: "2025-01",
      from: "2025-01",
      to: "2025-01",
      label: "January 2025 IST",
      start: "2024-12-31T18:30:00.000Z",
      end: "2025-01-31T18:30:00.000Z",
      won: 0,
      lost: 0,
      closed: 0,
      rate: null,
    })

    for (const period of [
      "2026-13",
      "2026-00",
      "2026-1",
      "2026-12-01",
      "not-a-period",
      "",
    ]) {
      const res = await client.get(
        `/api/dashboard/summary?period=${encodeURIComponent(period)}`
      )
      assert.equal(res.status, 422)
      assert.equal(res.body.error.code, "VALIDATION_ERROR")
    }

    const extra = await client.get(
      "/api/dashboard/summary?period=2026-12&include=conversion"
    )
    assert.equal(extra.status, 422)
  })

  it("supports an inclusive IST month range and validates range inputs", async () => {
    const admin = await makeUser("ADMIN")
    const { client } = await loginAs(admin)

    await createLeadRecord(admin.id, {
      contactName: "Dec won",
      stage: "WON",
      closedAt: new Date("2026-12-15T10:00:00.000Z"),
    })
    await createLeadRecord(admin.id, {
      contactName: "Jan lost",
      stage: "LOST",
      closedAt: new Date("2027-01-10T10:00:00.000Z"),
    })
    await createLeadRecord(admin.id, {
      contactName: "Feb won",
      stage: "WON",
      closedAt: new Date("2027-02-01T00:00:00.000Z"),
    })
    await createLeadRecord(admin.id, {
      contactName: "Mar out of range",
      stage: "WON",
      closedAt: new Date("2027-03-01T00:00:00.000Z"),
    })

    const range = await client.get(
      "/api/dashboard/summary?from=2026-12&to=2027-02"
    )
    assert.equal(range.status, 200)
    assert.deepEqual(range.body.data.summary.conversion, {
      from: "2026-12",
      to: "2027-02",
      label: "December 2026 – February 2027 IST",
      start: "2026-11-30T18:30:00.000Z",
      end: "2027-02-28T18:30:00.000Z",
      won: 2,
      lost: 1,
      closed: 3,
      rate: 2 / 3,
    })

    const sameMonth = await client.get(
      "/api/dashboard/summary?from=2026-12&to=2026-12"
    )
    assert.equal(sameMonth.status, 200)
    assert.equal(sameMonth.body.data.summary.conversion.period, "2026-12")
    assert.equal(sameMonth.body.data.summary.conversion.from, "2026-12")
    assert.equal(sameMonth.body.data.summary.conversion.to, "2026-12")

    const invalid = [
      "/api/dashboard/summary?from=2026-12",
      "/api/dashboard/summary?to=2026-12",
      "/api/dashboard/summary?from=2027-02&to=2026-12",
      "/api/dashboard/summary?from=2026-12&to=2027-02&period=2026-12",
      "/api/dashboard/summary?from=bad&to=2026-12",
    ]

    for (const url of invalid) {
      const res = await client.get(url)
      assert.equal(res.status, 422)
      assert.equal(res.body.error.code, "VALIDATION_ERROR")
    }
  })

  it("defaults the conversion period to the current month in IST", async () => {
    const admin = await makeUser("ADMIN")
    const { client } = await loginAs(admin)

    const dated = await client.get("/api/dashboard/summary")
    assert.equal(dated.status, 200)

    const { period, label } = dated.body.data.summary.conversion
    assert.match(period, /^\d{4}-(0[1-9]|1[0-2])$/)
    assert.match(label, /^[A-Z][a-z]+ \d{4} IST$/)

    const explicit = await client.get(
      `/api/dashboard/summary?period=${encodeURIComponent(period)}`
    )
    assert.equal(explicit.status, 200)
    assert.equal(explicit.body.data.summary.conversion.period, period)
  })

  it("reflects stage changes and reopening through the next request", async () => {
    const admin = await makeUser("ADMIN")
    const { client, csrf } = await loginAs(admin)

    const created = await createLeadRequest(client, csrf, {
      contactName: "Pipeline Lead",
    })
    assert.equal(created.status, 201)
    const leadId = created.body.data.lead.id

    const stageUrl = `/api/leads/${leadId}/stage`

    const won = await client
      .patch(stageUrl)
      .set("x-csrf-token", csrf)
      .send({ stage: "WON" })
    assert.equal(won.status, 200)

    let res = await client.get("/api/dashboard/summary")
    assert.equal(res.body.data.summary.conversion.won, 1)
    assert.equal(res.body.data.summary.conversion.lost, 0)
    assert.equal(res.body.data.summary.conversion.closed, 1)
    assert.equal(res.body.data.summary.conversion.rate, 1)

    const lost = await client
      .patch(stageUrl)
      .set("x-csrf-token", csrf)
      .send({ stage: "LOST" })
    assert.equal(lost.status, 200)

    res = await client.get("/api/dashboard/summary")
    assert.equal(res.body.data.summary.conversion.won, 0)
    assert.equal(res.body.data.summary.conversion.lost, 1)
    assert.equal(res.body.data.summary.conversion.closed, 1)
    assert.equal(res.body.data.summary.conversion.rate, 0)

    const reopened = await client
      .patch(stageUrl)
      .set("x-csrf-token", csrf)
      .send({ stage: "QUALIFIED" })
    assert.equal(reopened.status, 200)

    res = await client.get("/api/dashboard/summary")
    assert.equal(res.body.data.summary.conversion.won, 0)
    assert.equal(res.body.data.summary.conversion.lost, 0)
    assert.equal(res.body.data.summary.conversion.closed, 0)
    assert.equal(res.body.data.summary.conversion.rate, null)
  })

  it("reflects closing-date changes on the next request", async () => {
    const admin = await makeUser("ADMIN")
    const { client } = await loginAs(admin)
    const lead = await createLeadRecord(admin.id, {
      stage: "WON",
      closedAt: new Date("2026-12-15T10:00:00.000Z"),
    })

    let res = await client.get("/api/dashboard/summary?period=2026-12")
    assert.equal(res.body.data.summary.conversion.won, 1)

    await prisma.lead.update({
      where: { id: lead.id },
      data: { closedAt: new Date("2027-01-15T10:00:00.000Z") },
    })

    res = await client.get("/api/dashboard/summary?period=2026-12")
    assert.equal(res.body.data.summary.conversion.won, 0)
    assert.equal(res.body.data.summary.conversion.closed, 0)
    assert.equal(res.body.data.summary.conversion.rate, null)

    await prisma.lead.update({
      where: { id: lead.id },
      data: {
        stage: "LOST",
        closedAt: new Date("2026-12-16T10:00:00.000Z"),
      },
    })

    res = await client.get("/api/dashboard/summary?period=2026-12")
    assert.equal(res.body.data.summary.conversion.won, 0)
    assert.equal(res.body.data.summary.conversion.lost, 1)
    assert.equal(res.body.data.summary.conversion.closed, 1)
    assert.equal(res.body.data.summary.conversion.rate, 0)
  })

  it("applies lead visibility for every built-in role including unassigned leads", async () => {
    const deptA = await prisma.department.create({ data: { name: "Team A" } })
    const deptB = await prisma.department.create({ data: { name: "Team B" } })

    const admin = await makeUser("ADMIN")
    const viewer = await makeUser("VIEWER")
    const managerA = await makeUser("SALES_MANAGER", {
      departmentId: deptA.id,
    })
    const managerWithoutDepartment = await makeUser("SALES_MANAGER")
    const repA = await makeUser("SALES_REP", { departmentId: deptA.id })
    const repB = await makeUser("SALES_REP", { departmentId: deptB.id })

    const inPeriod = new Date("2026-12-10T10:00:00.000Z")

    await createLeadRecord(admin.id, {
      contactName: "Rep A Won",
      stage: "WON",
      closedAt: inPeriod,
      assignedToId: repA.id,
    })
    await createLeadRecord(admin.id, {
      contactName: "Rep B Lost",
      stage: "LOST",
      closedAt: inPeriod,
      assignedToId: repB.id,
    })
    await createLeadRecord(admin.id, {
      contactName: "Unassigned Won",
      stage: "WON",
      closedAt: inPeriod,
    })

    async function conversionFor(user) {
      const { client } = await loginAs(user)
      const res = await client.get("/api/dashboard/summary?period=2026-12")
      assert.equal(res.status, 200)
      return res.body.data.summary.conversion
    }

    const adminConversion = await conversionFor(admin)
    assert.equal(adminConversion.won, 2)
    assert.equal(adminConversion.lost, 1)
    assert.equal(adminConversion.closed, 3)

    const viewerConversion = await conversionFor(viewer)
    assert.equal(viewerConversion.won, 2)
    assert.equal(viewerConversion.lost, 1)
    assert.equal(viewerConversion.closed, 3)

    const managerConversion = await conversionFor(managerA)
    assert.equal(managerConversion.won, 2)
    assert.equal(managerConversion.lost, 0)
    assert.equal(managerConversion.closed, 2)

    const managerNoDeptConversion = await conversionFor(
      managerWithoutDepartment
    )
    assert.equal(managerNoDeptConversion.won, 1)
    assert.equal(managerNoDeptConversion.lost, 0)
    assert.equal(managerNoDeptConversion.closed, 1)

    const repAConversion = await conversionFor(repA)
    assert.equal(repAConversion.won, 1)
    assert.equal(repAConversion.lost, 0)
    assert.equal(repAConversion.closed, 1)

    const repBConversion = await conversionFor(repB)
    assert.equal(repBConversion.won, 0)
    assert.equal(repBConversion.lost, 1)
    assert.equal(repBConversion.closed, 1)
  })

  it("hides conversion data from users without leads:read", async () => {
    const dashboardPermission = await prisma.permission.findUniqueOrThrow({
      where: { name: "dashboard:read" },
    })
    const role = await prisma.role.create({
      data: {
        name: "Dashboard only",
        nameKey: "dashboard only",
        scope: "OWN",
        rolePermissions: {
          create: [{ permissionId: dashboardPermission.id }],
        },
      },
    })
    const user = await makeUser(role)
    const admin = await makeUser("ADMIN")
    await createLeadRecord(admin.id, {
      stage: "WON",
      closedAt: new Date("2026-12-10T10:00:00.000Z"),
    })

    const { client } = await loginAs(user)
    const res = await client.get("/api/dashboard/summary?period=2026-12")

    assert.equal(res.status, 200)
    assert.equal(res.body.data.summary.leads, undefined)
    assert.equal(res.body.data.summary.conversion, undefined)
    assert.deepEqual(res.body.data.summary, {})
  })

  it("rejects unauthenticated and unauthorized conversion requests", async () => {
    const unauthenticated = await api().get(
      "/api/dashboard/summary?period=2026-12"
    )
    assert.equal(unauthenticated.status, 401)

    const rep = await makeUser("SALES_REP")
    const dashboardPermission = await prisma.permission.findUniqueOrThrow({
      where: { name: "dashboard:read" },
    })
    await prisma.rolePermission.deleteMany({
      where: { roleId: rep.roleId, permissionId: dashboardPermission.id },
    })

    const { client } = await loginAs(rep)
    const res = await client.get("/api/dashboard/summary?period=2026-12")
    assert.equal(res.status, 403)
    assert.equal(res.body.error.code, "FORBIDDEN")
  })
})
