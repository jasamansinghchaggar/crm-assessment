import { prisma } from "@/config/prisma.js"
import { CLOSED_STAGES } from "@/constants/lead.js"
import { leadVisibilityWhere } from "@/policies/lead.policy.js"
import { listAssignableRoles } from "@/services/role.service.js"
import { resolveIstMonthPeriod } from "@/utils/ist-period.js"

export async function getDashboardSummary(actor, query = {}) {
  const permissions = actor.permissions ?? []
  const summary = {}

  if (permissions.includes("leads:read")) {
    const visibility = leadVisibilityWhere(actor)
    const period = resolveIstMonthPeriod(query)
    const [grouped, closedGrouped] = await Promise.all([
      prisma.lead.groupBy({
        by: ["stage"],
        where: { AND: [visibility] },
        _count: { _all: true },
      }),
      prisma.lead.groupBy({
        by: ["stage"],
        where: {
          AND: [
            visibility,
            {
              stage: { in: CLOSED_STAGES },
              closedAt: { gte: period.start, lt: period.end },
            },
          ],
        },
        _count: { _all: true },
      }),
    ])

    const byStatus = {}
    let total = 0
    for (const row of grouped) {
      byStatus[row.stage] = row._count._all
      total += row._count._all
    }

    summary.leads = { total, byStatus }

    const closedByStage = {}
    for (const row of closedGrouped) {
      closedByStage[row.stage] = row._count._all
    }
    const won = closedByStage.WON ?? 0
    const lost = closedByStage.LOST ?? 0
    const closed = won + lost

    summary.conversion = {
      ...(period.period ? { period: period.period } : {}),
      from: period.from,
      to: period.to,
      label: period.label,
      start: period.start.toISOString(),
      end: period.end.toISOString(),
      won,
      lost,
      closed,
      rate: closed === 0 ? null : won / closed,
    }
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
