import crypto from "node:crypto"
import jwt from "jsonwebtoken"
import { env } from "@/config/env.js"
import {
  ACCESS_TOKEN_TTL_MS,
  JWT_ALGORITHM,
  JWT_AUDIENCE,
  JWT_ISSUER,
} from "@/constants/auth.js"
import { AppError } from "@/utils/app-error.js"

export function generateOpaqueToken() {
  return crypto.randomBytes(48).toString("base64url")
}

export function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex")
}

export function signAccessToken({ userId, sessionId }) {
  return jwt.sign({ sid: sessionId }, env.JWT_SECRET, {
    algorithm: JWT_ALGORITHM,
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    subject: userId,
    expiresIn: ACCESS_TOKEN_TTL_MS / 1000,
  })
}

export function verifyAccessToken(token) {
  try {
    return jwt.verify(token, env.JWT_SECRET, {
      algorithms: [JWT_ALGORITHM],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    })
  } catch {
    throw new AppError("Authentication required", {
      status: 401,
      code: "UNAUTHENTICATED",
    })
  }
}
