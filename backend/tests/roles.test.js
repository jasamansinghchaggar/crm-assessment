import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import { after, before, beforeEach, describe, it } from "node:test"
import { PERMISSIONS } from "@/constants/permissions.js"
import { createRole as createRoleService } from "@/services/role.service.js"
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

function uniqueRoleName(prefix = "Custom Role") {
  return `${prefix} ${randomUUID().slice(0, 8)}`
}

function makeUser(role = "ADMIN", overrides = {}) {
  return createUser({ role, password: PASSWORD, ...overrides })
}

async function loginAs(user) {
  const { client, csrf } = await loginAgent({
    email: user.email,
    password: PASSWORD,
  })
  return { client, csrf }
}

async function createRoleRequest(client, csrf, overrides = {}) {
  return client
    .post("/api/roles")
    .set("x-csrf-token", csrf)
    .send({
      name: uniqueRoleName(),
      permissions: ["leads:read"],
      ...overrides,
    })
}

async function createRoleRecord(client, csrf, overrides = {}) {
  const res = await createRoleRequest(client, csrf, overrides)
  assert.equal(res.status, 201)
  return res.body.data.role
}

describe("custom role CRUD", () => {
  it("creates, lists, reads, updates and deletes custom roles with validation", async () => {
    const admin = await makeUser()
    const { client, csrf } = await loginAs(admin)

    const created = await createRoleRequest(client, csrf, {
      name: "  Sales Support  ",
      description: "  Handles inbound  ",
      permissions: ["leads:read", "dashboard:read"],
    })
    assert.equal(created.status, 201)
    const role = created.body.data.role
    assert.equal(role.name, "Sales Support")
    assert.equal(role.description, "Handles inbound")
    assert.equal(role.isSystem, false)
    assert.equal(role.systemKey, null)
    assert.equal(role.scope, "OWN")
    assert.deepEqual(role.permissions, ["dashboard:read", "leads:read"])
    assert.equal(role.userCount, 0)
    assert.equal(role.pendingInvitationCount, 0)

    const duplicate = await createRoleRequest(client, csrf, {
      name: "sales support",
      permissions: [],
    })
    assert.equal(duplicate.status, 409)
    assert.equal(duplicate.body.error.code, "ROLE_ALREADY_EXISTS")

    const builtInDuplicate = await createRoleRequest(client, csrf, {
      name: "viewer",
      permissions: [],
    })
    assert.equal(builtInDuplicate.status, 409)
    assert.equal(builtInDuplicate.body.error.code, "ROLE_ALREADY_EXISTS")

    for (const body of [
      { name: "Unknown permission", permissions: ["not:a:permission"] },
      { name: "Duplicate permissions", permissions: ["leads:read", "leads:read"] },
      { name: "System key injection", permissions: [], systemKey: "ADMIN" },
      { name: "Scope injection", permissions: [], scope: "ORGANIZATION" },
      { name: "   ", permissions: [] },
    ]) {
      const res = await client
        .post("/api/roles")
        .set("x-csrf-token", csrf)
        .send(body)
      assert.equal(res.status, 422)
      assert.equal(res.body.error.code, "VALIDATION_ERROR")
    }

    const noCsrf = await client
      .post("/api/roles")
      .send({ name: uniqueRoleName(), permissions: [] })
    assert.equal(noCsrf.status, 403)

    const catalog = await client.get("/api/roles/permissions")
    assert.equal(catalog.status, 200)
    assert.deepEqual(
      catalog.body.data.permissions.map(({ name }) => name),
      PERMISSIONS.map(({ name }) => name)
    )

    const firstPage = await client.get("/api/roles?limit=2")
    assert.equal(firstPage.status, 200)
    assert.equal(firstPage.body.data.roles.length, 2)
    assert.equal(firstPage.body.data.hasMore, true)
    assert.equal((await client.get("/api/roles?limit=101")).status, 422)

    const detail = await client.get(`/api/roles/${role.id}`)
    assert.equal(detail.status, 200)
    assert.equal(detail.body.data.role.id, role.id)
    assert.deepEqual(detail.body.data.role.permissions, role.permissions)
    assert.equal((await client.get("/api/roles/missing")).status, 404)

    const updated = await client
      .patch(`/api/roles/${role.id}`)
      .set("x-csrf-token", csrf)
      .send({
        name: "Sales Enablement",
        description: "",
        permissions: ["leads:read"],
      })
    assert.equal(updated.status, 200)
    assert.equal(updated.body.data.role.name, "Sales Enablement")
    assert.equal(updated.body.data.role.description, null)
    assert.deepEqual(updated.body.data.role.permissions, ["leads:read"])

    const duplicateUpdate = await client
      .patch(`/api/roles/${role.id}`)
      .set("x-csrf-token", csrf)
      .send({ name: "VIEWER" })
    assert.equal(duplicateUpdate.status, 409)
    assert.equal(duplicateUpdate.body.error.code, "ROLE_ALREADY_EXISTS")

    assert.equal(
      (
        await client
          .patch(`/api/roles/${role.id}`)
          .set("x-csrf-token", csrf)
          .send({})
      ).status,
      422
    )

    const deleted = await client
      .delete(`/api/roles/${role.id}`)
      .set("x-csrf-token", csrf)
    assert.equal(deleted.status, 200)
    assert.equal(deleted.body.data.role.id, role.id)
    assert.equal((await client.get(`/api/roles/${role.id}`)).status, 404)
    assert.equal(
      (
        await client
          .delete(`/api/roles/${role.id}`)
          .set("x-csrf-token", csrf)
      ).status,
      404
    )
  })

  it("requires authentication and the appropriate role permissions", async () => {
    const admin = await makeUser()
    const adminSession = await loginAs(admin)
    const readOnlyRole = await createRoleRecord(
      adminSession.client,
      adminSession.csrf,
      {
        name: "Role Auditor",
        permissions: ["roles:read"],
      }
    )
    const reader = await makeUser(readOnlyRole)
    const viewer = await makeUser("VIEWER")
    const { client: readerClient, csrf: readerCsrf } = await loginAs(reader)
    const { client: viewerClient } = await loginAs(viewer)

    for (const request of [
      () => api().get("/api/roles"),
      () => api().get("/api/roles/permissions"),
      () => api().get("/api/roles/missing"),
      () => api().post("/api/roles").send({ name: "Anon", permissions: [] }),
      () =>
        api()
          .patch("/api/roles/missing")
          .send({ name: "Anon" }),
      () => api().delete("/api/roles/missing"),
    ]) {
      assert.equal((await request()).status, 401)
    }

    assert.equal((await viewerClient.get("/api/roles")).status, 403)
    assert.equal(
      (await readerClient.get("/api/roles")).status,
      200
    )
    assert.equal(
      (await readerClient.get("/api/roles/permissions")).status,
      200
    )
    assert.equal(
      (await readerClient.get("/api/roles/missing")).status,
      404
    )

    const deniedCreate = await createRoleRequest(readerClient, readerCsrf)
    assert.equal(deniedCreate.status, 403)
    assert.equal(deniedCreate.body.error.code, "FORBIDDEN")

    assert.equal(
      (
        await readerClient
          .patch(`/api/roles/${readOnlyRole.id}`)
          .set("x-csrf-token", readerCsrf)
          .send({ name: "Cannot Edit" })
      ).status,
      403
    )
    assert.equal(
      (
        await readerClient
          .delete(`/api/roles/${readOnlyRole.id}`)
          .set("x-csrf-token", readerCsrf)
      ).status,
      403
    )
  })
})

