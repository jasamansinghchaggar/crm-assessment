import { ACCESS_COOKIE } from "@/constants/auth.js"
import { authenticateAccessToken } from "@/services/auth-session.service.js"
import { AppError } from "@/utils/app-error.js"

export async function authenticateSocket(socket, next) {
  try {
    const { user, session, accessExpiresAt } = await authenticateAccessToken(
      socket.request.cookies?.[ACCESS_COOKIE]
    )
    const expiresAt = Math.min(accessExpiresAt, session.expiresAt.getTime())
    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
      throw new AppError("Authentication required", { code: "UNAUTHENTICATED" })
    }
    if (!user.permissions.includes("chat:read")) {
      throw new AppError("Chat access required", { code: "FORBIDDEN" })
    }

    socket.data.sessionId = session.id
    socket.data.expiresAt = expiresAt
    next()
  } catch (error) {
    const known = error instanceof AppError
    const failure = new Error(known ? error.message : "Could not authenticate")
    failure.data = { code: known ? error.code : "INTERNAL_ERROR" }
    next(failure)
  }
}
