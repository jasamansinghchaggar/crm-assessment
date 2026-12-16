import { Router } from "express"
import { loginHandler } from "@/controllers/auth.controller.js"
import { authRateLimiter } from "@/middleware/rate-limit.js"
import { validate } from "@/middleware/validate.js"
import { loginSchema } from "@/validators/auth.validator.js"

const router = Router()

router.post(
  "/login",
  authRateLimiter,
  validate({ body: loginSchema }),
  loginHandler
)

export default router
