import { prisma } from "@/config/prisma.js"
import {
  followUpStatusFilters,
  followUpVisibilityWhere,
} from "@/policies/follow-up.policy.js"

export async function getFollowUpStatistics(actor, now = new Date()) {
  const scope = followUpVisibilityWhere(actor)
  const { UPCOMING, OVERDUE, COMPLETED } = followUpStatusFilters(now)

  const [upcoming, overdue, completed] = await prisma.$transaction(
    [
      prisma.followUp.count({ where: { ...scope, ...UPCOMING } }),
      prisma.followUp.count({ where: { ...scope, ...OVERDUE } }),
      prisma.followUp.count({ where: { ...scope, ...COMPLETED } }),
    ],
    { isolationLevel: "RepeatableRead" }
  )

  return {
    upcoming,
    overdue,
    completed,
    total: upcoming + overdue + completed,
    asOf: now.toISOString(),
  }
}
