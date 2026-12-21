import { Router } from "express"
import { getDashboardSummaryHandler } from "@/controllers/dashboard.controller.js"
import { authenticate } from "@/middleware/authenticate.js"
import { authorize } from "@/middleware/authorize.js"

const router = Router()

router.get("/summary", authenticate, authorize("dashboard:read"), getDashboardSummaryHandler)

export default router
