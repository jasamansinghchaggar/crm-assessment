import { env } from "@/config/env.js"
import { startDemo, switchDemoRole } from "@/services/demo.service.js"
import { sendSuccess } from "@/utils/api-response.js"
import { AppError } from "@/utils/app-error.js"
import { currentCsrfToken, setAuthCookies } from "@/utils/cookie.js"
import { signAccessToken } from "@/utils/token.js"

function clientContext(req) {
  return { userAgent: req.get("user-agent"), ipAddress: req.ip }
}

function sendDemoSession(req, res, { session, user, refreshToken }) {
  setAuthCookies(res, {
    accessToken: signAccessToken({ userId: user.id, sessionId: session.id }),
    refreshToken,
    csrfToken: currentCsrfToken(req),
    refreshMaxAge: Math.max(0, session.expiresAt.getTime() - Date.now()),
  })
  sendSuccess(res, { message: "Demo session ready", data: { user } })
}

export async function startDemoHandler(req, res) {
  if (req.get("origin") !== env.FRONTEND_ORIGIN) {
    throw new AppError("Request origin is not allowed", {
      status: 403,
      code: "INVALID_ORIGIN",
    })
  }
  sendDemoSession(req, res, await startDemo(clientContext(req)))
}

export async function switchDemoRoleHandler(req, res) {
  const result = await switchDemoRole(
    req.auth.session,
    req.body.role,
    clientContext(req)
  )
  sendDemoSession(req, res, result)
}
