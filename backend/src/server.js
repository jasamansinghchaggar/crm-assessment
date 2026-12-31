import { env } from "@/config/env.js"
import app from "@/app.js"
import { prisma } from "@/config/prisma.js"
import { initRealtime } from "@/realtime/index.js"

const server = app.listen(env.PORT, "0.0.0.0", () => {
  console.log(`Environment: ${env.NODE_ENV}`)
  console.log(`Server listening on port ${env.PORT}`)
})
const io = initRealtime(server)

function shutdown() {
  io.close(async (error) => {
    try {
      if (error) throw error
      await prisma.$disconnect()
    } catch (error) {
      console.error("Could not shut down cleanly", error)
      process.exitCode = 1
    }
  })
}

process.once("SIGTERM", shutdown)
process.once("SIGINT", shutdown)
