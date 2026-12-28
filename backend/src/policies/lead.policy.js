import { ROLE_SCOPES, SYSTEM_ROLES } from "@/constants/permissions.js"

export function leadVisibilityWhere(actor) {
  if (actor.role.scope === ROLE_SCOPES.ORGANIZATION) return {}

  if (actor.role.scope === ROLE_SCOPES.DEPARTMENT) {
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
  if (
    actor.role.scope === ROLE_SCOPES.ORGANIZATION &&
    actor.role.systemKey === SYSTEM_ROLES.ADMIN
  ) {
    return true
  }
  if (actor.role.scope !== ROLE_SCOPES.DEPARTMENT || !actor.departmentId) {
    return false
  }

  return assignee.departmentId === actor.departmentId
}
