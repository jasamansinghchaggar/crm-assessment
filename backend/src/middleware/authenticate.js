import { ACCESS_COOKIE } from "@/constants/auth.js"
import { prisma } from "@/config/prisma.js"
import { env } from "@/config/env.js"
import { sessionUser } from "@/services/session.service.js"
import { findUserWithAccess, isActiveUser } from "@/services/user.service.js"
import { AppError } from "@/utils/app-error.js"
import { verifyAccessToken } from "@/utils/token.js"

function unauthenticated() {
  return new AppError("Authentication required", {
    status: 401,
    code: "UNAUTHENTICATED",
  })
}

export async function authenticate(req, _res, next) {
  const token = req.cookies?.[ACCESS_COOKIE]

  if (!token) throw unauthenticated()

  const payload = verifyAccessToken(token)

  if (typeof payload.sid !== "string") throw unauthenticated()

  const session = await prisma.session.findUnique({
    where: { id: payload.sid },
  })

  if (
    !session ||
    (session.isDemo && env.APP_ENV !== "staging") ||
    session.userId !== payload.sub ||
    session.revokedAt ||
    session.expiresAt <= new Date()
  ) {
    throw unauthenticated()
  }

  const user = await findUserWithAccess({ id: payload.sub })

  if (!isActiveUser(user)) throw unauthenticated()

  req.auth = { user: sessionUser(user, session), session }

  next()
}
