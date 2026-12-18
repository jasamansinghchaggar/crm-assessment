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

function createDepartment(name = uniqueEmail("department")) {
  return prisma.department.create({ data: { name } })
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

describe("team administration authorization", () => {
  it("protects department, role, and user management endpoints", async () => {
    const manager = await makeUser("SALES_MANAGER")
    const rep = await makeUser("SALES_REP")
    const viewer = await makeUser("VIEWER")
    const { client: managerClient, csrf: managerCsrf } = await loginAs(manager)
    const { client: repClient } = await loginAs(rep)
    const { client: viewerClient } = await loginAs(viewer)

    for (const request of [
      () => api().get("/api/departments"),
      () => api().post("/api/departments").send({ name: "Anon" }),
      () => api().patch("/api/departments/missing").send({ name: "Anon" }),
      () => api().delete("/api/departments/missing"),
      () => api().get("/api/roles"),
      () => api().patch("/api/users/missing").send({ name: "Anon" }),
    ]) {
      assert.equal((await request()).status, 401)
    }

    assert.equal((await managerClient.get("/api/departments")).status, 403)
    assert.equal(
      (
        await managerClient
          .post("/api/departments")
          .set("x-csrf-token", managerCsrf)
          .send({ name: "Managers" })
      ).status,
      403
    )
    assert.equal((await managerClient.get("/api/roles")).status, 403)
    assert.equal(
      (
        await managerClient
          .patch(`/api/users/${rep.id}`)
          .set("x-csrf-token", managerCsrf)
          .send({ name: "Not Allowed" })
      ).status,
      403
    )
    assert.equal((await managerClient.get("/api/users")).status, 200)
    assert.equal((await viewerClient.get("/api/users")).status, 403)
    assert.equal((await repClient.get("/api/users")).status, 403)
    assert.equal((await repClient.get("/api/departments")).status, 403)
  })
})

describe("department management", () => {
  it("creates, lists, updates, and deletes departments", async () => {
    const admin = await makeUser("ADMIN")
    const { client, csrf } = await loginAs(admin)

    const created = await client
      .post("/api/departments")
      .set("x-csrf-token", csrf)
      .send({ name: "Sales", description: "Field sales team" })
    assert.equal(created.status, 201)
    assert.equal(created.body.data.department.name, "Sales")
    assert.equal(created.body.data.department.description, "Field sales team")
    assert.equal(created.body.data.department.memberCount, 0)

    const departmentId = created.body.data.department.id
    const duplicate = await client
      .post("/api/departments")
      .set("x-csrf-token", csrf)
      .send({ name: " sales " })
    assert.equal(duplicate.status, 409)
    assert.equal(duplicate.body.error.code, "DEPARTMENT_ALREADY_EXISTS")

    const emptyName = await client
      .post("/api/departments")
      .set("x-csrf-token", csrf)
      .send({ name: "   " })
    assert.equal(emptyName.status, 422)

    const second = await client
      .post("/api/departments")
      .set("x-csrf-token", csrf)
      .send({ name: "Support" })
    assert.equal(second.status, 201)

    const firstPage = await client.get("/api/departments?limit=1")
    assert.equal(firstPage.status, 200)
    assert.equal(firstPage.body.data.departments.length, 1)
    assert.equal(firstPage.body.data.hasMore, true)

    const secondPage = await client.get("/api/departments?limit=1&page=2")
    assert.equal(secondPage.body.data.departments.length, 1)
    assert.equal(secondPage.body.data.hasMore, false)

    const updated = await client
      .patch(`/api/departments/${departmentId}`)
      .set("x-csrf-token", csrf)
      .send({ name: "Revenue", description: "" })
    assert.equal(updated.status, 200)
    assert.equal(updated.body.data.department.name, "Revenue")
    assert.equal(updated.body.data.department.description, null)

    const duplicateUpdate = await client
      .patch(`/api/departments/${departmentId}`)
      .set("x-csrf-token", csrf)
      .send({ name: "SUPPORT" })
    assert.equal(duplicateUpdate.status, 409)

    const emptyUpdate = await client
      .patch(`/api/departments/${departmentId}`)
      .set("x-csrf-token", csrf)
      .send({})
    assert.equal(emptyUpdate.status, 422)

    const deleted = await client
      .delete(`/api/departments/${second.body.data.department.id}`)
      .set("x-csrf-token", csrf)
    assert.equal(deleted.status, 200)
    assert.equal(
      (await client.get("/api/departments")).body.data.departments.length,
      1
    )

    assert.equal(
      (
        await client
          .patch("/api/departments/missing")
          .set("x-csrf-token", csrf)
          .send({ name: "Missing" })
      ).status,
      404
    )
    assert.equal(
      (
        await client
          .delete("/api/departments/missing")
          .set("x-csrf-token", csrf)
      ).status,
      404
    )
  })

  it("unassigns members when their department is deleted", async () => {
    const admin = await makeUser("ADMIN")
    const department = await createDepartment("Sales")
    const rep = await makeUser("SALES_REP", { departmentId: department.id })
    const { client, csrf } = await loginAs(admin)

    const removed = await client
      .delete(`/api/departments/${department.id}`)
      .set("x-csrf-token", csrf)
    assert.equal(removed.status, 200)

    const users = await client.get("/api/users")
    const updatedRep = users.body.data.users.find(({ id }) => id === rep.id)
    assert.equal(updatedRep.department, null)
  })
})

describe("user administration", () => {
  it("updates a user's name, department, role, and status with immediate effect", async () => {
    const admin = await makeUser("ADMIN")
    const department = await createDepartment("Sales")
    const rep = await makeUser("SALES_REP")
    const managerRole = await getRole("SALES_MANAGER")
    const { client, csrf } = await loginAs(admin)
    const { client: repClient } = await loginAs(rep)

    const roles = await client.get("/api/roles")
    assert.equal(roles.status, 200)
    assert.deepEqual(
      roles.body.data.roles.map(({ name }) => name),
      ["ADMIN", "SALES_MANAGER", "SALES_REP", "VIEWER"]
    )

    const promoted = await client
      .patch(`/api/users/${rep.id}`)
      .set("x-csrf-token", csrf)
      .send({
        name: "Morgan Lee",
        departmentId: department.id,
        roleId: managerRole.id,
      })
    assert.equal(promoted.status, 200)
    assert.equal(promoted.body.data.user.name, "Morgan Lee")
    assert.equal(promoted.body.data.user.department.id, department.id)
    assert.equal(promoted.body.data.user.role.name, "SALES_MANAGER")

    assert.equal((await repClient.get("/api/users")).status, 200)

    const deactivated = await client
      .patch(`/api/users/${rep.id}`)
      .set("x-csrf-token", csrf)
      .send({ status: "INACTIVE" })
    assert.equal(deactivated.status, 200)
    assert.equal(deactivated.body.data.user.status, "INACTIVE")
    assert.equal((await repClient.get("/api/leads")).status, 401)

    const unassigned = await client
      .patch(`/api/users/${rep.id}`)
      .set("x-csrf-token", csrf)
      .send({ departmentId: null })
    assert.equal(unassigned.status, 200)
    assert.equal(unassigned.body.data.user.department, null)

    const activeSessions = await prisma.session.count({
      where: { userId: rep.id, revokedAt: null },
    })
    assert.equal(activeSessions, 0)
  })

  it("validates user updates and prevents self-lockout", async () => {
    const admin = await makeUser("ADMIN")
    const rep = await makeUser("SALES_REP")
    const adminRole = await getRole("ADMIN")
    const { client, csrf } = await loginAs(admin)

    assert.equal(
      (
        await client
          .patch(`/api/users/${rep.id}`)
          .set("x-csrf-token", csrf)
          .send({})
      ).status,
      422
    )
    assert.equal(
      (
        await client
          .patch(`/api/users/${rep.id}`)
          .set("x-csrf-token", csrf)
          .send({ status: "PENDING" })
      ).status,
      422
    )
    assert.equal(
      (
        await client
          .patch(`/api/users/${rep.id}`)
          .set("x-csrf-token", csrf)
          .send({ departmentId: "missing" })
      ).status,
      404
    )
    assert.equal(
      (
        await client
          .patch(`/api/users/${rep.id}`)
          .set("x-csrf-token", csrf)
          .send({ roleId: "missing" })
      ).status,
      404
    )
    assert.equal(
      (
        await client
          .patch("/api/users/missing")
          .set("x-csrf-token", csrf)
          .send({ name: "Nobody" })
      ).status,
      404
    )

    const deactivateSelf = await client
      .patch(`/api/users/${admin.id}`)
      .set("x-csrf-token", csrf)
      .send({ status: "INACTIVE" })
    assert.equal(deactivateSelf.status, 409)
    assert.equal(
      deactivateSelf.body.error.code,
      "SELF_ACCOUNT_CHANGE_NOT_ALLOWED"
    )

    const changeOwnRole = await client
      .patch(`/api/users/${admin.id}`)
      .set("x-csrf-token", csrf)
      .send({ roleId: adminRole.id })
    assert.equal(changeOwnRole.status, 409)

    const renameSelf = await client
      .patch(`/api/users/${admin.id}`)
      .set("x-csrf-token", csrf)
      .send({ name: "Renamed Admin" })
    assert.equal(renameSelf.status, 200)
    assert.equal(renameSelf.body.data.user.name, "Renamed Admin")
  })
})
