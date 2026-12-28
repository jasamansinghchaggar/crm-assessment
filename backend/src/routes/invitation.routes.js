import { Router } from "express"
import {
  createInvitationHandler,
  listInvitationRolesHandler,
  listInvitationsHandler,
  resendInvitationHandler,
  revokeInvitationHandler,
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
import { paginationSchema } from "@/validators/pagination.validator.js"

const router = Router()

router.get(
  "/roles",
  authenticate,
  authorize("users:invite"),
  listInvitationRolesHandler
)
router.get(
  "/",
  authenticate,
  authorize("users:invite"),
  validate({ query: paginationSchema }),
  listInvitationsHandler
)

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

router.post(
  "/:id/revoke",
  authenticate,
  csrfProtection,
  authorize("users:invite"),
  validate({ params: invitationIdSchema }),
  revokeInvitationHandler
)

export default router
