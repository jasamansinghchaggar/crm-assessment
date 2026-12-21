import assert from "node:assert/strict"
import { after, beforeEach, test } from "node:test"

import { DEFAULT_ROLES, PERMISSIONS } from "@/constants/permissions.js"
import {
  closeDatabase,
  createUser,
  getRole,
  resetDatabase,
  seedRoles,
} from "./helpers/database.js"
import { api, loginAgent, resetRateLimits } from "./helpers/http.js"

const path = "/api/roles"

beforeEach(async () => {
  resetRateLimits()
  await resetDatabase()
  await seedRoles()
})

after(closeDatabase)

async function signIn(role) {
  const user = await createUser({ role })
  return loginAgent({ email: user.email, password: "Password123!" })
}

function create({ client, csrf }, data) {
  return client.post(path).set("x-csrf-token", csrf).send(data)
}

function edit({ client, csrf }, id, data) {
  return client.patch(`${path}/${id}`).set("x-csrf-token", csrf).send(data)
}

function remove({ client, csrf }, id) {
  return client.delete(`${path}/${id}`).set("x-csrf-token", csrf)
}

test("lists the catalog and original defaults without changing assignable role responses", async () => {
  const { client } = await signIn("ADMIN")
  const management = await client.get(`${path}/management`).expect(200)
  assert.deepEqual(management.body.data.permissions, PERMISSIONS)
  for (const { name, permissions } of DEFAULT_ROLES) {
    const role = management.body.data.roles.find((role) => role.name === name)
    assert.deepEqual(role.permissions, [...permissions].sort())
    assert.equal(role.builtIn, true)
  }
  const assignment = await client.get(path).expect(200)
  assert.equal(assignment.body.data.roles.length, DEFAULT_ROLES.length)
  assert.deepEqual(Object.keys(assignment.body.data.roles[0]).sort(), [
    "id",
    "name",
  ])
})

test("creates, edits and deletes custom roles, and validates input", async () => {
  const admin = await signIn("ADMIN")
  const input = { name: "ANALYST", permissions: ["leads:read"] }
  await create(admin, { ...input, permissions: ["unknown:read"] }).expect(422)
  await create(admin, {
    ...input,
    permissions: ["leads:read", "leads:read"],
  }).expect(422)
  await create(admin, { ...input, extra: true }).expect(422)
  const created = await create(admin, input).expect(201)
  const { id } = created.body.data.role
  await create(admin, input).expect(409)
  await edit(admin, id, {}).expect(422)
  const updated = await edit(admin, id, {
    name: "SALES_ANALYST",
    permissions: [],
  }).expect(200)
  assert.equal(updated.body.data.role.name, "SALES_ANALYST")
  assert.deepEqual(updated.body.data.role.permissions, [])
  await remove(admin, id).expect(200)
  await edit(admin, id, { description: "Unavailable" }).expect(404)
})

test("applies edits to an existing session and keeps them after reseeding", async () => {
  const admin = await signIn("ADMIN")
  const rep = await signIn("SALES_REP")
  const role = await getRole("SALES_REP")
  await rep.client.get("/api/leads").expect(200)
  await edit(admin, role.id, { permissions: ["dashboard:read"] }).expect(200)
  await seedRoles()
  await rep.client.get("/api/leads").expect(403)
  await edit(admin, role.id, {
    permissions: ["dashboard:read", "leads:read"],
  }).expect(200)
  await rep.client.get("/api/leads").expect(200)
})

test("checks authentication, CSRF, action grants, and the caller's permission subset", async () => {
  const viewer = await signIn("VIEWER")
  const admin = await signIn("ADMIN")
  const manager = await signIn("SALES_MANAGER")
  const managerRole = await getRole("SALES_MANAGER")
  const adminRole = await getRole("ADMIN")
  const input = { name: "LIMITED", permissions: ["leads:read"] }
  await api().get(`${path}/management`).expect(401)
  await viewer.client.get(`${path}/management`).expect(403)
  await admin.client.post(path).send(input).expect(403)
  await create(manager, input).expect(403)
  const { permissions } = DEFAULT_ROLES.find(
    ({ name }) => name === managerRole.name
  )
  await edit(admin, managerRole.id, {
    permissions: [...permissions, "roles:read", "roles:create", "roles:update"],
  }).expect(200)
  await manager.client.get(`${path}/management`).expect(200)
  await create(manager, { ...input, permissions: ["roles:delete"] }).expect(403)
  const created = await create(manager, input).expect(201)
  const { id } = created.body.data.role
  await edit(manager, id, { permissions: ["roles:delete"] }).expect(403)
  await edit(manager, adminRole.id, { permissions: [] }).expect(403)
  await remove(manager, id).expect(403)
  const updated = await edit(manager, id, {
    permissions: ["leads:update"],
  }).expect(200)
  assert.deepEqual(updated.body.data.role.permissions, ["leads:update"])
})

test("protects built-in roles and blocks deletion after role assignment", async () => {
  const admin = await signIn("ADMIN")
  const administrator = await getRole("ADMIN")
  const viewer = await getRole("VIEWER")
  await edit(admin, administrator.id, { permissions: [] }).expect(409)
  await remove(admin, administrator.id).expect(409)
  await edit(admin, viewer.id, { name: "RENAMED" }).expect(409)
  const created = await create(admin, {
    name: "CUSTOM",
    permissions: ["dashboard:read"],
  }).expect(201)
  const role = created.body.data.role
  await edit(admin, role.id, { name: "ADMIN" }).expect(409)
  const user = await createUser()
  await admin.client
    .patch(`/api/users/${user.id}`)
    .set("x-csrf-token", admin.csrf)
    .send({ roleId: role.id })
    .expect(200)
  await remove(admin, role.id).expect(409)
  const { client } = await loginAgent({
    email: user.email,
    password: "Password123!",
  })
  await client.get("/api/dashboard/summary").expect(200)
  await client.get("/api/leads").expect(403)
})
