import { ACCESS_COOKIE } from "@/constants/auth.js"
import { authenticateAccessToken } from "@/services/auth-session.service.js"

export async function authenticate(req, _res, next) {
  const { user, session } = await authenticateAccessToken(
    req.cookies?.[ACCESS_COOKIE]
  )
  req.auth = { user, session }
  next()
}
