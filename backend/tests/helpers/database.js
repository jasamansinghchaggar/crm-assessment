import { randomUUID } from "node:crypto"
import { env } from "@/config/env.js"
import { prisma } from "@/config/prisma.js"
import { seedRolesAndPermissions } from "@/services/seed.service.js"
import { hashPassword } from "@/utils/password.js"

if (env.DATABASE_URL !== env.TEST_DATABASE_URL) {
  throw new Error("Refusing to run tests against a non-test database")
}

export { prisma }

export function uniqueEmail(prefix = "user") {
  return `${prefix}.${randomUUID()}@example.com`
}

export async function resetDatabase() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "User", "Department", "Role", "Permission", "RolePermission", "Session", "Invitation", "PasswordResetToken", "Lead", "LeadAssignmentHistory", "LeadStageHistory", "FollowUp", "Interaction", "Conversation" RESTART IDENTITY CASCADE'
  )
}

export function seedRoles() {
  return seedRolesAndPermissions()
}

export function getRole(name) {
  return prisma.role.findUniqueOrThrow({ where: { name } })
}

export async function createUser({
  email = uniqueEmail(),
  password = "Password123!",
  role = "SALES_REP",
  status = "ACTIVE",
  name = "Test User",
  ...overrides
} = {}) {
  const roleRecord = typeof role === "string" ? await getRole(role) : role

  return prisma.user.create({
    data: {
      email,
      name,
      status,
      emailVerifiedAt: status === "ACTIVE" ? new Date() : null,
      roleId: roleRecord.id,
      passwordHash: password ? await hashPassword(password) : null,
      ...overrides,
    },
  })
}

export function closeDatabase() {
  return prisma.$disconnect()
}
