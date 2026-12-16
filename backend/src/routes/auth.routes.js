import { Router } from "express"
import {
  changePasswordHandler,
  forgotPasswordHandler,
  loginHandler,
  logoutHandler,
  meHandler,
  refreshHandler,
  registerHandler,
  resetPasswordHandler,
} from "@/controllers/auth.controller.js"
import { authenticate } from "@/middleware/authenticate.js"
import { csrfProtection } from "@/middleware/csrf.js"
import { authRateLimiter } from "@/middleware/rate-limit.js"
import { validate } from "@/middleware/validate.js"
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "@/validators/auth.validator.js"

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
router.post(
  "/forgot-password",
  authRateLimiter,
  validate({ body: forgotPasswordSchema }),
  forgotPasswordHandler
)
router.post(
  "/reset-password",
  authRateLimiter,
  validate({ body: resetPasswordSchema }),
  resetPasswordHandler
)
router.patch(
  "/change-password",
  authenticate,
  csrfProtection,
  validate({ body: changePasswordSchema }),
  changePasswordHandler
)

export default router
