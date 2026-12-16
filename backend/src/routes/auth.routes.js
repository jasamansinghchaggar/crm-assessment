import { Router } from "express"
import {
  loginHandler,
  logoutHandler,
  meHandler,
  refreshHandler,
  registerHandler,
} from "@/controllers/auth.controller.js"
import { authenticate } from "@/middleware/authenticate.js"
import { csrfProtection } from "@/middleware/csrf.js"
import { authRateLimiter } from "@/middleware/rate-limit.js"
import { validate } from "@/middleware/validate.js"
import { loginSchema, registerSchema } from "@/validators/auth.validator.js"

const router = Router()

router.post(
  "/login",
  authRateLimiter,
  validate({ body: loginSchema }),
  loginHandler
)
router.post(
  "/register",
  authRateLimiter,
  validate({ body: registerSchema }),
  registerHandler
)
router.post("/refresh", authRateLimiter, csrfProtection, refreshHandler)
router.post("/logout", csrfProtection, logoutHandler)
router.get("/me", authenticate, meHandler)

export default router
