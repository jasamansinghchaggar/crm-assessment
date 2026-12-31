import { z } from "zod"
import { env } from "@/config/env.js"
import { prisma } from "@/config/prisma.js"
import {
  seedInitialAdmin,
  seedRolesAndPermissions,
} from "@/services/seed.service.js"
import { passwordSchema } from "@/validators/auth.validator.js"

const adminSchema = z.object({
  ADMIN_EMAIL: z.email("ADMIN_EMAIL must be a valid email address"),
  ADMIN_PASSWORD: passwordSchema,
  ADMIN_NAME: z.string().min(1).optional(),
})

try {
  const admin =
    env.ADMIN_EMAIL || env.ADMIN_PASSWORD || env.ADMIN_NAME
      ? adminSchema.parse(env)
      : null

  await seedRolesAndPermissions()

  if (admin) {
    const created = await seedInitialAdmin({
      email: admin.ADMIN_EMAIL,
      password: admin.ADMIN_PASSWORD,
      name: admin.ADMIN_NAME,
    })

    console.log(
      created
        ? `Initial administrator created for ${admin.ADMIN_EMAIL}.`
        : "Initial administrator already exists, leaving it unchanged."
    )
  }
  console.log("Seed completed.")
} catch (error) {
  console.error("Seed failed:", error.message)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
