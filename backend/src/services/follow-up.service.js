import { prisma } from "@/config/prisma.js"
import {
  followUpStatusFilters,
  followUpVisibilityWhere,
} from "@/policies/follow-up.policy.js"
import {
  canReachAssignee,
  leadVisibilityWhere,
} from "@/policies/lead.policy.js"
import { AppError } from "@/utils/app-error.js"

const followUpSelect = {
  id: true,
  title: true,
  dueAt: true,
  completedAt: true,
  createdAt: true,
  updatedAt: true,
  lead: { select: { id: true, contactName: true } },
  responsibleUser: { select: { id: true, name: true, email: true } },
}

function presentFollowUp(followup, now) {
  const status = followup.completedAt
    ? "COMPLETED"
    : followup.dueAt <= now
      ? "OVERDUE"
      : "UPCOMING"
  return { ...followup, status }
}

async function writeFollowUp(operation) {
  try {
    return await prisma.$transaction(operation, {
      isolationLevel: "Serializable",
    })
  } catch (error) {
    if (error.code !== "P2034") throw error
    throw new AppError(
      "Follow-up changed concurrently. Refresh and try again.",
      {
        status: 409,
        code: "FOLLOWUP_CONFLICT",
      }
    )
  }
}

export async function listFollowUps(
  actor,
  { page, limit, leadId, mine, status }
) {
  const now = new Date()
  const statusFilters = followUpStatusFilters(now)
  const rows = await prisma.followUp.findMany({
    where: {
      ...followUpVisibilityWhere(actor),
      ...(leadId && { leadId }),
      ...(mine && { responsibleUserId: actor.id }),
      ...statusFilters[status],
    },
    orderBy: [{ dueAt: "asc" }, { id: "asc" }],
    skip: (page - 1) * limit,
    take: limit + 1,
    select: followUpSelect,
  })
  return {
    followups: rows.slice(0, limit).map((row) => presentFollowUp(row, now)),
    hasMore: rows.length > limit,
  }
}

export async function createFollowUp(actor, input) {
  return writeFollowUp(async (tx) => {
    const { leadId, title, dueAt, responsibleUserId = actor.id } = input
    const lead = await tx.lead.findFirst({
      where: { AND: [{ id: leadId }, leadVisibilityWhere(actor)] },
      select: {
        assignedTo: {
          select: {
            id: true,
            departmentId: true,
            deletedAt: true,
            status: true,
          },
        },
      },
    })
    if (!lead)
      throw new AppError("Lead not found", {
        status: 404,
        code: "LEAD_NOT_FOUND",
      })

    const assignee = lead.assignedTo
    if (
      responsibleUserId !== actor.id &&
      !(
        actor.permissions.includes("leads:assign") &&
        assignee?.id === responsibleUserId &&
        assignee.status === "ACTIVE" &&
        !assignee.deletedAt &&
        canReachAssignee(actor, assignee)
      )
    ) {
      throw new AppError("Choose yourself or the lead’s eligible assignee", {
        status: 403,
        code: "FOLLOWUP_ASSIGNEE_NOT_ALLOWED",
      })
    }

    const followup = await tx.followUp.create({
      data: { leadId, title, dueAt, responsibleUserId },
      select: followUpSelect,
    })
    return presentFollowUp(followup, new Date())
  })
}

export async function updateFollowUp(actor, id, { dueAt } = {}) {
  return writeFollowUp(async (tx) => {
    const followup = await tx.followUp.findFirst({
      where: { id, ...followUpVisibilityWhere(actor) },
      select: followUpSelect,
    })
    if (!followup) {
      throw new AppError("Follow-up not found", {
        status: 404,
        code: "FOLLOWUP_NOT_FOUND",
      })
    }
    const now = new Date()
    if (followup.completedAt) {
      if (!dueAt) return presentFollowUp(followup, now)
      throw new AppError("Completed follow-ups cannot be rescheduled", {
        status: 409,
        code: "FOLLOWUP_COMPLETED",
      })
    }
    const updated = await tx.followUp.update({
      where: { id },
      data: dueAt ? { dueAt } : { completedAt: now },
      select: followUpSelect,
    })
    return presentFollowUp(updated, now)
  })
}
