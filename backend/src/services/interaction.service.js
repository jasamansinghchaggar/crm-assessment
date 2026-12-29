import { prisma } from "@/config/prisma.js"
import { leadVisibilityWhere } from "@/policies/lead.policy.js"
import { AppError } from "@/utils/app-error.js"

const interactionSelect = {
  id: true,
  type: true,
  description: true,
  occurredAt: true,
  createdAt: true,
  author: { select: { id: true, name: true, email: true } },
}

function leadNotFound() {
  return new AppError("Lead not found", {
    status: 404,
    code: "LEAD_NOT_FOUND",
  })
}

function findVisibleLead(actor, leadId, db = prisma) {
  return db.lead.findFirst({
    where: { AND: [{ id: leadId }, leadVisibilityWhere(actor)] },
    select: { id: true },
  })
}

export async function listInteractions(actor, leadId, { page, limit }) {
  const lead = await findVisibleLead(actor, leadId)
  if (!lead) throw leadNotFound()

  const rows = await prisma.interaction.findMany({
    where: { leadId, lead: { is: leadVisibilityWhere(actor) } },
    orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * limit,
    take: limit + 1,
    select: interactionSelect,
  })

  return {
    interactions: rows.slice(0, limit),
    hasMore: rows.length > limit,
  }
}

export async function createInteraction(actor, leadId, input) {
  return prisma.$transaction(async (tx) => {
    const lead = await findVisibleLead(actor, leadId, tx)
    if (!lead) throw leadNotFound()

    return tx.interaction.create({
      data: {
        leadId,
        authorId: actor.id,
        type: input.type,
        description: input.description,
        occurredAt: input.occurredAt,
      },
      select: interactionSelect,
    })
  })
}
