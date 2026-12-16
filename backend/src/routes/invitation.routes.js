import { Router } from "express"
import {
  createInvitationHandler,
  resendInvitationHandler,
  verifyInvitationHandler,
} from "@/controllers/invitation.controller.js"
import { authenticate } from "@/middleware/authenticate.js"
import { authorize } from "@/middleware/authorize.js"
import { csrfProtection } from "@/middleware/csrf.js"
import { validate } from "@/middleware/validate.js"
import {
  createInvitationSchema,
  invitationIdSchema,
  verifyInvitationSchema,
} from "@/validators/invitation.validator.js"

const router = Router()

router.post(
  "/",
  authenticate,
  csrfProtection,
  authorize("users:invite"),
  validate({ body: createInvitationSchema }),
  createInvitationHandler
)

router.post(
  "/verify",
  validate({ body: verifyInvitationSchema }),
  verifyInvitationHandler
)

router.post(
  "/:id/resend",
  authenticate,
  csrfProtection,
  authorize("users:invite"),
  validate({ params: invitationIdSchema }),
  resendInvitationHandler
)

export default router
