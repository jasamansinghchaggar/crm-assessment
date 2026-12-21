import { Router } from "express"
import {
  getUserPermissionsHandler,
  listUsersHandler,
  replaceUserPermissionsHandler,
  updateUserHandler,
} from "@/controllers/user.controller.js"
import { authenticate } from "@/middleware/authenticate.js"
import { authorize } from "@/middleware/authorize.js"
import { csrfProtection } from "@/middleware/csrf.js"
import { validate } from "@/middleware/validate.js"
import { paginationSchema } from "@/validators/pagination.validator.js"
import { replaceUserPermissionsSchema } from "@/validators/user-permission.validator.js"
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

router.get(
  "/:id/permissions",
  authenticate,
  authorize("users:read", "users:update"),
  validate({ params: userIdSchema }),
  getUserPermissionsHandler
)

router.put(
  "/:id/permissions",
  authenticate,
  csrfProtection,
  authorize("users:read", "users:update"),
  validate({ params: userIdSchema, body: replaceUserPermissionsSchema }),
  replaceUserPermissionsHandler
)

export default router
