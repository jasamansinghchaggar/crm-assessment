import assert from "node:assert/strict"
import { after, before, beforeEach, it } from "node:test"
import {
  closeDatabase,
  createUser,
  prisma,
  resetDatabase,
  seedRoles,
} from "./helpers/database.js"
import { api, loginAgent, resetRateLimits } from "./helpers/http.js"

before(async () => {
  await resetDatabase()
  await seedRoles()
})
beforeEach(() => resetRateLimits())
after(closeDatabase)

function login(user) {
  return loginAgent({ email: user.email, password: "Password123!" })
}

const endpoint = (leadId) => `/api/leads/${leadId}/interactions`

async function makeLead(createdBy, assignedToId = createdBy.id) {
  return prisma.lead.create({
    data: {
      contactName: "Interaction lead",
      createdById: createdBy.id,
      assignedToId,
    },
  })
}

it("records all interaction types newest first with pagination and validation", async () => {
  const rep = await createUser()
  const { client, csrf } = await login(rep)
  const lead = await makeLead(rep)
  const url = endpoint(lead.id)

  const draft = {
    type: "CALL",
    description: "  Discussed renewal terms  ",
    occurredAt: "2026-12-29T10:30:00+05:30",
  }
  assert.equal((await client.post(url).send(draft)).status, 403)
  assert.equal(
    (
      await client
        .post(url)
        .set("x-csrf-token", csrf)
        .send({ ...draft, type: "EMAIL" })
    ).status,
    422
  )
  assert.equal(
    (
      await client
        .post(url)
        .set("x-csrf-token", csrf)
        .send({ ...draft, description: "   " })
    ).status,
    422
  )
  assert.equal(
    (
      await client
        .post(url)
        .set("x-csrf-token", csrf)
        .send({ ...draft, occurredAt: "2026-12-29" })
    ).status,
    422
  )
  assert.equal(
    (
      await client
        .post(url)
        .set("x-csrf-token", csrf)
        .send({ ...draft, authorId: "forged" })
    ).status,
    422
  )
  assert.equal(
    (
      await client
        .post(url)
        .set("x-csrf-token", csrf)
        .send({ ...draft, followUpId: "forged" })
    ).status,
    422
  )
  assert.equal((await client.get(`${url}?unknown=true`)).status, 422)
  assert.equal((await client.get(`${url}?page=0`)).status, 422)
  assert.equal((await client.get(`${url}?limit=101`)).status, 422)
  assert.equal(
    (
      await client
        .post(url)
        .set("x-csrf-token", csrf)
        .send({ type: "NOTE", description: "Missing timestamp" })
    ).status,
    422
  )
  assert.equal(
    (
      await client
        .post(url)
        .set("x-csrf-token", csrf)
        .send({ ...draft, description: "x".repeat(5001) })
    ).status,
    422
  )

  const first = await client.post(url).set("x-csrf-token", csrf).send(draft)
  assert.equal(first.status, 201)
  const { interaction } = first.body.data
  assert.equal(interaction.type, "CALL")
  assert.equal(interaction.description, "Discussed renewal terms")
  assert.equal(interaction.occurredAt, "2026-12-29T05:00:00.000Z")
  assert.deepEqual(Object.keys(interaction.author).sort(), [
    "email",
    "id",
    "name",
  ])
  assert.equal(interaction.author.id, rep.id)
  assert.ok(interaction.createdAt)

  const second = await client.post(url).set("x-csrf-token", csrf).send({
    type: "MEETING",
    description: "Walked through the proposal",
    occurredAt: "2026-12-29T12:00:00.000Z",
  })
  const third = await client.post(url).set("x-csrf-token", csrf).send({
    type: "NOTE",
    description: "Procurement needs a revised quote",
    occurredAt: "2026-12-28T12:00:00.000Z",
  })
  const fourth = await client.post(url).set("x-csrf-token", csrf).send({
    type: "FOLLOW_UP",
    description: "Confirmed next check-in",
    occurredAt: "2026-12-30T12:00:00.000Z",
  })
  assert.equal(second.status, 201)
  assert.equal(third.status, 201)
  assert.equal(fourth.status, 201)

  const all = await client.get(url)
  assert.equal(all.status, 200)
  assert.deepEqual(
    all.body.data.interactions.map(({ id }) => id),
    [
      fourth.body.data.interaction.id,
      second.body.data.interaction.id,
      interaction.id,
      third.body.data.interaction.id,
    ]
  )
  assert.equal(all.body.data.hasMore, false)

  const pageOne = await client.get(`${url}?limit=2`)
  assert.equal(pageOne.body.data.interactions.length, 2)
  assert.equal(pageOne.body.data.hasMore, true)
  const pageTwo = await client.get(`${url}?limit=2&page=2`)
  assert.equal(pageTwo.body.data.interactions.length, 2)
  assert.equal(pageTwo.body.data.hasMore, false)
  assert.equal(pageTwo.body.data.interactions[0].id, interaction.id)

  const persisted = await prisma.interaction.findMany({
    where: { leadId: lead.id },
  })
  assert.equal(persisted.length, 4)
  assert.ok(persisted.every((entry) => entry.authorId === rep.id))
  assert.equal(
    await prisma.leadStageHistory.count({ where: { leadId: lead.id } }),
    0
  )
  assert.equal(
    await prisma.leadAssignmentHistory.count({ where: { leadId: lead.id } }),
    0
  )
  assert.equal(await prisma.followUp.count({ where: { leadId: lead.id } }), 0)
})

