import { prisma } from "@/config/prisma.js"
import { env } from "@/config/env.js"
import { REMEMBER_ME_SESSION_TTL_MS, SESSION_TTL_MS } from "@/constants/auth.js"
import { disconnectSessionSockets } from "@/realtime/rooms.js"
import {
  isActiveUser,
  sanitizeUser,
  userWithAccessInclude,
} from "@/services/user.service.js"
import { AppError } from "@/utils/app-error.js"
import { generateOpaqueToken, hashToken } from "@/utils/token.js"

function invalidRefreshToken() {
  return new AppError("Invalid or expired refresh token", {
    status: 401,
    code: "INVALID_REFRESH_TOKEN",
  })
}

export async function createSession(
  {
    userId,
    rememberMe = false,
    userAgent,
    ipAddress,
    isDemo = false,
    expiresAt,
  },
  db = prisma
) {
  const refreshToken = generateOpaqueToken()
  const ttl = rememberMe ? REMEMBER_ME_SESSION_TTL_MS : SESSION_TTL_MS

  const session = await db.session.create({
    data: {
      userId,
      refreshTokenHash: hashToken(refreshToken),
      userAgent,
      ipAddress,
      isDemo,
      expiresAt: expiresAt ?? new Date(Date.now() + ttl),
    },
  })

  return { session, refreshToken }
}

export function sessionUser(user, session) {
  return { ...sanitizeUser(user), ...(session.isDemo && { isDemo: true }) }
}

export async function rotateSession(refreshToken) {
  const currentHash = hashToken(refreshToken)

  const session = await prisma.session.findUnique({
    where: { refreshTokenHash: currentHash },
    include: { user: { include: userWithAccessInclude } },
  })

  if (
    !session ||
    (session.isDemo && env.APP_ENV !== "staging") ||
    session.revokedAt ||
    session.expiresAt <= new Date() ||
    !isActiveUser(session.user)
  ) {
    throw invalidRefreshToken()
  }

  const nextRefreshToken = generateOpaqueToken()

  // Only one concurrent request can rotate the token that is currently stored.
  const { count } = await prisma.session.updateMany({
    where: {
      id: session.id,
      refreshTokenHash: currentHash,
      revokedAt: null,
    },
    data: {
      refreshTokenHash: hashToken(nextRefreshToken),
      lastUsedAt: new Date(),
    },
  })

  if (count !== 1) throw invalidRefreshToken()

  return {
    session,
    refreshToken: nextRefreshToken,
    user: sessionUser(session.user, session),
  }
}

export async function revokeSessionByRefreshToken(refreshToken) {
  const [session] = await prisma.session.updateManyAndReturn({
    where: {
      refreshTokenHash: hashToken(refreshToken),
      revokedAt: null,
    },
    data: { revokedAt: new Date() },
    select: { id: true },
  })
  if (session) disconnectSessionSockets(session.id)
}

export async function revokeSession(userId, sessionId) {
  const { count } = await prisma.session.updateMany({
    where: { id: sessionId, userId, revokedAt: null },
    data: { revokedAt: new Date() },
  })

  if (count === 1) disconnectSessionSockets(sessionId)
  return count === 1
}

export function listSessions(userId) {
  return prisma.session.findMany({
    where: {
      userId,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { lastUsedAt: "desc" },
    select: {
      id: true,
      userAgent: true,
      ipAddress: true,
      createdAt: true,
      lastUsedAt: true,
      expiresAt: true,
    },
  })
}

export async function revokeAllUserSessions(userId, exceptSessionId) {
  const sessions = await prisma.session.updateManyAndReturn({
    where: {
      userId,
      revokedAt: null,
      ...(exceptSessionId && { id: { not: exceptSessionId } }),
    },
    data: { revokedAt: new Date() },
    select: { id: true },
  })
  for (const { id } of sessions) disconnectSessionSockets(id)
}
