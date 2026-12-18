import { Router } from "express"
import {
  createDepartmentHandler,
  deleteDepartmentHandler,
  listDepartmentsHandler,
  updateDepartmentHandler,
} from "@/controllers/department.controller.js"
import { authenticate } from "@/middleware/authenticate.js"
import { authorize } from "@/middleware/authorize.js"
import { csrfProtection } from "@/middleware/csrf.js"
import { validate } from "@/middleware/validate.js"
import {
  createDepartmentSchema,
  departmentIdSchema,
  listDepartmentsSchema,
  updateDepartmentSchema,
} from "@/validators/department.validator.js"

const router = Router()

router.get(
  "/",
  authenticate,
  authorize("departments:read"),
  validate({ query: listDepartmentsSchema }),
  listDepartmentsHandler
)

router.post(
  "/",
  authenticate,
  csrfProtection,
  authorize("departments:create"),
  validate({ body: createDepartmentSchema }),
  createDepartmentHandler
)

router.patch(
  "/:id",
  authenticate,
  csrfProtection,
  authorize("departments:update"),
  validate({ params: departmentIdSchema, body: updateDepartmentSchema }),
  updateDepartmentHandler
)

router.delete(
  "/:id",
  authenticate,
  csrfProtection,
  authorize("departments:delete"),
  validate({ params: departmentIdSchema }),
  deleteDepartmentHandler
)

export default router
