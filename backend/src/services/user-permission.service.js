import { PERMISSIONS, SYSTEM_ROLES } from "@/constants/permissions.js"
import { getRolePermissionNames } from "@/services/role.service.js"
import {
  assertActivePermissions,
  assertUserManagementScope,
  findManagedUser,
  findUserWithAccess,
  getUserPermissions,
  userWithAccessInclude,
  withUserAccessTransaction,
} from "@/services/user.service.js"
import { AppError } from "@/utils/app-error.js"

function assertOverrideTarget(actor, user) {
  if (
    actor.id === user.id ||
    user.role.systemKey === SYSTEM_ROLES.ADMIN ||
    user.status === "PENDING"
  ) {
    throw new AppError("Permissions cannot be customized for this account", {
      status: 403,
      code: "USER_PERMISSIONS_PROTECTED",
    })
  }
  assertUserManagementScope(actor, user)
}

function presentPermissions(user) {
  return {
    catalog: PERMISSIONS,
    inheritedPermissions: getRolePermissionNames(user.role).sort(),
    effectivePermissions: getUserPermissions(user),
    overrides: user.permissionOverrides
      .map(({ permission, allowed }) => ({
        permission: permission.name,
        allowed,
      }))
      .sort((a, b) => a.permission.localeCompare(b.permission)),
  }
}

async function loadTarget(actorId, userId, db) {
  const actor = await findUserWithAccess({ id: actorId }, db)
  assertActivePermissions(actor, "users:read", "users:update")
  const user = await findManagedUser(userId, db)
  assertOverrideTarget(actor, user)
  return { actor, user }
}

export async function getIndividualPermissions(actorId, userId) {
  const { user } = await loadTarget(actorId, userId)
  return presentPermissions(user)
}

export function replaceIndividualPermissions(actorId, userId, overrides) {
  return withUserAccessTransaction(async (tx) => {
    const { actor } = await loadTarget(actorId, userId, tx)
    const permissions = getUserPermissions(actor)
    if (
      overrides.some(
        ({ permission, allowed }) =>
          allowed && !permissions.includes(permission)
      )
    ) {
      throw new AppError("You cannot grant permissions beyond your own", {
        status: 403,
        code: "PERMISSION_GRANT_NOT_ALLOWED",
      })
    }

    await tx.userPermissionOverride.deleteMany({ where: { userId } })
    const updated = await tx.user.update({
      where: { id: userId },
      data: {
        permissionOverrides: {
          create: overrides.map(({ permission, allowed }) => ({
            allowed,
            permission: { connect: { name: permission } },
          })),
        },
      },
      include: userWithAccessInclude,
    })
    return presentPermissions(updated)
  })
}
