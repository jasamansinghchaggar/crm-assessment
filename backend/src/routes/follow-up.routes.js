import { Router } from "express"
import {
  completeFollowUpHandler,
  createFollowUpHandler,
  listFollowUpsHandler,
  rescheduleFollowUpHandler,
} from "@/controllers/follow-up.controller.js"
import { authenticate } from "@/middleware/authenticate.js"
import { authorize } from "@/middleware/authorize.js"
import { csrfProtection } from "@/middleware/csrf.js"
import { validate } from "@/middleware/validate.js"
import {
  createFollowUpSchema,
  followUpIdSchema,
  listFollowUpsSchema,
  rescheduleFollowUpSchema,
} from "@/validators/follow-up.validator.js"

const router = Router()
router.use(authenticate, authorize("leads:read", "followups:read"))
router.get("/", validate({ query: listFollowUpsSchema }), listFollowUpsHandler)
router.post(
  "/",
  csrfProtection,
  authorize("followups:create"),
  validate({ body: createFollowUpSchema }),
  createFollowUpHandler
)
router.patch(
  "/:id",
  csrfProtection,
  authorize("followups:update"),
  validate({ params: followUpIdSchema, body: rescheduleFollowUpSchema }),
  rescheduleFollowUpHandler
)
router.post(
  "/:id/complete",
  csrfProtection,
  authorize("followups:update"),
  validate({ params: followUpIdSchema }),
  completeFollowUpHandler
)

export default router
