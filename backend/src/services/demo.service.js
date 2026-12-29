import { prisma } from "@/config/prisma.js"
import { DEMO_ACCOUNTS } from "@/constants/demo.js"
import { SYSTEM_ROLES } from "@/constants/permissions.js"
import { createSession, sessionUser } from "@/services/session.service.js"
import { findUserWithAccess, isActiveUser } from "@/services/user.service.js"
import { AppError } from "@/utils/app-error.js"

async function enterRole(role, context, expiresAt, db = prisma) {
  const user = await findUserWithAccess(
    { email: DEMO_ACCOUNTS[role].email },
    db
  )
  if (
    !isActiveUser(user) ||
    user.role.systemKey !== role ||
    user.passwordHash
  ) {
    throw new AppError("The demo account is not available", {
      status: 503,
      code: "DEMO_ACCOUNT_UNAVAILABLE",
    })
  }

  const credentials = await createSession(
    {
      ...context,
      userId: user.id,
      isDemo: true,
      expiresAt,
    },
    db
  )
  return { ...credentials, user: sessionUser(user, credentials.session) }
}

export function startDemo(context) {
  const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000)
  return enterRole(SYSTEM_ROLES.SALES_REP, context, expiresAt)
}

export async function switchDemoRole(current, role, context) {
  if (!current.isDemo) {
    throw new AppError("Demo role switching requires a demo session", {
      status: 403,
      code: "FORBIDDEN",
    })
  }

  return prisma.$transaction(async (tx) => {
    const now = new Date()
    const { count } = await tx.session.updateMany({
      where: {
        id: current.id,
        isDemo: true,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      data: { revokedAt: now },
    })
    if (!count) {
      throw new AppError("Demo session has ended", {
        status: 401,
        code: "UNAUTHENTICATED",
      })
    }
    return enterRole(role, context, current.expiresAt, tx)
  })
}
