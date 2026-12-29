import { Router } from "express"
import {
  createInteractionHandler,
  listInteractionsHandler,
} from "@/controllers/interaction.controller.js"
import {
  assignLeadHandler,
  changeLeadStageHandler,
  createLeadHandler,
  getLeadHandler,
  listAssigneesHandler,
  listLeadsHandler,
  updateLeadHandler,
} from "@/controllers/lead.controller.js"
import { authenticate } from "@/middleware/authenticate.js"
import { authorize } from "@/middleware/authorize.js"
import { csrfProtection } from "@/middleware/csrf.js"
import { validate } from "@/middleware/validate.js"
import {
  createInteractionSchema,
  listInteractionsSchema,
} from "@/validators/interaction.validator.js"
import {
  assignLeadSchema,
  changeLeadStageSchema,
  createLeadSchema,
  leadIdSchema,
  listLeadsSchema,
  updateLeadSchema,
} from "@/validators/lead.validator.js"

const router = Router()

router.get(
  "/assignees",
  authenticate,
  authorize("leads:assign"),
  listAssigneesHandler
)

router.get(
  "/",
  authenticate,
  authorize("leads:read"),
  validate({ query: listLeadsSchema }),
  listLeadsHandler
)

router.post(
  "/",
  authenticate,
  csrfProtection,
  authorize("leads:create"),
  validate({ body: createLeadSchema }),
  createLeadHandler
)

router.get(
  "/:id",
  authenticate,
  authorize("leads:read"),
  validate({ params: leadIdSchema }),
  getLeadHandler
)

router.patch(
  "/:id",
  authenticate,
  csrfProtection,
  authorize("leads:update"),
  validate({ params: leadIdSchema, body: updateLeadSchema }),
  updateLeadHandler
)

router.patch(
  "/:id/assignment",
  authenticate,
  csrfProtection,
  authorize("leads:assign"),
  validate({ params: leadIdSchema, body: assignLeadSchema }),
  assignLeadHandler
)

router.patch(
  "/:id/stage",
  authenticate,
  csrfProtection,
  authorize("leads:update"),
  validate({ params: leadIdSchema, body: changeLeadStageSchema }),
  changeLeadStageHandler
)

router.get(
  "/:id/interactions",
  authenticate,
  authorize("leads:read"),
  validate({ params: leadIdSchema, query: listInteractionsSchema }),
  listInteractionsHandler
)

router.post(
  "/:id/interactions",
  authenticate,
  csrfProtection,
  authorize("leads:update"),
  validate({ params: leadIdSchema, body: createInteractionSchema }),
  createInteractionHandler
)

export default router
