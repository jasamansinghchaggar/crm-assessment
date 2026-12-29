import { prisma } from "@/config/prisma.js"
import { getDashboardReporting } from "@/services/dashboard-reporting.service.js"
import { listAssignableRoles } from "@/services/role.service.js"
import { resolveIstMonthPeriod } from "@/utils/ist-period.js"

export async function getDashboardSummary(actor, query = {}) {
  const permissions = actor.permissions ?? []
  const summary = permissions.includes("leads:read")
    ? await getDashboardReporting(actor, resolveIstMonthPeriod(query))
    : {}

  if (permissions.includes("users:read")) {
    const [total, active] = await Promise.all([
      prisma.user.count({ where: { deletedAt: null } }),
      prisma.user.count({ where: { deletedAt: null, status: "ACTIVE" } }),
    ])
    summary.team = { total, active }
  }

  if (permissions.includes("users:invite")) {
    const roles = await listAssignableRoles(permissions)
    const now = new Date()
    const pending = await prisma.invitation.count({
      where: {
        roleId: { in: roles.map(({ id }) => id) },
        user: { deletedAt: null, status: "PENDING" },
        acceptedAt: null,
        revokedAt: null,
        expiresAt: { gt: now },
      },
    })
    summary.invitations = { pending }
  }

  if (permissions.includes("departments:read")) {
    const total = await prisma.department.count()
    summary.departments = { total }
  }

  return summary
}
