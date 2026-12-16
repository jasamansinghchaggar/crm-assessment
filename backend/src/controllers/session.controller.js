import {
  listSessions,
  revokeAllUserSessions,
  revokeSession,
} from "@/services/session.service.js"
import { sendSuccess } from "@/utils/api-response.js"
import { AppError } from "@/utils/app-error.js"
import { clearAuthCookies } from "@/utils/cookie.js"

export async function listSessionsHandler(req, res) {
  const sessions = await listSessions(req.auth.user.id)

  sendSuccess(res, {
    message: "Sessions retrieved",
    data: {
      sessions: sessions.map((session) => ({
        ...session,
        current: session.id === req.auth.session.id,
      })),
    },
  })
}

export async function revokeSessionHandler(req, res) {
  const revoked = await revokeSession(req.auth.user.id, req.params.id)

  if (!revoked) {
    throw new AppError("Session not found", {
      status: 404,
      code: "SESSION_NOT_FOUND",
    })
  }

  if (req.params.id === req.auth.session.id) clearAuthCookies(res)

  sendSuccess(res, { message: "Session revoked" })
}

export async function logoutAllHandler(req, res) {
  await revokeAllUserSessions(req.auth.user.id)

  clearAuthCookies(res)
  sendSuccess(res, { message: "Logged out of all devices" })
}
