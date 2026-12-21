import { prisma } from "@/config/prisma.js"
import { DEFAULT_ROLES, PERMISSIONS } from "@/constants/permissions.js"
import { normalizeEmail } from "@/utils/email.js"
import { hashPassword } from "@/utils/password.js"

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
      const grants = role.permissions.map((name) => ({
        permissionId: permissionsByName.get(name).id,
      }))
      const record = await tx.role.upsert({
        where: { name: role.name },
        update: {},
        create: {
          name: role.name,
          description: role.description,
          rolePermissions: { createMany: { data: grants } },
        },
      })

      if (role.name === "ADMIN") {
        await tx.rolePermission.createMany({
          data: grants.map((grant) => ({ ...grant, roleId: record.id })),
          skipDuplicates: true,
        })
      }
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
    where: { name: "ADMIN" },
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
