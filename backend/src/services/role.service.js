import { prisma } from "@/config/prisma.js"
import { ROLE_SCOPES } from "@/constants/permissions.js"
import { AppError } from "@/utils/app-error.js"
import { normalizeRoleName } from "@/utils/role.js"

const actorAccessInclude = {
  permissionOverrides: { include: { permission: true } },
  role: {
    include: {
      rolePermissions: { include: { permission: true } },
    },
  },
}

function roleSelect(now = new Date()) {
  return {
    id: true,
    name: true,
    description: true,
    systemKey: true,
    scope: true,
    createdAt: true,
    updatedAt: true,
    rolePermissions: {
      select: { permission: { select: { name: true } } },
    },
    _count: {
      select: {
        users: true,
        invitations: {
          where: {
            acceptedAt: null,
            revokedAt: null,
            expiresAt: { gt: now },
          },
        },
      },
    },
  }
}

function notFound() {
  return new AppError("Role not found", {
    status: 404,
    code: "ROLE_NOT_FOUND",
  })
}

function duplicateRole() {
  return new AppError("A role with this name already exists", {
    status: 409,
    code: "ROLE_ALREADY_EXISTS",
  })
}

function roleInUse({ userCount, pendingInvitationCount, invitationCount }) {
  return new AppError("Role is assigned to users or invitations", {
    status: 409,
    code: "ROLE_IN_USE",
    details: { userCount, pendingInvitationCount, invitationCount },
  })
}

function forbidden(code, message) {
  return new AppError(message, { status: 403, code })
}

function getActorPermissions(actor) {
  const permissions = new Set(getRolePermissionNames(actor.role))
  for (const { permission, allowed } of actor.permissionOverrides) {
    if (allowed) permissions.add(permission.name)
    else permissions.delete(permission.name)
  }
  return permissions
}

async function loadActorForWrite(actorId, db) {
  const actor = await db.user.findUnique({
    where: { id: actorId },
    include: actorAccessInclude,
  })

  if (!actor || actor.deletedAt || actor.status !== "ACTIVE") {
    throw forbidden(
      "FORBIDDEN",
      "You do not have permission to perform this action"
    )
  }

  return actor
}

function assertActorPermission(actor, permission) {
  const permissions = getActorPermissions(actor)
  if (!permissions.has(permission)) {
    throw forbidden(
      "FORBIDDEN",
      "You do not have permission to perform this action"
    )
  }
  return permissions
}

function assertNotSystemRole(role) {
  if (role.systemKey) {
    throw forbidden(
      "SYSTEM_ROLE_PROTECTED",
      "Built-in roles cannot be changed or deleted"
    )
  }
}

function assertNotOwnRole(role, actor) {
  if (role.id === actor.roleId) {
    throw forbidden(
      "SELF_ROLE_NOT_ALLOWED",
      "You cannot edit or delete the role assigned to yourself"
    )
  }
}

function assertRoleWithinActor(role, actorPermissions) {
  const exceedsActor = getRolePermissionNames(role).some(
    (permission) => !actorPermissions.has(permission)
  )
  if (exceedsActor) {
    throw forbidden(
      "ROLE_ACCESS_NOT_ALLOWED",
      "You cannot manage a role with permissions beyond your own"
    )
  }
}

function assertCanGrantPermissions(permissionNames, actorPermissions) {
  const exceedsActor = permissionNames.some(
    (permission) => !actorPermissions.has(permission)
  )
  if (exceedsActor) {
    throw forbidden(
      "PERMISSION_GRANT_NOT_ALLOWED",
      "You cannot grant permissions beyond your own"
    )
  }
}

async function loadPermissionsByName(names, db) {
  const uniqueNames = [...new Set(names)]
  if (uniqueNames.length === 0) return []

  const rows = await db.permission.findMany({
    where: { name: { in: uniqueNames } },
    select: { id: true, name: true },
  })

  if (rows.length !== uniqueNames.length) {
    const known = new Set(rows.map(({ name }) => name))
    const unknown = uniqueNames.filter((name) => !known.has(name))
    throw new AppError("Validation failed", {
      status: 422,
      code: "VALIDATION_ERROR",
      details: unknown.map((name) => ({
        field: "permissions",
        message: `Unknown permission: ${name}`,
      })),
    })
  }

  return rows
}

async function assertNameAvailable(name, excludeId, db) {
  const existing = await db.role.findUnique({
    where: { nameKey: normalizeRoleName(name) },
    select: { id: true },
  })

  if (existing && existing.id !== excludeId) throw duplicateRole()
}

async function getRoleUsage(roleId, db = prisma) {
  const now = new Date()
  const [userCount, pendingInvitationCount, invitationCount] =
    await Promise.all([
      db.user.count({ where: { roleId } }),
      db.invitation.count({
        where: {
          roleId,
          acceptedAt: null,
          revokedAt: null,
          expiresAt: { gt: now },
        },
      }),
      db.invitation.count({ where: { roleId } }),
    ])

  return { userCount, pendingInvitationCount, invitationCount }
}

function presentRole(role) {
  return {
    id: role.id,
    name: role.name,
    description: role.description,
    isSystem: Boolean(role.systemKey),
    systemKey: role.systemKey ?? null,
    scope: role.scope,
    permissions: getRolePermissionNames(role).sort(),
    userCount: role._count?.users ?? 0,
    pendingInvitationCount: role._count?.invitations ?? 0,
    createdAt: role.createdAt,
    updatedAt: role.updatedAt,
  }
}

function rethrowRoleWriteError(error) {
  if (error instanceof AppError) throw error
  if (error?.code === "P2002") throw duplicateRole()
  if (error?.code === "P2034") {
    throw new AppError(
      "Role was changed concurrently. Refresh and try again.",
      { status: 409, code: "ROLE_CONFLICT" }
    )
  }
  throw error
}

