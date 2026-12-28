import { leadVisibilityWhere } from "@/policies/lead.policy.js"

export function followUpVisibilityWhere(actor) {
  return { lead: { is: leadVisibilityWhere(actor) } }
}

export function followUpStatusFilters(now) {
  return {
    OPEN: { completedAt: null },
    UPCOMING: { completedAt: null, dueAt: { gt: now } },
    OVERDUE: { completedAt: null, dueAt: { lte: now } },
    COMPLETED: { completedAt: { not: null } },
  }
}
