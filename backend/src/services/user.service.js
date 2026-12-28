import { prisma } from "@/config/prisma.js"
import { SYSTEM_ROLES } from "@/constants/permissions.js"
import {
  getAssignableRole,
  getRolePermissionNames,
} from "@/services/role.service.js"
import { AppError } from "@/utils/app-error.js"

export const userWithAccessInclude = {
  permissionOverrides: { include: { permission: true } },
  department: { select: { id: true, name: true } },
  role: {
    include: {
      rolePermissions: { include: { permission: true } },
    },
  },
}

const userSummarySelect = {
  id: true,
  email: true,
  name: true,
  status: true,
  role: { select: { id: true, name: true } },
  department: { select: { id: true, name: true } },
}

export function findUserWithAccess(where, db = prisma) {
  return db.user.findUnique({ where, include: userWithAccessInclude })
}

export async function listUsers({ page, limit }) {
  const rows = await prisma.user.findMany({
    where: { deletedAt: null },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * limit,
    take: limit + 1,
    select: userSummarySelect,
  })

  return { users: rows.slice(0, limit), hasMore: rows.length > limit }
}

export async function findManagedUser(id, db) {
  const user = await findUserWithAccess({ id }, db)
  if (!user || user.deletedAt) {
    throw new AppError("User not found", {
      status: 404,
      code: "USER_NOT_FOUND",
    })
  }
  return user
}

export function assertUserManagementScope(actor, target) {
  const actorPermissions = getUserPermissions(actor)
  const targetPermissions = [
    ...getRolePermissionNames(target.role),
    ...getUserPermissions(target),
  ]
  if (
    (target.role.systemKey === SYSTEM_ROLES.ADMIN &&
      actor.role.systemKey !== SYSTEM_ROLES.ADMIN) ||
    !targetPermissions.every((name) => actorPermissions.includes(name))
  ) {
    throw new AppError("You cannot manage a user with access beyond your own", {
      status: 403,
      code: "USER_ACCESS_NOT_ALLOWED",
    })
  }
}

export async function withUserAccessTransaction(operation) {
  try {
    return await prisma.$transaction(operation, {
      isolationLevel: "Serializable",
    })
  } catch (error) {
    if (error.code === "P2034") {
      throw new AppError(
        "User access changed concurrently. Refresh and try again.",
        {
          status: 409,
          code: "USER_ACCESS_CONFLICT",
        }
      )
    }
    throw error
  }
}

export function assertActivePermissions(actor, ...required) {
  if (
    !isActiveUser(actor) ||
    !required.every((name) => getUserPermissions(actor).includes(name))
  ) {
    throw new AppError("You do not have permission to perform this action", {
      status: 403,
      code: "FORBIDDEN",
    })
  }
}

export async function updateUser(actor, id, input) {
  try {
    return await withUserAccessTransaction(async (tx) => {
      const currentActor = await findUserWithAccess({ id: actor.id }, tx)
      assertActivePermissions(currentActor, "users:update")
      const existing = await findManagedUser(id, tx)

      if (id === actor.id) {
        if (
          input.roleId !== undefined ||
          (input.status !== undefined && input.status !== "ACTIVE")
        ) {
          throw new AppError(
            "You cannot change your own role or deactivate yourself",
            {
              status: 409,
              code: "SELF_ACCOUNT_CHANGE_NOT_ALLOWED",
            }
          )
        }
      } else {
        assertUserManagementScope(currentActor, existing)
      }

      const changingRole =
        input.roleId !== undefined && input.roleId !== existing.roleId
      if (input.roleId !== undefined) {
        await getAssignableRole(
          getUserPermissions(currentActor),
          input.roleId,
          tx
        )
      }
      if (input.departmentId !== undefined && input.departmentId !== null) {
        const department = await tx.department.findUnique({
          where: { id: input.departmentId },
          select: { id: true },
        })
        if (!department) {
          throw new AppError("Department not found", {
            status: 404,
            code: "DEPARTMENT_NOT_FOUND",
          })
        }
      }
      if (changingRole) {
        await tx.userPermissionOverride.deleteMany({ where: { userId: id } })
      }

      const user = await tx.user.update({
        where: { id },
        data: input,
        select: userSummarySelect,
      })

      if (input.status && input.status !== "ACTIVE") {
        await tx.session.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        })
      }

      return user
    })
  } catch (error) {
    if (error?.code === "P2003") {
      throw new AppError("Role not found", {
        status: 404,
        code: "ROLE_NOT_FOUND",
      })
    }
    throw error
  }
}

export function isActiveUser(user) {
  return Boolean(user) && !user.deletedAt && user.status === "ACTIVE"
}

export function getUserPermissions(user) {
  const permissions = new Set(getRolePermissionNames(user.role))
  for (const { permission, allowed } of user.permissionOverrides) {
    if (allowed) permissions.add(permission.name)
    else permissions.delete(permission.name)
  }
  return [...permissions].sort()
}

export function sanitizeUser(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    status: user.status,
    emailVerifiedAt: user.emailVerifiedAt,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    departmentId: user.departmentId ?? user.department?.id ?? null,
    department: user.department ?? null,
    role: {
      id: user.role.id,
      name: user.role.name,
      systemKey: user.role.systemKey ?? null,
      scope: user.role.scope,
    },
    permissions: getUserPermissions(user),
  }
}