export function findRoleWithPermissions(roleId, db = prisma) {
  return db.role.findUnique({
    where: { id: roleId },
    include: { rolePermissions: { include: { permission: true } } },
  })
}

export function getRolePermissionNames(role) {
  return role.rolePermissions.map(({ permission }) => permission.name)
}

function canAssignRole(role, actorPermissions) {
  return getRolePermissionNames(role).every((permission) =>
    actorPermissions.has(permission)
  )
}

export async function listAssignableRoles(actorPermissions) {
  const permissions = new Set(actorPermissions)
  const roles = await prisma.role.findMany({
    include: { rolePermissions: { include: { permission: true } } },
    orderBy: { name: "asc" },
  })
  return roles
    .filter((role) => canAssignRole(role, permissions))
    .map(({ id, name }) => ({ id, name }))
}

export async function getAssignableRole(actorPermissions, roleId, db = prisma) {
  const role = await findRoleWithPermissions(roleId, db)

  if (!role) {
    throw new AppError("Role not found", {
      status: 404,
      code: "ROLE_NOT_FOUND",
    })
  }

  if (!canAssignRole(role, new Set(actorPermissions))) {
    throw new AppError(
      "You cannot assign a role with permissions beyond your own",
      { status: 403, code: "ROLE_NOT_ALLOWED" }
    )
  }

  return role
}

export async function listRoles({ page, limit }) {
  const now = new Date()
  const rows = await prisma.role.findMany({
    orderBy: [{ name: "asc" }, { id: "asc" }],
    skip: (page - 1) * limit,
    take: limit + 1,
    select: roleSelect(now),
  })

  return {
    roles: rows.slice(0, limit).map(presentRole),
    hasMore: rows.length > limit,
  }
}

export async function getRole(id) {
  const role = await prisma.role.findUnique({
    where: { id },
    select: roleSelect(),
  })
  if (!role) throw notFound()
  return presentRole(role)
}

export async function createRole(actor, input) {
  try {
    return await prisma.$transaction(async (tx) => {
      const currentActor = await loadActorForWrite(actor.id, tx)
      const actorPermissions = assertActorPermission(currentActor, "roles:create")
      const permissionNames = input.permissions ?? []
      assertCanGrantPermissions(permissionNames, actorPermissions)
      await assertNameAvailable(input.name, null, tx)
      const permissions = await loadPermissionsByName(permissionNames, tx)

      const role = await tx.role.create({
        data: {
          name: input.name,
          nameKey: normalizeRoleName(input.name),
          description: input.description ?? null,
          scope: ROLE_SCOPES.OWN,
          rolePermissions: {
            create: permissions.map(({ id }) => ({ permissionId: id })),
          },
        },
        select: roleSelect(),
      })

      return presentRole(role)
    })
  } catch (error) {
    rethrowRoleWriteError(error)
  }
}

export async function updateRole(actor, id, input) {
  try {
    return await prisma.$transaction(async (tx) => {
      const currentActor = await loadActorForWrite(actor.id, tx)
      const actorPermissions = assertActorPermission(currentActor, "roles:update")
      const existing = await findRoleWithPermissions(id, tx)
      if (!existing) throw notFound()

      assertNotSystemRole(existing)
      assertNotOwnRole(existing, currentActor)
      assertRoleWithinActor(existing, actorPermissions)

      let permissions
      if (input.permissions !== undefined) {
        assertCanGrantPermissions(input.permissions, actorPermissions)
        permissions = await loadPermissionsByName(input.permissions, tx)
      }

      if (input.name !== undefined) {
        await assertNameAvailable(input.name, id, tx)
      }

      const data = {}
      if (input.name !== undefined) {
        data.name = input.name
        data.nameKey = normalizeRoleName(input.name)
      }
      if (input.description !== undefined) {
        data.description = input.description
      }
      if (permissions !== undefined) {
        data.rolePermissions = {
          deleteMany: {},
          create: permissions.map(({ id: permissionId }) => ({
            permissionId,
          })),
        }
      }

      const role = await tx.role.update({
        where: { id },
        data,
        select: roleSelect(),
      })
      return presentRole(role)
    })
  } catch (error) {
    rethrowRoleWriteError(error)
  }
}

export async function deleteRole(actor, id) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        const currentActor = await loadActorForWrite(actor.id, tx)
        const actorPermissions = assertActorPermission(
          currentActor,
          "roles:delete"
        )
        const existing = await findRoleWithPermissions(id, tx)
        if (!existing) throw notFound()

        assertNotSystemRole(existing)
        assertNotOwnRole(existing, currentActor)
        assertRoleWithinActor(existing, actorPermissions)

        const usage = await getRoleUsage(id, tx)
        if (usage.userCount > 0 || usage.invitationCount > 0) {
          throw roleInUse(usage)
        }

        await tx.role.delete({ where: { id } })
        return { id }
      },
      { isolationLevel: "Serializable" }
    )
  } catch (error) {
    if (error instanceof AppError) throw error
    if (error?.code === "P2003" || error?.code === "P2034") {
      const usage = await getRoleUsage(id)
      if (usage.userCount > 0 || usage.invitationCount > 0) {
        throw roleInUse(usage)
      }
      if (error.code === "P2034") {
        const exists = await prisma.role.findUnique({
          where: { id },
          select: { id: true },
        })
        if (!exists) throw notFound()
        throw new AppError(
          "Role was changed concurrently. Refresh and try again.",
          { status: 409, code: "ROLE_CONFLICT" }
        )
      }
    }
    if (error?.code === "P2025") throw notFound()
    throw error
  }
}
