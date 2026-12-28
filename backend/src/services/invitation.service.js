import { prisma } from "@/config/prisma.js"
import { INVITATION_TTL_MS } from "@/constants/auth.js"
import { sendInvitationEmail } from "@/services/email.service.js"
import {
  getAssignableRole,
  listAssignableRoles,
} from "@/services/role.service.js"
import { AppError } from "@/utils/app-error.js"
import { generateOpaqueToken, hashToken } from "@/utils/token.js"

function invalidInvitation() {
  return new AppError("Invitation is invalid, expired or already used", {
    status: 400,
    code: "INVALID_INVITATION",
  })
}

function invitationExpiry() {
  return new Date(Date.now() + INVITATION_TTL_MS)
}

function invitationStatus(invitation, now) {
  if (invitation.acceptedAt) return "ACCEPTED"
  if (invitation.revokedAt) return "REVOKED"
  if (invitation.expiresAt <= now) return "EXPIRED"
  return "PENDING"
}

export async function listInvitations(actorPermissions, { page, limit }) {
  const roles = await listAssignableRoles(actorPermissions)
  const rows = await prisma.invitation.findMany({
    where: {
      roleId: { in: roles.map(({ id }) => id) },
      user: { deletedAt: null },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * limit,
    take: limit + 1,
    select: {
      id: true,
      email: true,
      role: { select: { id: true, name: true } },
      createdAt: true,
      expiresAt: true,
      acceptedAt: true,
      revokedAt: true,
      user: { select: { status: true } },
    },
  })
  const now = new Date()
  const invitations = rows.slice(0, limit).map((row) => {
    const { id, email, role, createdAt, expiresAt } = row
    const status = invitationStatus(row, now)
    return {
      id,
      email,
      role,
      createdAt,
      expiresAt,
      status,
      canResend:
        row.user.status === "PENDING" &&
        (status === "PENDING" || status === "EXPIRED"),
      canRevoke:
        row.user.status === "PENDING" &&
        (status === "PENDING" || status === "EXPIRED"),
    }
  })
  return { invitations, hasMore: rows.length > limit }
}

async function deliverInvitation(invitation, token) {
  try {
    await sendInvitationEmail({ to: invitation.email, token })
  } catch (error) {
    await prisma.invitation.update({
      where: { id: invitation.id },
      data: { revokedAt: new Date() },
    })
    throw error
  }
}

export async function createInvitation({ email, roleId, invitedBy }) {
  const token = generateOpaqueToken()
  let invitation

  try {
    invitation = await prisma.$transaction(async (tx) => {
      const role = await getAssignableRole(
        invitedBy.permissions,
        roleId,
        tx
      )
      const existingUser = await tx.user.findUnique({ where: { email } })

      if (
        existingUser &&
        (existingUser.status !== "PENDING" || existingUser.deletedAt)
      ) {
        throw new AppError("A user with this email already exists", {
          status: 409,
          code: "EMAIL_ALREADY_REGISTERED",
        })
      }

      const user =
        existingUser ??
        (await tx.user.create({
          data: { email, roleId: role.id, status: "PENDING" },
        }))

      await tx.invitation.updateMany({
        where: { userId: user.id, acceptedAt: null, revokedAt: null },
        data: { revokedAt: new Date() },
      })

      if (existingUser) {
        await tx.user.update({
          where: { id: user.id },
          data: { roleId: role.id },
        })
      }

      return tx.invitation.create({
        data: {
          email,
          userId: user.id,
          roleId: role.id,
          invitedById: invitedBy.id,
          tokenHash: hashToken(token),
          expiresAt: invitationExpiry(),
        },
      })
    })
  } catch (error) {
    if (error?.code === "P2003") {
      throw new AppError("Role not found", {
        status: 404,
        code: "ROLE_NOT_FOUND",
      })
    }
    throw error
  }

  await deliverInvitation(invitation, token)

  return invitation
}

export async function revokeInvitation({ id, actorPermissions }) {
  const pending = await prisma.invitation.findUnique({
    where: { id },
    include: { user: true },
  })

  if (!pending) {
    throw new AppError("Invitation not found", {
      status: 404,
      code: "INVITATION_NOT_FOUND",
    })
  }

  if (pending.acceptedAt || pending.user.status !== "PENDING") {
    throw new AppError("This invitation has already been accepted", {
      status: 409,
      code: "INVITATION_ALREADY_ACCEPTED",
    })
  }

  if (pending.user.deletedAt) {
    throw new AppError("This invitation can no longer be used", {
      status: 409,
      code: "INVITATION_UNAVAILABLE",
    })
  }

  await getAssignableRole(actorPermissions, pending.roleId)

  if (pending.revokedAt) return pending

  const revokedAt = new Date()
  const { count } = await prisma.invitation.updateMany({
    where: { id, acceptedAt: null, revokedAt: null },
    data: { revokedAt },
  })

  if (count === 1) return { ...pending, revokedAt }

  const current = await prisma.invitation.findUnique({
    where: { id },
    include: { user: true },
  })

  if (current?.acceptedAt || current?.user.status !== "PENDING") {
    throw new AppError("This invitation has already been accepted", {
      status: 409,
      code: "INVITATION_ALREADY_ACCEPTED",
    })
  }

  return current ?? pending
}

export async function verifyInvitation(token) {
  const invitation = await prisma.invitation.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true, role: true },
  })

  if (
    !invitation ||
    invitation.acceptedAt ||
    invitation.revokedAt ||
    invitation.expiresAt <= new Date() ||
    invitation.user.deletedAt ||
    invitation.user.status !== "PENDING"
  ) {
    throw invalidInvitation()
  }

  return {
    email: invitation.email,
    role: invitation.role.name,
    expiresAt: invitation.expiresAt,
  }
}

export async function resendInvitation({ id, invitedBy }) {
  const pending = await prisma.invitation.findUnique({
    where: { id },
    include: { user: true },
  })

  if (!pending) {
    throw new AppError("Invitation not found", {
      status: 404,
      code: "INVITATION_NOT_FOUND",
    })
  }

  if (pending.acceptedAt || pending.user.status !== "PENDING") {
    throw new AppError("This invitation has already been accepted", {
      status: 409,
      code: "INVITATION_ALREADY_ACCEPTED",
    })
  }

  if (pending.user.deletedAt) {
    throw new AppError("This invitation can no longer be used", {
      status: 409,
      code: "INVITATION_UNAVAILABLE",
    })
  }

  await getAssignableRole(invitedBy.permissions, pending.roleId)

  const token = generateOpaqueToken()

  const invitation = await prisma.$transaction(async (tx) => {
    await tx.invitation.updateMany({
      where: {
        userId: pending.userId,
        acceptedAt: null,
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    })

    return tx.invitation.create({
      data: {
        email: pending.email,
        userId: pending.userId,
        roleId: pending.roleId,
        invitedById: invitedBy.id,
        tokenHash: hashToken(token),
        expiresAt: invitationExpiry(),
      },
    })
  })

  await deliverInvitation(invitation, token)

  return invitation
}
