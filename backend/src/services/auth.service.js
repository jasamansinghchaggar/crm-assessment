import { prisma } from "@/config/prisma.js"
import { createSession } from "@/services/session.service.js"
import {
  findUserWithAccess,
  isActiveUser,
  sanitizeUser,
} from "@/services/user.service.js"
import { AppError } from "@/utils/app-error.js"
import { normalizeEmail } from "@/utils/email.js"
import { verifyPassword } from "@/utils/password.js"
import { signAccessToken } from "@/utils/token.js"

export async function login({
  email,
  password,
  rememberMe,
  userAgent,
  ipAddress,
}) {
  const user = await findUserWithAccess({ email: normalizeEmail(email) })
  const passwordMatches = user
    ? await verifyPassword(password, user.passwordHash)
    : false

  if (!passwordMatches || !isActiveUser(user)) {
    throw new AppError("Invalid email or password", {
      status: 401,
      code: "INVALID_CREDENTIALS",
    })
  }

  const { session, refreshToken } = await createSession({
    userId: user.id,
    rememberMe,
    userAgent,
    ipAddress,
  })

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  })

  return {
    user: sanitizeUser(user),
    session,
    refreshToken,
    accessToken: signAccessToken({
      userId: user.id,
      sessionId: session.id,
    }),
  }
}
