import { Router } from "express"
import { listUsersHandler } from "@/controllers/user.controller.js"
import { authenticate } from "@/middleware/authenticate.js"
import { authorize } from "@/middleware/authorize.js"
import { validate } from "@/middleware/validate.js"
import { paginationSchema } from "@/validators/pagination.validator.js"

const router = Router()

router.get(
  "/",
  authenticate,
  authorize("users:read"),
  validate({ query: paginationSchema }),
  listUsersHandler
)

export default router