describe("role protection and delegation", () => {
  it("protects all built-in system roles from edits and deletion", async () => {
    const admin = await makeUser()
    const { client, csrf } = await loginAs(admin)

    for (const name of ["ADMIN", "SALES_MANAGER", "SALES_REP", "VIEWER"]) {
      const role = await getRole(name)
      const patched = await client
        .patch(`/api/roles/${role.id}`)
        .set("x-csrf-token", csrf)
        .send({ name: `${name}_CHANGED` })
      assert.equal(patched.status, 403)
      assert.equal(patched.body.error.code, "SYSTEM_ROLE_PROTECTED")

      const deleted = await client
        .delete(`/api/roles/${role.id}`)
        .set("x-csrf-token", csrf)
      assert.equal(deleted.status, 403)
      assert.equal(deleted.body.error.code, "SYSTEM_ROLE_PROTECTED")
    }

    const directory = await client.get("/api/roles")
    assert.equal(directory.status, 200)
    const systemRoles = directory.body.data.roles.filter(
      ({ isSystem }) => isSystem
    )
    assert.deepEqual(
      systemRoles.map(({ name }) => name).sort(),
      ["ADMIN", "SALES_MANAGER", "SALES_REP", "VIEWER"]
    )
  })

  it("prevents delegated actors from exceeding their permissions or editing protected roles", async () => {
    const admin = await makeUser()
    const adminSession = await loginAs(admin)
    const managerRole = await createRoleRecord(
      adminSession.client,
      adminSession.csrf,
      {
        name: "Role Manager",
        permissions: [
          "roles:read",
          "roles:create",
          "roles:update",
          "roles:delete",
          "users:update",
          "users:invite",
          "leads:read",
          "followups:read",
          "reports:read",
          "dashboard:read",
        ],
      }
    )
    const actor = await makeUser(managerRole)
    const { client, csrf } = await loginAs(actor)

    const ownSubset = await createRoleRequest(client, csrf, {
      name: "Delegated Support",
      permissions: ["leads:read"],
    })
    assert.equal(ownSubset.status, 201)

    const escalatesNewRole = await createRoleRequest(client, csrf, {
      name: "Escalated Role",
      permissions: ["leads:read", "leads:update"],
    })
    assert.equal(escalatesNewRole.status, 403)
    assert.equal(
      escalatesNewRole.body.error.code,
      "PERMISSION_GRANT_NOT_ALLOWED"
    )

    const broaderRole = await createRoleRecord(
      adminSession.client,
      adminSession.csrf,
      {
        name: "Broader Role",
        permissions: ["leads:read", "leads:update"],
      }
    )
    const broaderEdit = await client
      .patch(`/api/roles/${broaderRole.id}`)
      .set("x-csrf-token", csrf)
      .send({ name: "Renamed Broader" })
    assert.equal(broaderEdit.status, 403)
    assert.equal(broaderEdit.body.error.code, "ROLE_ACCESS_NOT_ALLOWED")

    const broaderDelete = await client
      .delete(`/api/roles/${broaderRole.id}`)
      .set("x-csrf-token", csrf)
    assert.equal(broaderDelete.status, 403)
    assert.equal(broaderDelete.body.error.code, "ROLE_ACCESS_NOT_ALLOWED")

    const selfEdit = await client
      .patch(`/api/roles/${managerRole.id}`)
      .set("x-csrf-token", csrf)
      .send({ name: "Cannot Edit Self Role" })
    assert.equal(selfEdit.status, 403)
    assert.equal(selfEdit.body.error.code, "SELF_ROLE_NOT_ALLOWED")

    const selfDelete = await client
      .delete(`/api/roles/${managerRole.id}`)
      .set("x-csrf-token", csrf)
    assert.equal(selfDelete.status, 403)
    assert.equal(selfDelete.body.error.code, "SELF_ROLE_NOT_ALLOWED")

    const target = await makeUser("VIEWER")
    const assignUser = await client
      .patch(`/api/users/${target.id}`)
      .set("x-csrf-token", csrf)
      .send({ roleId: broaderRole.id })
    assert.equal(assignUser.status, 403)
    assert.equal(assignUser.body.error.code, "ROLE_NOT_ALLOWED")

    const invite = await client
      .post("/api/invitations")
      .set("x-csrf-token", csrf)
      .send({ email: uniqueEmail("escalated"), roleId: broaderRole.id })
    assert.equal(invite.status, 403)
    assert.equal(invite.body.error.code, "ROLE_NOT_ALLOWED")
  })

  it("re-reads actor permissions inside role write transactions", async () => {
    const admin = await makeUser()
    const adminSession = await loginAs(admin)
    const delegatorRole = await createRoleRecord(
      adminSession.client,
      adminSession.csrf,
      {
        name: "Temporary Delegator",
        permissions: ["roles:create"],
      }
    )
    const actor = await makeUser(delegatorRole)
    const permission = await prisma.permission.findUniqueOrThrow({
      where: { name: "roles:create" },
    })

    await prisma.rolePermission.deleteMany({
      where: { roleId: delegatorRole.id, permissionId: permission.id },
    })

    await assert.rejects(
      () =>
        createRoleService(
          { id: actor.id },
          { name: uniqueRoleName("Stale"), permissions: [] }
        ),
      (error) => error.status === 403 && error.code === "FORBIDDEN"
    )
  })
})

