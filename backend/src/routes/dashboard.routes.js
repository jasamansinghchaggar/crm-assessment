import { Router } from "express"
import { getDashboardSummaryHandler } from "@/controllers/dashboard.controller.js"
import { authenticate } from "@/middleware/authenticate.js"
import { authorize } from "@/middleware/authorize.js"
import { validate } from "@/middleware/validate.js"
import { dashboardSummaryQuerySchema } from "@/validators/dashboard.validator.js"

const router = Router()

router.get(
  "/summary",
  authenticate,
  authorize("dashboard:read"),
  validate({ query: dashboardSummaryQuerySchema }),
  getDashboardSummaryHandler
)

export default router
