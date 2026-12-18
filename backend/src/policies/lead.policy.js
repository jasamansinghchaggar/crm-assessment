const BUSINESS_WIDE_ROLES = new Set(["ADMIN", "VIEWER"])

export function leadVisibilityWhere(actor) {
  if (BUSINESS_WIDE_ROLES.has(actor.role.name)) return {}

  if (actor.role.name === "SALES_MANAGER") {
    if (!actor.departmentId) {
      return {
        OR: [{ assignedToId: null }, { assignedToId: actor.id }],
      }
    }

    return {
      OR: [
        { assignedToId: null },
        {
          assignedTo: {
            is: { departmentId: actor.departmentId, deletedAt: null },
          },
        },
      ],
    }
  }

  return { assignedToId: actor.id }
}

export function canReachAssignee(actor, assignee) {
  if (actor.role.name === "ADMIN") return true
  if (actor.role.name !== "SALES_MANAGER" || !actor.departmentId) return false

  return assignee.departmentId === actor.departmentId
}
