import { login } from "@/services/auth.service.js"
import { sendSuccess } from "@/utils/api-response.js"
import { currentCsrfToken, setAuthCookies } from "@/utils/cookie.js"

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
