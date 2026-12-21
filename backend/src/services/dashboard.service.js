import { prisma } from "@/config/prisma.js"
import { leadVisibilityWhere } from "@/policies/lead.policy.js"
import { listAssignableRoles } from "@/services/role.service.js"

export async function getDashboardSummary(actor) {
  const permissions = actor.permissions ?? []
  const summary = {}

  if (permissions.includes("leads:read")) {
    const where = { AND: [leadVisibilityWhere(actor)] }
    const grouped = await prisma.lead.groupBy({
      by: ["stage"],
      where,
      _count: { _all: true },
    })

    const byStatus = {}
    let total = 0
    for (const row of grouped) {
      byStatus[row.stage] = row._count._all
      total += row._count._all
    }

    summary.leads = { total, byStatus }
  }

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
