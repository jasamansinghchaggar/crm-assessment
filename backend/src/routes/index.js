import { Router } from "express"
import authRoutes from "@/routes/auth.routes.js"
import chatRoutes from "@/routes/chat.routes.js"
import dashboardRoutes from "@/routes/dashboard.routes.js"
import departmentRoutes from "@/routes/department.routes.js"
import followUpRoutes from "@/routes/follow-up.routes.js"
import invitationRoutes from "@/routes/invitation.routes.js"
import leadRoutes from "@/routes/lead.routes.js"
import roleRoutes from "@/routes/role.routes.js"
import userRoutes from "@/routes/user.routes.js"

const router = Router()

router.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "CRM API is running",
  })
})

router.use("/auth", authRoutes)
router.use("/chat", chatRoutes)
router.use("/dashboard", dashboardRoutes)
router.use("/departments", departmentRoutes)
router.use("/followups", followUpRoutes)
router.use("/invitations", invitationRoutes)
router.use("/leads", leadRoutes)
router.use("/roles", roleRoutes)
router.use("/users", userRoutes)

export default router
