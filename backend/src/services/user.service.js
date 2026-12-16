import { prisma } from "@/config/prisma.js"

export const userWithAccessInclude = {
  role: {
    include: {
      rolePermissions: { include: { permission: true } },
    },
  },
}

export function findUserWithAccess(where) {
  return prisma.user.findUnique({ where, include: userWithAccessInclude })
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
    role: {
      id: user.role.id,
      name: user.role.name,
    },
    permissions: getUserPermissions(user),
  }
}
