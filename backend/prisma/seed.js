import { z } from "zod"
import { prisma } from "@/config/prisma.js"
import { DEFAULT_ROLES, PERMISSIONS } from "@/constants/permissions.js"
import { normalizeEmail } from "@/utils/email.js"
import { hashPassword } from "@/utils/password.js"
import { passwordSchema } from "@/validators/auth.validator.js"

const adminSchema = z.object({
  ADMIN_EMAIL: z.email("ADMIN_EMAIL must be a valid email address"),
  ADMIN_PASSWORD: passwordSchema,
  ADMIN_NAME: z.string().min(1).optional(),
})

async function seedRolesAndPermissions() {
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
        where: { name: role.name },
        update: {},
        create: { name: role.name, description: role.description },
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

async function seedAdmin() {
  const admin = adminSchema.parse(process.env)
  const email = normalizeEmail(admin.ADMIN_EMAIL)

  const existing = await prisma.user.findUnique({ where: { email } })

  if (existing) {
    console.log("Initial administrator already exists, leaving it unchanged.")
    return
  }

  const role = await prisma.role.findUniqueOrThrow({
    where: { name: "ADMIN" },
  })

  await prisma.user.create({
    data: {
      email,
      name: admin.ADMIN_NAME,
      passwordHash: await hashPassword(admin.ADMIN_PASSWORD),
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
      roleId: role.id,
    },
  })

  console.log(`Initial administrator created for ${email}.`)
}

try {
  await seedRolesAndPermissions()
  await seedAdmin()
  console.log("Seed completed.")
} catch (error) {
  console.error("Seed failed:", error.message)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
