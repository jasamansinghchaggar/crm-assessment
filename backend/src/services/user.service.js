import { prisma } from "@/config/prisma.js"
import { getAssignableRole } from "@/services/role.service.js"
import { AppError } from "@/utils/app-error.js"

export const userWithAccessInclude = {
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

export function findUserWithAccess(where) {
  return prisma.user.findUnique({ where, include: userWithAccessInclude })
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

export async function updateUser(actor, id, input) {
  const existing = await prisma.user.findFirst({
    where: { id, deletedAt: null },
    select: { id: true },
  })

  if (!existing) {
    throw new AppError("User not found", {
      status: 404,
      code: "USER_NOT_FOUND",
    })
  }

  if (
    id === actor.id &&
    (input.roleId !== undefined ||
      (input.status !== undefined && input.status !== "ACTIVE"))
  ) {
    throw new AppError(
      "You cannot change your own role or deactivate yourself",
      {
        status: 409,
        code: "SELF_ACCOUNT_CHANGE_NOT_ALLOWED",
      }
    )
  }

  if (input.roleId !== undefined) {
    await getAssignableRole(actor.permissions, input.roleId)
  }

  if (input.departmentId !== undefined && input.departmentId !== null) {
    const department = await prisma.department.findUnique({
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

  return prisma.$transaction(async (tx) => {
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
}

export function isActiveUser(user) {
  return Boolean(user) && !user.deletedAt && user.status === "ACTIVE"
}

export function getUserPermissions(user) {
  return user.role.rolePermissions
    .map(({ permission }) => permission.name)
    .sort()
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
    },
    permissions: getUserPermissions(user),
  }
}
