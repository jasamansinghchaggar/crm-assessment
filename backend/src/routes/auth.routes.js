import { Router } from "express"
import { z } from "zod"
import { env } from "@/config/env.js"
import { SYSTEM_ROLES } from "@/constants/permissions.js"
import {
  startDemoHandler,
  switchDemoRoleHandler,
} from "@/controllers/demo.controller.js"
import {
  changePasswordHandler,
  forgotPasswordHandler,
  loginHandler,
  logoutHandler,
  meHandler,
  refreshHandler,
  registerHandler,
  resetPasswordHandler,
  updateProfileHandler,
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
  updateProfileSchema,
} from "@/validators/auth.validator.js"
import { sessionIdSchema } from "@/validators/session.validator.js"
import {
  listSessionsHandler,
  logoutAllHandler,
  revokeSessionHandler,
} from "@/controllers/session.controller.js"

const router = Router()

if (env.APP_ENV === "staging") {
  router.post("/demo", authRateLimiter, startDemoHandler)
  router.post(
    "/demo/role",
    authenticate,
    csrfProtection,
    validate({ body: z.strictObject({ role: z.enum(SYSTEM_ROLES) }) }),
    switchDemoRoleHandler
  )
}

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
router.patch(
  "/profile",
  authenticate,
  csrfProtection,
  validate({ body: updateProfileSchema }),
  updateProfileHandler
)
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
router.get("/sessions", authenticate, listSessionsHandler)
router.delete(
  "/sessions/:id",
  authenticate,
  csrfProtection,
  validate({ params: sessionIdSchema }),
  revokeSessionHandler
)
router.post("/logout-all", authenticate, csrfProtection, logoutAllHandler)

export default router
