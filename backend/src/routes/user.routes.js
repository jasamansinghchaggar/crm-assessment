import { Router } from "express"
import {
  listUsersHandler,
  updateUserHandler,
} from "@/controllers/user.controller.js"
import { authenticate } from "@/middleware/authenticate.js"
import { authorize } from "@/middleware/authorize.js"
import { csrfProtection } from "@/middleware/csrf.js"
import { validate } from "@/middleware/validate.js"
import { paginationSchema } from "@/validators/pagination.validator.js"
import { updateUserSchema, userIdSchema } from "@/validators/user.validator.js"

const router = Router()

router.get(
  "/",
  authenticate,
  authorize("users:read"),
  validate({ query: paginationSchema }),
  listUsersHandler
)

router.patch(
  "/:id",
  authenticate,
  csrfProtection,
  authorize("users:update"),
  validate({ params: userIdSchema, body: updateUserSchema }),
  updateUserHandler
)

export default router
