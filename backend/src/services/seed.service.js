import { prisma } from "@/config/prisma.js"
import {
  DEFAULT_ROLES,
  PERMISSIONS,
  SYSTEM_ROLES,
} from "@/constants/permissions.js"
import { normalizeEmail } from "@/utils/email.js"
import { hashPassword } from "@/utils/password.js"
import { normalizeRoleName } from "@/utils/role.js"

export async function seedRolesAndPermissions() {
  await prisma.$transaction(async (tx) => {
    const permissionsByName = new Map()

    for (const permission of PERMISSIONS) {
      const record = await tx.permission.upsert({
        where: { name: permission.name },
        update: { description: permission.description },
        create: permission,
      })
      permissionsByName.set(record.name, record)
    }

    for (const role of DEFAULT_ROLES) {
      const record = await tx.role.upsert({
        where: { systemKey: role.systemKey },
        update: {},
        create: {
          systemKey: role.systemKey,
          name: role.name,
          nameKey: normalizeRoleName(role.name),
          description: role.description,
          scope: role.scope,
        },
      })

      await tx.rolePermission.createMany({
        data: role.permissions.map((name) => ({
          roleId: record.id,
          permissionId: permissionsByName.get(name).id,
        })),
        skipDuplicates: true,
      })
    }
  })
}

export async function seedInitialAdmin({ email, password, name }) {
  const normalizedEmail = normalizeEmail(email)

  const existing = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  })

  if (existing) return false

  const role = await prisma.role.findUniqueOrThrow({
    where: { systemKey: SYSTEM_ROLES.ADMIN },
  })

  await prisma.user.create({
    data: {
      email: normalizedEmail,
      name,
      passwordHash: await hashPassword(password),
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
      roleId: role.id,
    },
  })

  return true
}
