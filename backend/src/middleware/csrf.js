import crypto from "node:crypto"
import { env } from "@/config/env.js"
import { CSRF_COOKIE, CSRF_HEADER } from "@/constants/auth.js"
import { AppError } from "@/utils/app-error.js"

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"])

export function verifyTrustedOrigin(req, _res, next) {
  if (SAFE_METHODS.has(req.method)) return next()

  const origin = req.get("origin")

  if (origin && origin !== env.FRONTEND_ORIGIN) {
    throw new AppError("Request origin is not allowed", {
      status: 403,
      code: "INVALID_ORIGIN",
    })
  }

  next()
}

export function csrfProtection(req, _res, next) {
  if (SAFE_METHODS.has(req.method)) return next()

  const cookieToken = req.cookies?.[CSRF_COOKIE]
  const headerToken = req.get(CSRF_HEADER)

  if (
    !cookieToken ||
    !headerToken ||
    cookieToken.length !== headerToken.length ||
    !crypto.timingSafeEqual(Buffer.from(cookieToken), Buffer.from(headerToken))
  ) {
    throw new AppError("Invalid CSRF token", {
      status: 403,
      code: "CSRF_TOKEN_INVALID",
    })
  }

  next()
}
