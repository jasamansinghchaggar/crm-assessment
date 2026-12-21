import {
  changePassword,
  forgotPassword,
  login,
  register,
  resetPassword,
  updateProfile,
} from "@/services/auth.service.js"
import {
  revokeSessionByRefreshToken,
  rotateSession,
} from "@/services/session.service.js"
import { sendSuccess } from "@/utils/api-response.js"
import { AppError } from "@/utils/app-error.js"
import {
  clearAuthCookies,
  currentCsrfToken,
  setAuthCookies,
} from "@/utils/cookie.js"
import { REFRESH_COOKIE } from "@/constants/auth.js"
import { signAccessToken } from "@/utils/token.js"

export async function loginHandler(req, res) {
  const { email, password, rememberMe } = req.body

  const { user, session, accessToken, refreshToken } = await login({
    email,
    password,
    rememberMe,
    userAgent: req.get("user-agent"),
    ipAddress: req.ip,
  })

  setAuthCookies(res, {
    accessToken,
    refreshToken,
    csrfToken: currentCsrfToken(req),
    refreshMaxAge: Math.max(0, session.expiresAt.getTime() - Date.now()),
  })

  sendSuccess(res, { message: "Login successful", data: { user } })
}

export async function refreshHandler(req, res) {
  const refreshToken = req.cookies?.[REFRESH_COOKIE]

  if (!refreshToken) {
    throw new AppError("Invalid or expired refresh token", {
      status: 401,
      code: "INVALID_REFRESH_TOKEN",
    })
  }

  const rotated = await rotateSession(refreshToken)

  const { session, user } = rotated

  setAuthCookies(res, {
    accessToken: signAccessToken({
      userId: session.userId,
      sessionId: session.id,
    }),
    refreshToken: rotated.refreshToken,
    csrfToken: currentCsrfToken(req),
    refreshMaxAge: Math.max(0, session.expiresAt.getTime() - Date.now()),
  })

  sendSuccess(res, { message: "Session refreshed", data: { user } })
}

export async function logoutHandler(req, res) {
  const refreshToken = req.cookies?.[REFRESH_COOKIE]

  if (refreshToken) await revokeSessionByRefreshToken(refreshToken)

  clearAuthCookies(res)
  sendSuccess(res, { message: "Logout successful" })
}

export function meHandler(req, res) {
  sendSuccess(res, {
    message: "Current user retrieved",
    data: { user: req.auth.user },
  })
}

export async function registerHandler(req, res) {
  const user = await register(req.body)

  sendSuccess(res, {
    status: 201,
    message: "Registration successful",
    data: { user },
  })
}

export async function forgotPasswordHandler(req, res) {
  await forgotPassword(req.body)

  sendSuccess(res, {
    message:
      "If an account exists for that email, a password reset link has been sent",
  })
}

export async function resetPasswordHandler(req, res) {
  await resetPassword(req.body)
  clearAuthCookies(res)

  sendSuccess(res, { message: "Password reset successful" })
}

export async function updateProfileHandler(req, res) {
  const user = await updateProfile({
    userId: req.auth.user.id,
    name: req.body.name,
  })

  sendSuccess(res, { message: "Profile updated", data: { user } })
}

export async function changePasswordHandler(req, res) {
  await changePassword({
    userId: req.auth.user.id,
    sessionId: req.auth.session.id,
    ...req.body,
  })

  sendSuccess(res, { message: "Password changed successfully" })
}
