import { prisma } from "@/config/prisma.js"
import { createSession } from "@/services/session.service.js"
import {
  findUserWithAccess,
  isActiveUser,
  sanitizeUser,
} from "@/services/user.service.js"
import { AppError } from "@/utils/app-error.js"
import { normalizeEmail } from "@/utils/email.js"
import { hashPassword, verifyPassword } from "@/utils/password.js"
import { hashToken, signAccessToken } from "@/utils/token.js"

function invalidInvitation() {
  return new AppError("Invitation is invalid, expired or already used", {
    status: 400,
    code: "INVALID_INVITATION",
  })
}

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

export async function register({ token, name, password }) {
  const passwordHash = await hashPassword(password)
  const tokenHash = hashToken(token)

  const user = await prisma.$transaction(async (tx) => {
    const invitation = await tx.invitation.findUnique({
      where: { tokenHash },
      include: { user: true },
    })

    const usable =
      invitation &&
      !invitation.acceptedAt &&
      !invitation.revokedAt &&
      invitation.expiresAt > new Date() &&
      !invitation.user.deletedAt &&
      invitation.user.status === "PENDING"

    if (!usable) throw invalidInvitation()

    const now = new Date()

    const { count } = await tx.invitation.updateMany({
      where: { id: invitation.id, acceptedAt: null, revokedAt: null },
      data: { acceptedAt: now },
    })

    if (count !== 1) throw invalidInvitation()

    await tx.invitation.updateMany({
      where: {
        userId: invitation.userId,
        id: { not: invitation.id },
        acceptedAt: null,
        revokedAt: null,
      },
      data: { revokedAt: now },
    })

    return tx.user.update({
      where: { id: invitation.userId },
      data: {
        passwordHash,
        status: "ACTIVE",
        emailVerifiedAt: now,
        name: name ?? invitation.user.name,
        roleId: invitation.roleId,
      },
    })
  })

  return { id: user.id, email: user.email, name: user.name }
}
