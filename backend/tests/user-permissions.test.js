import assert from "node:assert/strict"
import { after, beforeEach, test } from "node:test"
import {
  closeDatabase,
  createUser,
  getRole,
  resetDatabase,
  seedRoles,
} from "./helpers/database.js"
import { api, loginAgent, resetRateLimits } from "./helpers/http.js"

beforeEach(async () => {
  resetRateLimits()
  await resetDatabase()
  await seedRoles()
})
after(closeDatabase)

const path = (user) => `/api/users/${user.id}/permissions`

function signIn(user) {
  return loginAgent({ email: user.email })
}

function save({ client, csrf }, user, overrides) {
  return client.put(path(user)).set("x-csrf-token", csrf).send({ overrides })
}

test("grants or denies actions for just one person and restores inheritance", async () => {
  const admin = await signIn(await createUser({ role: "ADMIN" }))
  const user = await createUser({ role: "VIEWER" })
  const other = await createUser({ role: "VIEWER" })
  const { client } = await signIn(user)
  const { client: peer } = await signIn(other)

  await client.get("/api/leads").expect(200)
  await client.get("/api/departments").expect(403)
  await admin.client.get(path(user)).expect(200)
  const result = await save(admin, user, [
    { permission: "leads:read", allowed: false },
    { permission: "departments:read", allowed: true },
  ]).expect(200)
  assert.ok(result.body.data.inheritedPermissions.includes("leads:read"))
  assert.ok(!result.body.data.effectivePermissions.includes("leads:read"))
  await client.get("/api/leads").expect(403)
  await client.get("/api/departments").expect(200)
  await peer.get("/api/leads").expect(200)
  await peer.get("/api/departments").expect(403)

  await save(admin, user, []).expect(200)
  await client.get("/api/leads").expect(200)
  await client.get("/api/departments").expect(403)
})

test("enforces access, CSRF, protected accounts, and valid unique actions", async () => {
  const administrator = await createUser({ role: "ADMIN" })
  const admin = await signIn(administrator)
  const secondAdmin = await createUser({ role: "ADMIN" })
  const user = await createUser()
  const pending = await createUser({ status: "PENDING" })
  const member = await signIn(user)

  await api().get(path(user)).expect(401)
  await member.client.get(path(user)).expect(403)
  await admin.client.put(path(user)).send({ overrides: [] }).expect(403)
  await save(admin, administrator, []).expect(403)
  await save(admin, secondAdmin, []).expect(403)
  await save(admin, pending, []).expect(403)
  await save(admin, user, [
    { permission: "invalid:action", allowed: true },
  ]).expect(422)
  const duplicate = { permission: "leads:read", allowed: false }
  await save(admin, user, [duplicate, duplicate]).expect(422)
})

test("prevents a delegated editor from granting actions they lack or modifying broader access", async () => {
  const administrator = await createUser({ role: "ADMIN" })
  const admin = await signIn(administrator)
  const manager = await createUser({ role: "SALES_MANAGER" })
  const target = await createUser()
  const { client, csrf } = await signIn(manager)
  await save(admin, manager, [
    { permission: "users:update", allowed: true },
  ]).expect(200)

  const delegated = { client, csrf }
  await save(delegated, target, [
    { permission: "departments:delete", allowed: true },
  ]).expect(403)
  await save(delegated, target, [
    { permission: "leads:create", allowed: false },
  ]).expect(200)
  await save(admin, target, [
    { permission: "departments:delete", allowed: true },
  ]).expect(200)
  await client.get(path(target)).expect(403)
  await save(delegated, target, []).expect(403)
  await client
    .patch(`/api/users/${administrator.id}`)
    .set("x-csrf-token", csrf)
    .send({ status: "INACTIVE" })
    .expect(403)
})

test("clears exceptions on reassignment and keeps the existing role assignment list", async () => {
  const admin = await signIn(await createUser({ role: "ADMIN" }))
  const user = await createUser()
  const viewer = await getRole("VIEWER")
  await save(admin, user, [
    { permission: "departments:read", allowed: true },
  ]).expect(200)
  await admin.client
    .patch(`/api/users/${user.id}`)
    .set("x-csrf-token", admin.csrf)
    .send({ roleId: viewer.id })
    .expect(200)
  const result = await admin.client.get(path(user)).expect(200)
  assert.deepEqual(result.body.data.overrides, [])
  assert.deepEqual(result.body.data.effectivePermissions, [
    "dashboard:read",
    "followups:read",
    "leads:read",
    "reports:read",
  ])
  const roles = await admin.client.get("/api/roles").expect(200)
  assert.ok(roles.body.data.roles.some(({ id }) => id === viewer.id))
})
