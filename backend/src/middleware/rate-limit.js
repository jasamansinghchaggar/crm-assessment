import { rateLimit } from "express-rate-limit"
import {
  AUTH_RATE_LIMIT_MAX,
  GLOBAL_RATE_LIMIT_MAX,
  RATE_LIMIT_WINDOW_MS,
} from "@/constants/auth.js"
import { sendError } from "@/utils/api-response.js"

function rateLimitHandler(_req, res) {
  sendError(res, {
    status: 429,
    message: "Too many requests, please try again later",
    code: "RATE_LIMITED",
  })
}

const options = {
  windowMs: RATE_LIMIT_WINDOW_MS,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: rateLimitHandler,
}

export const globalRateLimiter = rateLimit({
  ...options,
  limit: GLOBAL_RATE_LIMIT_MAX,
})

export const authRateLimiter = rateLimit({
  ...options,
  limit: AUTH_RATE_LIMIT_MAX,
})

export const chatSendRateLimiter = rateLimit({
  ...options,
  windowMs: 60_000,
  limit: 30,
  keyGenerator: (req) => req.auth.user.id,
})
