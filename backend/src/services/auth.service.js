import { prisma } from "@/config/prisma.js"
import { PASSWORD_RESET_TTL_MS } from "@/constants/auth.js"
import { sendPasswordResetEmail } from "@/services/email.service.js"
import { createSession } from "@/services/session.service.js"
import {
  findUserWithAccess,
  isActiveUser,
  sanitizeUser,
} from "@/services/user.service.js"
import { AppError } from "@/utils/app-error.js"
import { normalizeEmail } from "@/utils/email.js"
import { hashPassword, verifyPassword } from "@/utils/password.js"
import {
  generateOpaqueToken,
  hashToken,
  signAccessToken,
} from "@/utils/token.js"

function invalidInvitation() {
  return new AppError("Invitation is invalid, expired or already used", {
    status: 400,
    code: "INVALID_INVITATION",
  })
}

function invalidResetToken() {
  return new AppError("Reset link is invalid, expired or already used", {
    status: 400,
    code: "INVALID_RESET_TOKEN",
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

export async function forgotPassword({ email }) {
  const user = await prisma.user.findUnique({
    where: { email: normalizeEmail(email) },
  })

  if (
    !user ||
    user.deletedAt ||
    user.status !== "ACTIVE" ||
    !user.passwordHash
  ) {
    return
  }

  const token = generateOpaqueToken()

  const resetToken = await prisma.$transaction(async (tx) => {
    await tx.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    })

    return tx.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
      },
    })
  })

  try {
    await sendPasswordResetEmail({ to: user.email, token })
  } catch {
    // The response stays generic; the unusable token is retired quietly.
    await prisma.passwordResetToken.update({
      where: { id: resetToken.id },
      data: { usedAt: new Date() },
    })
  }
}

export async function resetPassword({ token, password }) {
  const passwordHash = await hashPassword(password)
  const tokenHash = hashToken(token)

  await prisma.$transaction(async (tx) => {
    const resetToken = await tx.passwordResetToken.findUnique({
      where: { tokenHash },
    })

    if (
      !resetToken ||
      resetToken.usedAt ||
      resetToken.expiresAt <= new Date()
    ) {
      throw invalidResetToken()
    }

    const { count } = await tx.passwordResetToken.updateMany({
      where: { id: resetToken.id, usedAt: null },
      data: { usedAt: new Date() },
    })

    if (count !== 1) throw invalidResetToken()

    await tx.user.update({
      where: { id: resetToken.userId },
      data: { passwordHash },
    })

    await tx.session.updateMany({
      where: { userId: resetToken.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    })

    await tx.passwordResetToken.updateMany({
      where: {
        userId: resetToken.userId,
        id: { not: resetToken.id },
        usedAt: null,
      },
      data: { usedAt: new Date() },
    })
  })
}

export async function updateProfile({ userId, name, email }) {
  const user = await prisma.user.findUnique({ where: { id: userId } })

  if (!user) {
    throw new AppError("User not found", {
      status: 404,
      code: "USER_NOT_FOUND",
    })
  }

  const data = {}

  if (name !== undefined) data.name = name

  if (email !== undefined) {
    const normalized = normalizeEmail(email)

    if (normalized !== user.email) {
      const existing = await prisma.user.findFirst({
        where: { id: { not: userId }, email: normalized, deletedAt: null },
        select: { id: true },
      })

      if (existing) {
        throw new AppError("That email address is already in use", {
          status: 409,
          code: "DUPLICATE_EMAIL",
        })
      }

      data.email = normalized
      data.emailVerifiedAt = null
    }
  }

  if (Object.keys(data).length > 0) {
    await prisma.user.update({ where: { id: userId }, data })
  }

  return sanitizeUser(await findUserWithAccess({ id: userId }))
}

export async function changePassword({
  userId,
  sessionId,
  currentPassword,
  newPassword,
  revokeOtherSessions,
}) {
  const user = await prisma.user.findUnique({ where: { id: userId } })

  const passwordMatches = user
    ? await verifyPassword(currentPassword, user.passwordHash)
    : false

  if (!passwordMatches) {
    throw new AppError("Current password is incorrect", {
      status: 400,
      code: "INVALID_CURRENT_PASSWORD",
    })
  }

  const passwordHash = await hashPassword(newPassword)

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { passwordHash },
    })

    if (revokeOtherSessions) {
      await tx.session.updateMany({
        where: {
          userId,
          id: { not: sessionId },
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      })
    }

    await tx.passwordResetToken.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt: new Date() },
    })
  })
}
