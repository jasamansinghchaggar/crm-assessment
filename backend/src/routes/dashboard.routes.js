import { Router } from "express"
import {
  getDashboardFollowUpsHandler,
  getDashboardSummaryHandler,
} from "@/controllers/dashboard.controller.js"
import { authenticate } from "@/middleware/authenticate.js"
import { authorize } from "@/middleware/authorize.js"
import { validate } from "@/middleware/validate.js"
import {
  dashboardFollowUpsQuerySchema,
  dashboardSummaryQuerySchema,
} from "@/validators/dashboard.validator.js"

const router = Router()

router.get(
  "/summary",
  authenticate,
  authorize("dashboard:read"),
  validate({ query: dashboardSummaryQuerySchema }),
  getDashboardSummaryHandler
)

router.get(
  "/followups",
  authenticate,
  authorize("dashboard:read", "leads:read", "followups:read"),
  validate({ query: dashboardFollowUpsQuerySchema }),
  getDashboardFollowUpsHandler
)

export default router