describe("role usage and assignment behavior", () => {
  it("reports user and invitation usage and blocks deleting an in-use role", async () => {
    const admin = await makeUser()
    const { client, csrf } = await loginAs(admin)
    const role = await createRoleRecord(client, csrf, {
      name: "Used Support Role",
      permissions: ["leads:read"],
    })
    const assigned = await makeUser(role)

    const invitedEmail = uniqueEmail("role-invite")
    const invitation = await client
      .post("/api/invitations")
      .set("x-csrf-token", csrf)
      .send({ email: invitedEmail, roleId: role.id })
    assert.equal(invitation.status, 201)

    const detail = await client.get(`/api/roles/${role.id}`)
    assert.equal(detail.status, 200)
    assert.equal(detail.body.data.role.userCount, 2)
    assert.equal(detail.body.data.role.pendingInvitationCount, 1)

    const directory = await client.get("/api/roles")
    const listed = directory.body.data.roles.find(({ id }) => id === role.id)
    assert.equal(listed.userCount, 2)
    assert.equal(listed.pendingInvitationCount, 1)

    const deleted = await client
      .delete(`/api/roles/${role.id}`)
      .set("x-csrf-token", csrf)
    assert.equal(deleted.status, 409)
    assert.equal(deleted.body.error.code, "ROLE_IN_USE")
    assert.equal(deleted.body.error.details.userCount, 2)
    assert.equal(deleted.body.error.details.pendingInvitationCount, 1)

    const stored = await prisma.role.findUnique({ where: { id: role.id } })
    assert.ok(stored)
    const storedAssigned = await prisma.user.findUnique({
      where: { id: assigned.id },
    })
    assert.equal(storedAssigned.roleId, role.id)
    const storedInvitation = await prisma.invitation.findFirst({
      where: { email: invitedEmail },
    })
    assert.equal(storedInvitation.roleId, role.id)
  })

  it("keeps role deletion safe against a concurrent assignment", async () => {
    const admin = await makeUser()
    const first = await loginAs(admin)
    const second = await loginAs(admin)
    const role = await createRoleRecord(first.client, first.csrf, {
      name: "Concurrent Assignment Role",
      permissions: ["leads:read"],
    })
    const target = await makeUser("SALES_REP")

    const [deleted, assigned] = await Promise.all([
      first.client
        .delete(`/api/roles/${role.id}`)
        .set("x-csrf-token", first.csrf),
      second.client
        .patch(`/api/users/${target.id}`)
        .set("x-csrf-token", second.csrf)
        .send({ roleId: role.id }),
    ])

    assert.notEqual(deleted.status, 500)
    assert.notEqual(assigned.status, 500)

    const storedRole = await prisma.role.findUnique({ where: { id: role.id } })
    const storedUser = await prisma.user.findUnique({ where: { id: target.id } })
    if (!storedRole) {
      assert.equal(deleted.status, 200)
      assert.notEqual(storedUser.roleId, role.id)
    }
  })

  it("keeps role deletion safe against a concurrent invitation", async () => {
    const admin = await makeUser()
    const first = await loginAs(admin)
    const second = await loginAs(admin)
    const role = await createRoleRecord(first.client, first.csrf, {
      name: "Concurrent Invitation Role",
      permissions: ["leads:read"],
    })
    const invitedEmail = uniqueEmail("concurrent-invite")

    const [deleted, invited] = await Promise.all([
      first.client
        .delete(`/api/roles/${role.id}`)
        .set("x-csrf-token", first.csrf),
      second.client
        .post("/api/invitations")
        .set("x-csrf-token", second.csrf)
        .send({ email: invitedEmail, roleId: role.id }),
    ])

    assert.notEqual(deleted.status, 500)
    assert.notEqual(invited.status, 500)

    const storedRole = await prisma.role.findUnique({ where: { id: role.id } })
    const storedUser = await prisma.user.findUnique({
      where: { email: invitedEmail },
    })
    const storedInvitation = await prisma.invitation.findFirst({
      where: { email: invitedEmail },
    })
    if (!storedRole) {
      assert.equal(deleted.status, 200)
      assert.equal(storedUser, null)
      assert.equal(storedInvitation, null)
    }
  })

  it("applies role permission changes on the next request and scopes custom roles to own records", async () => {
    const admin = await makeUser()
    const adminSession = await loginAs(admin)
    const role = await createRoleRecord(
      adminSession.client,
      adminSession.csrf,
      {
        name: "Custom Sales User",
        permissions: ["leads:read", "leads:create"],
      }
    )
    const customUser = await makeUser(role)
    const rep = await makeUser("SALES_REP")
    const { client: customClient, csrf: customCsrf } = await loginAs(customUser)

    const ownLead = await customClient
      .post("/api/leads")
      .set("x-csrf-token", customCsrf)
      .send({ contactName: "Own Lead", phone: "555-0101" })
    assert.equal(ownLead.status, 201)
    assert.equal(ownLead.body.data.lead.assignedTo.id, customUser.id)

    const otherLead = await adminSession.client
      .post("/api/leads")
      .set("x-csrf-token", adminSession.csrf)
      .send({
        contactName: "Unassigned Lead",
        email: uniqueEmail("lead"),
        company: "Other Co",
      })
    assert.equal(otherLead.status, 201)

    const list = await customClient.get("/api/leads")
    assert.equal(list.status, 200)
    assert.deepEqual(
      list.body.data.leads.map(({ id }) => id),
      [ownLead.body.data.lead.id]
    )

    const me = await customClient.get("/api/auth/me")
    assert.equal(me.status, 200)
    assert.equal(me.body.data.user.role.systemKey, null)
    assert.equal(me.body.data.user.role.scope, "OWN")

    const assignees = await adminSession.client.get("/api/leads/assignees")
    assert.equal(assignees.status, 200)
    assert.ok(assignees.body.data.assignees.some(({ id }) => id === rep.id))
    assert.ok(
      !assignees.body.data.assignees.some(({ id }) => id === customUser.id)
    )

    const assignCustomRole = await adminSession.client
      .patch(`/api/leads/${otherLead.body.data.lead.id}/assignment`)
      .set("x-csrf-token", adminSession.csrf)
      .send({ assignedToId: customUser.id })
    assert.equal(assignCustomRole.status, 403)
    assert.equal(assignCustomRole.body.error.code, "ASSIGNEE_NOT_ALLOWED")

    const revoked = await adminSession.client
      .patch(`/api/roles/${role.id}`)
      .set("x-csrf-token", adminSession.csrf)
      .send({ permissions: ["leads:create"] })
    assert.equal(revoked.status, 200)

    const denied = await customClient.get("/api/leads")
    assert.equal(denied.status, 403)
    assert.equal(denied.body.error.code, "FORBIDDEN")

    const restored = await adminSession.client
      .patch(`/api/roles/${role.id}`)
      .set("x-csrf-token", adminSession.csrf)
      .send({ permissions: ["leads:create", "leads:read"] })
    assert.equal(restored.status, 200)
    assert.equal((await customClient.get("/api/leads")).status, 200)
  })

  it("keeps assignable role sources separate from the management directory", async () => {
    const admin = await makeUser()
    const adminSession = await loginAs(admin)
    const manager = await makeUser("SALES_MANAGER")
    const { client: managerClient } = await loginAs(manager)
    const customRole = await createRoleRecord(
      adminSession.client,
      adminSession.csrf,
      {
        name: "Assignable Custom Role",
        permissions: ["leads:read"],
      }
    )

    const assignable = await managerClient.get("/api/invitations/roles")
    assert.equal(assignable.status, 200)
    assert.ok(
      assignable.body.data.roles.some(({ id }) => id === customRole.id)
    )
    assert.equal((await managerClient.get("/api/roles")).status, 403)
  })
})