it("enforces lead scope and lead permissions across roles", async () => {
  const department = await prisma.department.create({
    data: { name: "Interaction sales" },
  })
  const admin = await createUser({ role: "ADMIN" })
  const manager = await createUser({
    role: "SALES_MANAGER",
    departmentId: department.id,
  })
  const rep = await createUser({ departmentId: department.id })
  const teammate = await createUser({ departmentId: department.id })
  const outsider = await createUser()
  const viewer = await createUser({ role: "VIEWER" })

  const adminSession = await login(admin)
  const customRole = await adminSession.client
    .post("/api/roles")
    .set("x-csrf-token", adminSession.csrf)
    .send({
      name: "Interaction Support",
      permissions: ["leads:create", "leads:read", "leads:update"],
    })
  assert.equal(customRole.status, 201)
  const customUser = await createUser({ role: customRole.body.data.role })

  const teamLead = await makeLead(manager, rep.id)
  const unassignedLead = await makeLead(admin, null)
  const outsideLead = await makeLead(outsider, outsider.id)
  const draft = {
    type: "NOTE",
    description: "Checked in",
    occurredAt: "2026-12-29T10:00:00.000Z",
  }

  const sessions = {
    admin: await login(admin),
    manager: await login(manager),
    rep: await login(rep),
    teammate: await login(teammate),
    outsider: await login(outsider),
    viewer: await login(viewer),
    custom: await login(customUser),
  }

  async function post(session, leadId) {
    return session.client
      .post(endpoint(leadId))
      .set("x-csrf-token", session.csrf)
      .send(draft)
  }

  assert.equal((await api().get(endpoint(teamLead.id))).status, 401)
  assert.equal(
    (await api().post(endpoint(teamLead.id)).send(draft)).status,
    401
  )

  const missing = await sessions.admin.client.get(endpoint("missing-lead"))
  assert.equal(missing.status, 404)
  assert.equal(missing.body.error.code, "LEAD_NOT_FOUND")
  assert.equal((await post(sessions.admin, "missing-lead")).status, 404)

  assert.equal((await post(sessions.admin, outsideLead.id)).status, 201)

  assert.equal((await post(sessions.manager, teamLead.id)).status, 201)
  assert.equal((await post(sessions.manager, unassignedLead.id)).status, 201)
  assert.equal(
    (await sessions.manager.client.get(endpoint(outsideLead.id))).status,
    404
  )
  assert.equal((await post(sessions.manager, outsideLead.id)).status, 404)

  assert.equal(
    (await sessions.rep.client.get(endpoint(teamLead.id))).status,
    200
  )
  assert.equal((await post(sessions.rep, teamLead.id)).status, 201)
  assert.equal(
    (await sessions.teammate.client.get(endpoint(teamLead.id))).status,
    404
  )
  assert.equal((await post(sessions.teammate, teamLead.id)).status, 404)

  assert.equal(
    (await sessions.viewer.client.get(endpoint(teamLead.id))).status,
    200
  )
  assert.equal((await post(sessions.viewer, teamLead.id)).status, 403)

  const ownLead = await sessions.custom.client
    .post("/api/leads")
    .set("x-csrf-token", sessions.custom.csrf)
    .send({ contactName: "Custom lead", phone: "555-0199" })
  assert.equal(ownLead.status, 201)
  assert.equal(
    (await post(sessions.custom, ownLead.body.data.lead.id)).status,
    201
  )
  assert.equal(
    (await sessions.custom.client.get(endpoint(teamLead.id))).status,
    404
  )
  assert.equal((await post(sessions.custom, teamLead.id)).status, 404)

  const readPermission = await prisma.permission.findUniqueOrThrow({
    where: { name: "leads:read" },
  })
  const updatePermission = await prisma.permission.findUniqueOrThrow({
    where: { name: "leads:update" },
  })
  await prisma.userPermissionOverride.create({
    data: { userId: rep.id, permissionId: readPermission.id, allowed: false },
  })
  assert.equal(
    (await sessions.rep.client.get(endpoint(teamLead.id))).status,
    403
  )
  await prisma.userPermissionOverride.delete({
    where: {
      userId_permissionId: { userId: rep.id, permissionId: readPermission.id },
    },
  })
  await prisma.userPermissionOverride.create({
    data: { userId: rep.id, permissionId: updatePermission.id, allowed: false },
  })
  assert.equal((await post(sessions.rep, teamLead.id)).status, 403)
})

it("does not create interactions when a follow-up is completed", async () => {
  const rep = await createUser()
  const { client, csrf } = await login(rep)
  const lead = await makeLead(rep)

  const scheduled = await client
    .post("/api/followups")
    .set("x-csrf-token", csrf)
    .send({
      leadId: lead.id,
      title: "Call about proposal",
      dueAt: "2026-12-29T10:00:00.000Z",
    })
  assert.equal(scheduled.status, 201)
  const completed = await client
    .post(`/api/followups/${scheduled.body.data.followup.id}/complete`)
    .set("x-csrf-token", csrf)
  assert.equal(completed.status, 200)

  const interactions = await client.get(endpoint(lead.id))
  assert.equal(interactions.status, 200)
  assert.deepEqual(interactions.body.data.interactions, [])
})
