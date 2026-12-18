import { prisma } from "@/config/prisma.js"

export const userWithAccessInclude = {
  department: { select: { id: true, name: true } },
  role: {
    include: {
      rolePermissions: { include: { permission: true } },
    },
  },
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
    select: {
      id: true,
      email: true,
      name: true,
      status: true,
      role: { select: { id: true, name: true } },
    },
  })

  return { users: rows.slice(0, limit), hasMore: rows.length > limit }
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
