import { Router } from "express"
import {
  createRoleHandler,
  deleteRoleHandler,
  getRoleHandler,
  listRolePermissionsHandler,
  listRolesHandler,
  updateRoleHandler,
} from "@/controllers/role.controller.js"
import { authenticate } from "@/middleware/authenticate.js"
import { authorize } from "@/middleware/authorize.js"
import { csrfProtection } from "@/middleware/csrf.js"
import { validate } from "@/middleware/validate.js"
import {
  createRoleSchema,
  listRolesSchema,
  roleIdSchema,
  updateRoleSchema,
} from "@/validators/role.validator.js"

const router = Router()

router.get(
  "/",
  authenticate,
  authorize("roles:read"),
  validate({ query: listRolesSchema }),
  listRolesHandler
)

router.get(
  "/permissions",
  authenticate,
  authorize("roles:read"),
  listRolePermissionsHandler
)

router.get(
  "/:id",
  authenticate,
  authorize("roles:read"),
  validate({ params: roleIdSchema }),
  getRoleHandler
)

router.post(
  "/",
  authenticate,
  csrfProtection,
  authorize("roles:create"),
  validate({ body: createRoleSchema }),
  createRoleHandler
)

router.patch(
  "/:id",
  authenticate,
  csrfProtection,
  authorize("roles:update"),
  validate({ params: roleIdSchema, body: updateRoleSchema }),
  updateRoleHandler
)

router.delete(
  "/:id",
  authenticate,
  csrfProtection,
  authorize("roles:delete"),
  validate({ params: roleIdSchema }),
  deleteRoleHandler
)

export default router
