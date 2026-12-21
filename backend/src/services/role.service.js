import { prisma } from "@/config/prisma.js"
import { DEFAULT_ROLES, PERMISSIONS } from "@/constants/permissions.js"
import { AppError } from "@/utils/app-error.js"

const roleInclude = { rolePermissions: { include: { permission: true } } }
const builtInNames = new Set(DEFAULT_ROLES.map(({ name }) => name))

export function findRoleWithPermissions(roleId, db = prisma) {
  return db.role.findUnique({
    where: { id: roleId },
    include: roleInclude,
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
    include: roleInclude,
    orderBy: { name: "asc" },
  })
  return roles
    .filter((role) => canAssignRole(role, permissions))
    .map(({ id, name }) => ({ id, name }))
}

export async function getAssignableRole(actorPermissions, roleId) {
  const role = await findRoleWithPermissions(roleId)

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

function roleNotAllowed() {
  return new AppError(
    "You cannot manage a role with permissions beyond your own",
    {
      status: 403,
      code: "ROLE_NOT_ALLOWED",
    }
  )
}

function roleConflict(message, code) {
  return new AppError(message, { status: 409, code })
}

function presentManagedRole(role, actor) {
  const permissions = new Set(actor.permissions)
  const builtIn = builtInNames.has(role.name)
  const inScope = canAssignRole(role, permissions)

  return {
    id: role.id,
    name: role.name,
    description: role.description,
    permissions: getRolePermissionNames(role).sort(),
    builtIn,
    canEdit:
      role.name !== "ADMIN" && inScope && permissions.has("roles:update"),
    canDelete: !builtIn && inScope && permissions.has("roles:delete"),
  }
}

export async function listManagedRoles(actor) {
  const roles = await prisma.role.findMany({
    include: roleInclude,
    orderBy: { name: "asc" },
  })
  return {
    roles: roles.map((role) => presentManagedRole(role, actor)),
    permissions: PERMISSIONS,
  }
}

async function mutateRole(actor, permission, operation) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        const user = await tx.user.findUnique({
          where: { id: actor.id },
          include: { role: { include: roleInclude } },
        })
        const permissions =
          user && !user.deletedAt && user.status === "ACTIVE"
            ? getRolePermissionNames(user.role)
            : []
        if (!permissions.includes(permission)) {
          throw new AppError(
            "You do not have permission to perform this action",
            {
              status: 403,
              code: "FORBIDDEN",
            }
          )
        }
        return operation(tx, { permissions })
      },
      { isolationLevel: "Serializable" }
    )
  } catch (error) {
    if (error.code === "P2002")
      throw roleConflict(
        "A role with that name already exists",
        "ROLE_ALREADY_EXISTS"
      )
    if (error.code === "P2003")
      throw roleConflict(
        "This role is still assigned to users or invitations",
        "ROLE_IN_USE"
      )
    if (error.code === "P2034")
      throw roleConflict(
        "Role data changed concurrently. Refresh and try again.",
        "ROLE_CONFLICT"
      )
    throw error
  }
}

async function getManagedRole(tx, actor, id) {
  const role = await findRoleWithPermissions(id, tx)
  if (!role)
    throw new AppError("Role not found", {
      status: 404,
      code: "ROLE_NOT_FOUND",
    })
  if (!canAssignRole(role, new Set(actor.permissions))) throw roleNotAllowed()
  return role
}

function permissionGrants(actor, names) {
  if (!names.every((name) => actor.permissions.includes(name)))
    throw roleNotAllowed()
  return names.map((name) => ({ permission: { connect: { name } } }))
}

export function createManagedRole(actor, { permissions, ...fields }) {
  return mutateRole(actor, "roles:create", async (tx, currentActor) => {
    if (builtInNames.has(fields.name))
      throw roleConflict(
        "That name is reserved for a built-in role",
        "ROLE_PROTECTED"
      )
    const role = await tx.role.create({
      data: {
        ...fields,
        rolePermissions: {
          create: permissionGrants(currentActor, permissions),
        },
      },
      include: roleInclude,
    })
    return presentManagedRole(role, currentActor)
  })
}

export function updateManagedRole(actor, id, { permissions, ...fields }) {
  return mutateRole(actor, "roles:update", async (tx, currentActor) => {
    const role = await getManagedRole(tx, currentActor, id)
    if (
      role.name === "ADMIN" ||
      (fields.name &&
        fields.name !== role.name &&
        (builtInNames.has(role.name) || builtInNames.has(fields.name)))
    ) {
      throw roleConflict(
        "The requested change affects a protected role",
        "ROLE_PROTECTED"
      )
    }
    if (permissions) {
      const grants = permissionGrants(currentActor, permissions)
      await tx.rolePermission.deleteMany({ where: { roleId: id } })
      fields.rolePermissions = { create: grants }
    }
    const updated = await tx.role.update({
      where: { id },
      data: fields,
      include: roleInclude,
    })
    return presentManagedRole(updated, currentActor)
  })
}

export function deleteManagedRole(actor, id) {
  return mutateRole(actor, "roles:delete", async (tx, currentActor) => {
    const role = await getManagedRole(tx, currentActor, id)
    if (builtInNames.has(role.name))
      throw roleConflict("Built-in roles cannot be deleted", "ROLE_PROTECTED")
    await tx.role.delete({ where: { id } })
    return { id }
  })
}
