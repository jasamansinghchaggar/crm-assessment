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

const url = "/api/followups"
const past = "2020-01-01T09:00:00+05:30"
const future = "2099-01-01T09:00:00.000Z"

it("schedules, filters, reschedules, and completes a persisted follow-up", async () => {
  const rep = await createUser()
  const { client, csrf } = await login(rep)
  const lead = await prisma.lead.create({
    data: {
      contactName: "Follow-up lifecycle",
      createdById: rep.id,
      assignedToId: rep.id,
    },
  })
  const draft = { leadId: lead.id, title: "Call about proposal", dueAt: past }
  assert.equal((await client.post(url).send(draft)).status, 403)
  assert.equal(
    (
      await client
        .post(url)
        .set("x-csrf-token", csrf)
        .send({ ...draft, dueAt: "2020-01-01T09:00" })
    ).status,
    422
  )

  const created = await client.post(url).set("x-csrf-token", csrf).send(draft)
  assert.equal(created.status, 201)
  const { followup } = created.body.data
  assert.equal(followup.status, "OVERDUE")
  assert.equal(followup.dueAt, "2020-01-01T03:30:00.000Z")
  assert.equal(followup.responsibleUser.id, rep.id)
  const path = `${url}/${followup.id}`
  const overdue = await client.get(`${url}?mine=true&status=OVERDUE`)
  assert.deepEqual(
    overdue.body.data.followups.map(({ id }) => id),
    [followup.id]
  )

  const rescheduled = await client
    .patch(path)
    .set("x-csrf-token", csrf)
    .send({ dueAt: future })
  assert.equal(rescheduled.status, 200)
  assert.equal(rescheduled.body.data.followup.status, "UPCOMING")

  const completed = await client
    .post(`${path}/complete`)
    .set("x-csrf-token", csrf)
  assert.equal(completed.status, 200)
  assert.equal(completed.body.data.followup.status, "COMPLETED")
  assert.ok(completed.body.data.followup.completedAt)
  const repeat = await client.post(`${path}/complete`).set("x-csrf-token", csrf)
  assert.equal(
    repeat.body.data.followup.completedAt,
    completed.body.data.followup.completedAt
  )
  const rejected = await client
    .patch(path)
    .set("x-csrf-token", csrf)
    .send({ dueAt: past })
  assert.equal(rejected.status, 409)
  assert.equal(rejected.body.error.code, "FOLLOWUP_COMPLETED")
  const open = await client.get(`${url}?leadId=${lead.id}&status=UPCOMING`)
  assert.deepEqual(open.body.data.followups, [])
})

it("checks lead scope, responsible user and permission overrides", async () => {
  const department = await prisma.department.create({
    data: { name: "Follow-up sales" },
  })
  const manager = await createUser({
    role: "SALES_MANAGER",
    departmentId: department.id,
  })
  const rep = await createUser({ departmentId: department.id })
  const outsider = await createUser()
  const viewer = await createUser({ role: "VIEWER" })
  const lead = await prisma.lead.create({
    data: {
      contactName: "Scoped lead",
      createdById: manager.id,
      assignedToId: rep.id,
    },
  })
  const { client, csrf } = await login(manager)
  const draft = { leadId: lead.id, title: "Check renewal", dueAt: past }
  const denied = await client
    .post(url)
    .set("x-csrf-token", csrf)
    .send({ ...draft, responsibleUserId: outsider.id })
  assert.equal(denied.status, 403)
  const created = await client
    .post(url)
    .set("x-csrf-token", csrf)
    .send({ ...draft, responsibleUserId: rep.id })
  assert.equal(created.status, 201)
  const { followup } = created.body.data
  const path = `${url}/${followup.id}`
  const outside = await login(outsider)
  assert.deepEqual(
    (await outside.client.get(`${url}?leadId=${lead.id}`)).body.data.followups,
    []
  )
  assert.equal(
    (
      await outside.client
        .post(`${path}/complete`)
        .set("x-csrf-token", outside.csrf)
    ).status,
    404
  )
  assert.equal(
    (
      await outside.client
        .post(url)
        .set("x-csrf-token", outside.csrf)
        .send(draft)
    ).status,
    404
  )

  const readonly = await login(viewer)
  assert.equal(
    (await readonly.client.get(`${url}?leadId=${lead.id}`)).body.data.followups
      .length,
    1
  )
  assert.equal(
    (
      await readonly.client
        .post(`${path}/complete`)
        .set("x-csrf-token", readonly.csrf)
    ).status,
    403
  )

  const owner = await login(rep)
  assert.equal(
    (await owner.client.get(`${url}?mine=true`)).body.data.followups.length,
    1
  )
  const permission = await prisma.permission.findUniqueOrThrow({
    where: { name: "followups:read" },
  })
  await prisma.userPermissionOverride.create({
    data: { userId: rep.id, permissionId: permission.id, allowed: false },
  })
  assert.equal((await owner.client.get(url)).status, 403)
  assert.equal((await api().get(url)).status, 401)
})
