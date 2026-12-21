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

function createDepartment() {
  return prisma.department.create({ data: { name: uniqueEmail("department") } })
}

function makeUser(role, overrides = {}) {
  return createUser({ role, password: PASSWORD, ...overrides })
}

async function loginAs(user) {
  const { client, csrf } = await loginAgent({
    email: user.email,
    password: PASSWORD,
  })
  return { client, csrf }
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

async function seedLead(adminClient, adminCsrf, overrides = {}) {
  const res = await createLeadRequest(adminClient, adminCsrf, overrides)
  assert.equal(res.status, 201)
  return res.body.data.lead
}

function updateStage(client, csrf, id, stage) {
  return client
    .patch(`/api/leads/${id}/stage`)
    .set("x-csrf-token", csrf)
    .send({ stage })
}

function assign(client, csrf, id, assignedToId) {
  return client
    .patch(`/api/leads/${id}/assignment`)
    .set("x-csrf-token", csrf)
    .send({ assignedToId })
}

describe("lead authorization and validation", () => {
  it("requires authentication and the relevant permissions", async () => {
    const viewer = await makeUser("VIEWER")
    const rep = await makeUser("SALES_REP")
    const { client: viewerClient, csrf: viewerCsrf } = await loginAs(viewer)
    const { client: repClient, csrf: repCsrf } = await loginAs(rep)

    for (const request of [
      () => api().get("/api/leads"),
      () => api().get("/api/leads/assignees"),
      () => api().get("/api/leads/missing"),
      () => api().post("/api/leads").send({ contactName: "Anon" }),
      () => api().patch("/api/leads/missing").send({ contactName: "Anon" }),
      () =>
        api()
          .patch("/api/leads/missing/assignment")
          .send({ assignedToId: "user" }),
      () => api().patch("/api/leads/missing/stage").send({ stage: "WON" }),
    ]) {
      assert.equal((await request()).status, 401)
    }

    assert.equal((await viewerClient.get("/api/leads")).status, 200)
    assert.equal((await viewerClient.get("/api/leads/assignees")).status, 403)
    assert.equal(
      (
        await createLeadRequest(viewerClient, viewerCsrf, {
          contactName: "Viewer Lead",
        })
      ).status,
      403
    )
    assert.equal(
      (
        await viewerClient
          .patch("/api/leads/missing")
          .set("x-csrf-token", viewerCsrf)
          .send({ notes: "No access" })
      ).status,
      403
    )
    assert.equal(
      (await updateStage(viewerClient, viewerCsrf, "missing", "WON")).status,
      403
    )
    assert.equal((await repClient.get("/api/leads/assignees")).status, 403)
    assert.equal(
      (await assign(repClient, repCsrf, "missing", rep.id)).status,
      403
    )
    assert.equal(
      (
        await repClient
          .post("/api/leads")
          .send({ contactName: "Missing CSRF", phone: "555-0100" })
      ).status,
      403
    )
  })

  it("validates create and update input and protects assignment fields", async () => {
    const admin = await makeUser("ADMIN")
    const manager = await makeUser("SALES_MANAGER")
    const { client, csrf } = await loginAs(admin)

    const invalidEmail = await createLeadRequest(client, csrf, {
      email: "not-an-email",
    })
    assert.equal(invalidEmail.status, 422)
    assert.equal(invalidEmail.body.error.code, "VALIDATION_ERROR")
    assert.equal(invalidEmail.body.error.details[0].field, "email")

    const missingContact = await createLeadRequest(client, csrf, {
      email: "",
      phone: "",
    })
    assert.equal(missingContact.status, 422)

    const negativeValue = await createLeadRequest(client, csrf, {
      value: -10,
    })
    assert.equal(negativeValue.status, 422)

    const nonRepAssignee = await createLeadRequest(client, csrf, {
      assignedToId: manager.id,
    })
    assert.equal(nonRepAssignee.status, 403)
    assert.equal(nonRepAssignee.body.error.code, "ASSIGNEE_NOT_ALLOWED")

    const lead = await seedLead(client, csrf)
    const stageInUpdate = await client
      .patch(`/api/leads/${lead.id}`)
      .set("x-csrf-token", csrf)
      .send({ stage: "WON" })
    assert.equal(stageInUpdate.status, 422)

    const assigneeInUpdate = await client
      .patch(`/api/leads/${lead.id}`)
      .set("x-csrf-token", csrf)
      .send({ assignedToId: manager.id })
    assert.equal(assigneeInUpdate.status, 422)

    const emptyUpdate = await client
      .patch(`/api/leads/${lead.id}`)
      .set("x-csrf-token", csrf)
      .send({})
    assert.equal(emptyUpdate.status, 422)

    assert.equal((await client.get("/api/leads?limit=101")).status, 422)
    assert.equal((await client.get("/api/leads?sort=password")).status, 422)
    assert.equal((await client.get("/api/leads?stage=UNKNOWN")).status, 422)
  })

  it("requires either an email or phone and normalizes contact fields", async () => {
    const admin = await makeUser("ADMIN")
    const { client, csrf } = await loginAs(admin)

    const phoneOnly = await createLeadRequest(client, csrf, {
      email: "",
      phone: "+1 (555) 010-2000",
      notes: "",
    })
    assert.equal(phoneOnly.status, 201)
    assert.equal(phoneOnly.body.data.lead.email, null)
    assert.equal(phoneOnly.body.data.lead.phone, "+1 (555) 010-2000")
    assert.equal(phoneOnly.body.data.lead.notes, null)

    const leadId = phoneOnly.body.data.lead.id
    const addEmail = await client
      .patch(`/api/leads/${leadId}`)
      .set("x-csrf-token", csrf)
      .send({ email: "Person@Example.com", notes: "Follow up next week" })
    assert.equal(addEmail.status, 200)
    assert.equal(addEmail.body.data.lead.email, "person@example.com")
    assert.equal(addEmail.body.data.lead.notes, "Follow up next week")

    const removeBoth = await client
      .patch(`/api/leads/${leadId}`)
      .set("x-csrf-token", csrf)
      .send({ email: null, phone: null })
    assert.equal(removeBoth.status, 422)

    const clearPhone = await client
      .patch(`/api/leads/${leadId}`)
      .set("x-csrf-token", csrf)
      .send({ phone: null, notes: "" })
    assert.equal(clearPhone.status, 200)
    assert.equal(clearPhone.body.data.lead.phone, null)
    assert.equal(clearPhone.body.data.lead.notes, null)

    const badValue = await client
      .patch(`/api/leads/${leadId}`)
      .set("x-csrf-token", csrf)
      .send({ value: "12.345" })
    assert.equal(badValue.status, 422)
  })
})

describe("lead creation, history, and duplicate handling", () => {
  it("creates a lead with initial stage and assignment history", async () => {
    const admin = await makeUser("ADMIN")
    const rep = await makeUser("SALES_REP")
    const { client, csrf } = await loginAs(admin)

    const created = await createLeadRequest(client, csrf, {
      contactName: "Jane Doe",
      email: "Jane.Doe@Example.com",
      phone: "+44 20 7946 0958",
      company: "Northwind",
      jobTitle: "Operations Director",
      source: "REFERRAL",
      value: "125000.50",
      notes: "Interested in the enterprise plan.",
      assignedToId: rep.id,
    })

    assert.equal(created.status, 201)
    const lead = created.body.data.lead
    assert.equal(lead.contactName, "Jane Doe")
    assert.equal(lead.email, "jane.doe@example.com")
    assert.equal(lead.company, "Northwind")
    assert.equal(lead.jobTitle, "Operations Director")
    assert.equal(lead.source, "REFERRAL")
    assert.equal(lead.stage, "NEW")
    assert.equal(lead.value, "125000.50")
    assert.equal(lead.closedAt, null)
    assert.equal(lead.assignedTo.id, rep.id)
    assert.equal(lead.createdBy.id, admin.id)
    assert.equal(lead.stageHistory.length, 1)
    assert.equal(lead.stageHistory[0].fromStage, null)
    assert.equal(lead.stageHistory[0].toStage, "NEW")
    assert.equal(lead.stageHistory[0].changedBy.id, admin.id)
    assert.equal(lead.assignmentHistory.length, 1)
    assert.equal(lead.assignmentHistory[0].fromUser, null)
    assert.equal(lead.assignmentHistory[0].toUser.id, rep.id)
    assert.equal(lead.assignmentHistory[0].assignedBy.id, admin.id)

    const list = await client.get("/api/leads?stage=NEW")
    assert.equal(list.status, 200)
    assert.equal(list.body.data.leads.length, 1)
    assert.equal(list.body.data.hasMore, false)

    const detail = await client.get(`/api/leads/${lead.id}`)
    assert.equal(detail.status, 200)
    assert.equal(detail.body.data.lead.id, lead.id)
  })

  it("rejects duplicates in the actor's scope but permits different companies", async () => {
    const admin = await makeUser("ADMIN")
    const { client, csrf } = await loginAs(admin)

    const first = await seedLead(client, csrf, {
      email: "duplicate@example.com",
      company: "Acme Corp",
    })

    const duplicate = await createLeadRequest(client, csrf, {
      email: "DUPLICATE@example.com",
      company: "acme corp",
    })
    assert.equal(duplicate.status, 409)
    assert.equal(duplicate.body.error.code, "DUPLICATE_LEAD")

    const otherCompany = await createLeadRequest(client, csrf, {
      email: "duplicate@example.com",
      company: "Other Company",
    })
    assert.equal(otherCompany.status, 201)

    const otherEmail = await createLeadRequest(client, csrf, {
      email: uniqueEmail("different"),
      company: "Acme Corp",
    })
    assert.equal(otherEmail.status, 201)

    const conflictingUpdate = await client
      .patch(`/api/leads/${otherCompany.body.data.lead.id}`)
      .set("x-csrf-token", csrf)
      .send({ company: "ACME CORP" })
    assert.equal(conflictingUpdate.status, 409)

    const unchanged = await client.get(`/api/leads/${first.id}`)
    assert.equal(unchanged.body.data.lead.company, "Acme Corp")
  })

  it("records assignment and stage history without duplicate entries on no-ops", async () => {
    const admin = await makeUser("ADMIN")
    const repA = await makeUser("SALES_REP", { name: "Rep A" })
    const repB = await makeUser("SALES_REP", { name: "Rep B" })
    const { client, csrf } = await loginAs(admin)
    const { client: repBClient } = await loginAs(repB)

    const lead = await seedLead(client, csrf)
    assert.equal(lead.stageHistory.length, 1)
    assert.equal(lead.assignmentHistory.length, 0)

    const assigned = await assign(client, csrf, lead.id, repA.id)
    assert.equal(assigned.status, 200)
    assert.equal(assigned.body.data.lead.assignedTo.id, repA.id)
    assert.equal(assigned.body.data.lead.assignmentHistory.length, 1)
    assert.equal(assigned.body.data.lead.assignmentHistory[0].fromUser, null)
    assert.equal(
      assigned.body.data.lead.assignmentHistory[0].toUser.id,
      repA.id
    )

    const sameAssignee = await assign(client, csrf, lead.id, repA.id)
    assert.equal(sameAssignee.status, 200)
    assert.equal(sameAssignee.body.data.lead.assignmentHistory.length, 1)

    const reassigned = await assign(client, csrf, lead.id, repB.id)
    assert.equal(reassigned.status, 200)
    assert.equal(reassigned.body.data.lead.assignedTo.id, repB.id)
    assert.equal(reassigned.body.data.lead.assignmentHistory.length, 2)
    assert.equal(
      reassigned.body.data.lead.assignmentHistory[0].fromUser.id,
      repA.id
    )
    assert.equal(
      reassigned.body.data.lead.assignmentHistory[0].toUser.id,
      repB.id
    )
    assert.equal(
      reassigned.body.data.lead.assignmentHistory[0].assignedBy.id,
      admin.id
    )

    const contacted = await updateStage(client, csrf, lead.id, "CONTACTED")
    assert.equal(contacted.status, 200)
    assert.equal(contacted.body.data.lead.closedAt, null)
    assert.equal(contacted.body.data.lead.stageHistory.length, 2)
    assert.equal(contacted.body.data.lead.stageHistory[0].fromStage, "NEW")
    assert.equal(contacted.body.data.lead.stageHistory[0].toStage, "CONTACTED")

    const won = await updateStage(client, csrf, lead.id, "WON")
    assert.equal(won.status, 200)
    assert.ok(won.body.data.lead.closedAt)
    assert.equal(won.body.data.lead.stageHistory.length, 3)

    const sameStage = await updateStage(client, csrf, lead.id, "WON")
    assert.equal(sameStage.status, 200)
    assert.equal(sameStage.body.data.lead.stageHistory.length, 3)

    const lost = await updateStage(client, csrf, lead.id, "LOST")
    assert.equal(lost.status, 200)
    assert.ok(lost.body.data.lead.closedAt)
    assert.equal(lost.body.data.lead.stageHistory.length, 4)

    const reopened = await updateStage(client, csrf, lead.id, "NEGOTIATION")
    assert.equal(reopened.status, 200)
    assert.equal(reopened.body.data.lead.closedAt, null)
    assert.equal(reopened.body.data.lead.stageHistory.length, 5)
    assert.equal(reopened.body.data.lead.stageHistory[0].fromStage, "LOST")
    assert.equal(reopened.body.data.lead.stageHistory[0].toStage, "NEGOTIATION")

    const invalidStage = await updateStage(client, csrf, lead.id, "CLOSED")
    assert.equal(invalidStage.status, 422)

    const repDetail = await repBClient.get(`/api/leads/${lead.id}`)
    assert.equal(repDetail.status, 200)
    assert.equal(repDetail.body.data.lead.stage, "NEGOTIATION")
    assert.equal(repDetail.body.data.lead.assignmentHistory.length, 2)
  })
})

describe("lead scope and list behavior", () => {
  it("enforces representative ownership and manager department scope", async () => {
    const departmentA = await createDepartment()
    const departmentB = await createDepartment()
    const admin = await makeUser("ADMIN")
    const managerA = await makeUser("SALES_MANAGER", {
      departmentId: departmentA.id,
    })
    const managerNoDepartment = await makeUser("SALES_MANAGER")
    const repA = await makeUser("SALES_REP", {
      departmentId: departmentA.id,
    })
    const repB = await makeUser("SALES_REP", {
      departmentId: departmentB.id,
    })
    const viewer = await makeUser("VIEWER")

    const { client: adminClient, csrf: adminCsrf } = await loginAs(admin)
    const { client: managerClient, csrf: managerCsrf } = await loginAs(managerA)
    const { client: managerWithoutDepartmentClient } =
      await loginAs(managerNoDepartment)
    const { client: repAClient, csrf: repACsrf } = await loginAs(repA)
    const { client: repBClient } = await loginAs(repB)
    const { client: viewerClient } = await loginAs(viewer)

    const leadA = await seedLead(adminClient, adminCsrf, {
      contactName: "Lead A",
      assignedToId: repA.id,
    })
    const leadB = await seedLead(adminClient, adminCsrf, {
      contactName: "Lead B",
      assignedToId: repB.id,
    })
    const unassigned = await seedLead(adminClient, adminCsrf, {
      contactName: "Unassigned Lead",
    })

    const repAList = await repAClient.get("/api/leads")
    assert.equal(repAList.status, 200)
    assert.deepEqual(
      repAList.body.data.leads.map(({ id }) => id),
      [leadA.id]
    )
    assert.equal((await repAClient.get(`/api/leads/${leadB.id}`)).status, 404)
    assert.equal(
      (
        await repAClient
          .patch(`/api/leads/${leadB.id}`)
          .set("x-csrf-token", repACsrf)
          .send({ notes: "Should not work" })
      ).status,
      404
    )
    assert.equal(
      (
        await repAClient
          .patch(`/api/leads/${leadA.id}`)
          .set("x-csrf-token", repACsrf)
          .send({ notes: "Callback booked" })
      ).status,
      200
    )
    assert.equal(
      (await updateStage(repAClient, repACsrf, leadA.id, "QUALIFIED")).status,
      200
    )

    const repACreateForOther = await createLeadRequest(repAClient, repACsrf, {
      assignedToId: repB.id,
    })
    assert.equal(repACreateForOther.status, 403)
    assert.equal(repACreateForOther.body.error.code, "ASSIGNMENT_NOT_ALLOWED")

    const repACreated = await createLeadRequest(repAClient, repACsrf, {
      contactName: "Rep Created",
    })
    assert.equal(repACreated.status, 201)
    assert.equal(repACreated.body.data.lead.assignedTo.id, repA.id)
    assert.equal(repACreated.body.data.lead.assignmentHistory.length, 1)
    assert.equal(
      repACreated.body.data.lead.assignmentHistory[0].assignedBy.id,
      repA.id
    )
    const repACreatedLead = repACreated.body.data.lead

    const managerList = await managerClient.get("/api/leads")
    assert.equal(managerList.status, 200)
    assert.deepEqual(
      managerList.body.data.leads.map(({ id }) => id).sort(),
      [leadA.id, unassigned.id, repACreatedLead.id].sort()
    )
    assert.equal(
      (await managerClient.get(`/api/leads/${leadB.id}`)).status,
      404
    )
    assert.equal(
      (
        await managerClient
          .patch(`/api/leads/${leadA.id}`)
          .set("x-csrf-token", managerCsrf)
          .send({ notes: "Manager note" })
      ).status,
      200
    )
    assert.equal(
      (await updateStage(managerClient, managerCsrf, leadA.id, "PROPOSAL"))
        .status,
      200
    )

    const managerAssignees = await managerClient.get("/api/leads/assignees")
    assert.equal(managerAssignees.status, 200)
    assert.deepEqual(
      managerAssignees.body.data.assignees.map(({ id }) => id),
      [repA.id]
    )

    const managerAssignOutside = await assign(
      managerClient,
      managerCsrf,
      unassigned.id,
      repB.id
    )
    assert.equal(managerAssignOutside.status, 403)
    assert.equal(managerAssignOutside.body.error.code, "ASSIGNEE_NOT_ALLOWED")
    assert.equal(
      (await assign(managerClient, managerCsrf, leadA.id, repB.id)).status,
      403
    )

    const managerAssignInside = await assign(
      managerClient,
      managerCsrf,
      unassigned.id,
      repA.id
    )
    assert.equal(managerAssignInside.status, 200)
    assert.equal(managerAssignInside.body.data.lead.assignedTo.id, repA.id)
    assert.equal(managerAssignInside.body.data.lead.assignmentHistory.length, 1)

    const noDepartmentList =
      await managerWithoutDepartmentClient.get("/api/leads")
    assert.equal(noDepartmentList.status, 200)
    assert.equal(noDepartmentList.body.data.leads.length, 0)

    const viewerList = await viewerClient.get("/api/leads")
    assert.equal(viewerList.status, 200)
    assert.equal(viewerList.body.data.leads.length, 4)
    assert.equal((await viewerClient.get(`/api/leads/${leadB.id}`)).status, 200)

    const adminList = await adminClient.get("/api/leads")
    assert.equal(adminList.body.data.leads.length, 4)
    const adminAssignees = await adminClient.get("/api/leads/assignees")
    assert.deepEqual(
      adminAssignees.body.data.assignees.map(({ id }) => id).sort(),
      [repA.id, repB.id].sort()
    )

    const repBCannotSeeLeadA = await repBClient.get(`/api/leads/${leadA.id}`)
    assert.equal(repBCannotSeeLeadA.status, 404)
    assert.equal((await viewerClient.get("/api/leads/missing")).status, 404)
    assert.equal(
      (
        await managerClient
          .patch(`/api/leads/${unassigned.id}`)
          .set("x-csrf-token", managerCsrf)
          .send({ assignedToId: repA.id })
      ).status,
      422
    )
  })

  it("supports search, filters, sorting, and pagination", async () => {
    const admin = await makeUser("ADMIN")
    const rep = await makeUser("SALES_REP")
    const { client, csrf } = await loginAs(admin)

    const alice = await seedLead(client, csrf, {
      contactName: "Alice Smith",
      email: uniqueEmail("alice"),
      company: "Acme Corp",
      source: "REFERRAL",
      value: "500.00",
      assignedToId: rep.id,
    })
    const bob = await seedLead(client, csrf, {
      contactName: "Bob Jones",
      email: uniqueEmail("bob"),
      company: "Beta LLC",
      source: "WEBSITE",
      value: "1500.00",
    })
    const cara = await seedLead(client, csrf, {
      contactName: "Cara Lee",
      email: uniqueEmail("cara"),
      company: "Acme Holdings",
      source: "REFERRAL",
      value: "250.00",
    })
    const dan = await seedLead(client, csrf, {
      contactName: "Dan Patel",
      email: uniqueEmail("dan"),
      company: "Gamma Ltd",
      source: "EVENT",
      value: "3000.00",
      assignedToId: rep.id,
    })

    await updateStage(client, csrf, alice.id, "CONTACTED")
    await updateStage(client, csrf, bob.id, "PROPOSAL")
    await updateStage(client, csrf, dan.id, "WON")

    const search = await client.get("/api/leads?q=acme")
    assert.deepEqual(
      search.body.data.leads.map(({ id }) => id).sort(),
      [alice.id, cara.id].sort()
    )

    const searchName = await client.get("/api/leads?q=ALICE")
    assert.deepEqual(
      searchName.body.data.leads.map(({ id }) => id),
      [alice.id]
    )

    const byStage = await client.get("/api/leads?stage=PROPOSAL")
    assert.deepEqual(
      byStage.body.data.leads.map(({ id }) => id),
      [bob.id]
    )

    const bySource = await client.get("/api/leads?source=REFERRAL")
    assert.deepEqual(
      bySource.body.data.leads.map(({ id }) => id).sort(),
      [alice.id, cara.id].sort()
    )

    const unassigned = await client.get("/api/leads?unassigned=true")
    assert.deepEqual(
      unassigned.body.data.leads.map(({ id }) => id).sort(),
      [bob.id, cara.id].sort()
    )

    const byAssignee = await client.get(`/api/leads?assignedToId=${rep.id}`)
    assert.deepEqual(
      byAssignee.body.data.leads.map(({ id }) => id).sort(),
      [alice.id, dan.id].sort()
    )

    const firstPage = await client.get(
      "/api/leads?sort=value&order=desc&limit=2&page=1"
    )
    assert.deepEqual(
      firstPage.body.data.leads.map(({ id }) => id),
      [dan.id, bob.id]
    )
    assert.equal(firstPage.body.data.hasMore, true)

    const secondPage = await client.get(
      "/api/leads?sort=value&order=desc&limit=2&page=2"
    )
    assert.deepEqual(
      secondPage.body.data.leads.map(({ id }) => id),
      [alice.id, cara.id]
    )
    assert.equal(secondPage.body.data.hasMore, false)

    const byName = await client.get(
      "/api/leads?sort=contactName&order=asc&limit=1"
    )
    assert.deepEqual(
      byName.body.data.leads.map(({ id }) => id),
      [alice.id]
    )

    assert.equal(
      (await client.get(`/api/leads?assignedToId=${rep.id}&unassigned=true`))
        .status,
      422
    )
    assert.equal((await client.get("/api/leads?page=0")).status, 422)
  })
})
