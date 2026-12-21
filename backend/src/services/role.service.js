import { prisma } from "@/config/prisma.js"
import { AppError } from "@/utils/app-error.js"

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
