import { prisma } from "@/config/prisma.js"
import { AppError } from "@/utils/app-error.js"

export function findRoleWithPermissions(roleId) {
  return prisma.role.findUnique({
    where: { id: roleId },
    include: { rolePermissions: { include: { permission: true } } },
  })
}

export function getRolePermissionNames(role) {
  return role.rolePermissions.map(({ permission }) => permission.name)
}

export async function getAssignableRole(actorPermissions, roleId) {
  const role = await findRoleWithPermissions(roleId)

  if (!role) {
    throw new AppError("Role not found", {
      status: 404,
      code: "ROLE_NOT_FOUND",
    })
  }

  const actorPermissionsSet = new Set(actorPermissions)

  const exceedsActor = getRolePermissionNames(role).some(
    (permission) => !actorPermissionsSet.has(permission)
  )

  if (exceedsActor) {
    throw new AppError(
      "You cannot assign a role with permissions beyond your own",
      { status: 403, code: "ROLE_NOT_ALLOWED" }
    )
  }

  return role
}
