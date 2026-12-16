import { prisma } from "@/config/prisma.js"
import { REMEMBER_ME_SESSION_TTL_MS, SESSION_TTL_MS } from "@/constants/auth.js"
import { generateOpaqueToken, hashToken } from "@/utils/token.js"

export async function createSession({
  userId,
  rememberMe = false,
  userAgent,
  ipAddress,
}) {
  const refreshToken = generateOpaqueToken()
  const ttl = rememberMe ? REMEMBER_ME_SESSION_TTL_MS : SESSION_TTL_MS

  const session = await prisma.session.create({
    data: {
      userId,
      refreshTokenHash: hashToken(refreshToken),
      userAgent,
      ipAddress,
      expiresAt: new Date(Date.now() + ttl),
    },
  })

  return { session, refreshToken }
}
