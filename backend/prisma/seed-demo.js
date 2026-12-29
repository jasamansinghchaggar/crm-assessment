import { env } from "@/config/env.js"
import { prisma } from "@/config/prisma.js"
import { seedDemoFixtures } from "@/services/demo-seed.service.js"

if (
  env.APP_ENV !== "staging" ||
  new URL(env.DATABASE_URL).pathname !== "/crm_demo"
) {
  throw new Error("Demo fixtures must be seeded into staging crm_demo")
}

try {
  await seedDemoFixtures()
  console.log("Staging demo fixtures are ready.")
} finally {
  await prisma.$disconnect()
}
