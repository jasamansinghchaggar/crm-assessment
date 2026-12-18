import { prisma } from "@/config/prisma.js"
import { CLOSED_STAGES } from "@/constants/lead.js"
import {
  canReachAssignee,
  leadVisibilityWhere,
} from "@/policies/lead.policy.js"
import { AppError } from "@/utils/app-error.js"

const userSummarySelect = {
  id: true,
  name: true,
  email: true,
  department: { select: { id: true, name: true } },
}

const leadListInclude = {
  assignedTo: { select: userSummarySelect },
  createdBy: { select: { id: true, name: true, email: true } },
}

const leadDetailInclude = {
  ...leadListInclude,
  assignmentHistory: {
    orderBy: { createdAt: "desc" },
    include: {
      fromUser: { select: { id: true, name: true, email: true } },
      toUser: { select: { id: true, name: true, email: true } },
      assignedBy: { select: { id: true, name: true, email: true } },
    },
  },
  stageHistory: {
    orderBy: { createdAt: "desc" },
    include: {
      changedBy: { select: { id: true, name: true, email: true } },
    },
  },
}

function notFound() {
  return new AppError("Lead not found", {
    status: 404,
    code: "LEAD_NOT_FOUND",
  })
}

function validationError(field, message) {
  return new AppError("Validation failed", {
    status: 422,
    code: "VALIDATION_ERROR",
    details: [{ field, message }],
  })
}

function presentLead(lead) {
  return {
    id: lead.id,
    contactName: lead.contactName,
    email: lead.email,
    phone: lead.phone,
    company: lead.company,
    jobTitle: lead.jobTitle,
    source: lead.source,
    stage: lead.stage,
    value: lead.value === null ? null : lead.value.toFixed(2),
    notes: lead.notes,
    closedAt: lead.closedAt,
    createdAt: lead.createdAt,
    updatedAt: lead.updatedAt,
    assignedTo: lead.assignedTo,
    createdBy: lead.createdBy,
    ...(lead.assignmentHistory
      ? {
          assignmentHistory: lead.assignmentHistory.map(
            ({ id, fromUser, toUser, assignedBy, createdAt }) => ({
              id,
              fromUser,
              toUser,
              assignedBy,
              createdAt,
            })
          ),
        }
      : {}),
    ...(lead.stageHistory
      ? {
          stageHistory: lead.stageHistory.map(
            ({ id, fromStage, toStage, changedBy, createdAt }) => ({
              id,
              fromStage,
              toStage,
              changedBy,
              createdAt,
            })
          ),
        }
      : {}),
  }
}

function findLeadForActor(actor, id, db = prisma) {
  return db.lead.findFirst({
    where: { id, AND: [leadVisibilityWhere(actor)] },
    include: leadDetailInclude,
  })
}

async function assertLeadNotDuplicate(
  actor,
  { email, company },
  excludeId,
  db = prisma
) {
  if (!email || !company) return

  const duplicate = await db.lead.findFirst({
    where: {
      AND: [
        leadVisibilityWhere(actor),
        { email, company: { equals: company, mode: "insensitive" } },
        ...(excludeId ? [{ id: { not: excludeId } }] : []),
      ],
    },
    select: { id: true },
  })

  if (duplicate) {
    throw new AppError("A lead with this email and company already exists", {
      status: 409,
      code: "DUPLICATE_LEAD",
    })
  }
}

async function assertEligibleAssignee(actor, assignedToId, db = prisma) {
  const assignee = await db.user.findFirst({
    where: {
      id: assignedToId,
      status: "ACTIVE",
      deletedAt: null,
      role: { name: "SALES_REP" },
    },
    select: {
      id: true,
      departmentId: true,
      department: { select: { id: true, name: true } },
      name: true,
      email: true,
    },
  })

  if (!assignee || !canReachAssignee(actor, assignee)) {
    throw new AppError("Assignee is not available in your scope", {
      status: 403,
      code: "ASSIGNEE_NOT_ALLOWED",
    })
  }

  return assignee
}

export async function listLeads(actor, query) {
  const {
    page,
    limit,
    q,
    stage,
    source,
    assignedToId,
    unassigned,
    sort,
    order,
  } = query
  const filters = [leadVisibilityWhere(actor)]

  if (q) {
    filters.push({
      OR: [
        { contactName: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
        { company: { contains: q, mode: "insensitive" } },
        { jobTitle: { contains: q, mode: "insensitive" } },
      ],
    })
  }
  if (stage) filters.push({ stage })
  if (source) filters.push({ source: { equals: source, mode: "insensitive" } })
  if (assignedToId) filters.push({ assignedToId })
  if (unassigned === true) filters.push({ assignedToId: null })

  const rows = await prisma.lead.findMany({
    where: { AND: filters },
    orderBy: [{ [sort]: order }, { id: "desc" }],
    skip: (page - 1) * limit,
    take: limit + 1,
    include: leadListInclude,
  })

  return {
    leads: rows.slice(0, limit).map(presentLead),
    hasMore: rows.length > limit,
  }
}

export async function getLead(actor, id) {
  const lead = await findLeadForActor(actor, id)
  if (!lead) throw notFound()

  return presentLead(lead)
}

export async function listAssignees(actor) {
  if (
    actor.role.name !== "ADMIN" &&
    (actor.role.name !== "SALES_MANAGER" || !actor.departmentId)
  ) {
    return { assignees: [] }
  }

  const assignees = await prisma.user.findMany({
    where: {
      status: "ACTIVE",
      deletedAt: null,
      role: { name: "SALES_REP" },
      ...(actor.role.name === "SALES_MANAGER"
        ? { departmentId: actor.departmentId }
        : {}),
    },
    orderBy: [{ name: "asc" }, { email: "asc" }],
    select: {
      id: true,
      name: true,
      email: true,
      department: { select: { id: true, name: true } },
    },
  })

  return { assignees }
}

export async function createLead(actor, input) {
  const {
    contactName,
    email = null,
    phone = null,
    company = null,
    jobTitle = null,
    source = null,
    value = null,
    notes = null,
    assignedToId: requestedAssignee = null,
  } = input
  const canAssign = actor.permissions.includes("leads:assign")
  let assignedToId = null

  if (canAssign) {
    if (requestedAssignee) {
      await assertEligibleAssignee(actor, requestedAssignee)
      assignedToId = requestedAssignee
    }
  } else {
    if (requestedAssignee && requestedAssignee !== actor.id) {
      throw new AppError("You cannot assign leads to another user", {
        status: 403,
        code: "ASSIGNMENT_NOT_ALLOWED",
      })
    }
    assignedToId = actor.id
  }

  const lead = await prisma.$transaction(async (tx) => {
    await assertLeadNotDuplicate(actor, { email, company }, null, tx)

    const created = await tx.lead.create({
      data: {
        contactName,
        email,
        phone,
        company,
        jobTitle,
        source,
        value,
        notes,
        assignedToId,
        createdById: actor.id,
      },
      include: leadDetailInclude,
    })

    await tx.leadStageHistory.create({
      data: {
        leadId: created.id,
        toStage: "NEW",
        changedById: actor.id,
      },
    })

    if (assignedToId) {
      await tx.leadAssignmentHistory.create({
        data: {
          leadId: created.id,
          toUserId: assignedToId,
          assignedById: actor.id,
        },
      })
    }

    return tx.lead.findUnique({
      where: { id: created.id },
      include: leadDetailInclude,
    })
  })

  return presentLead(lead)
}

export async function updateLead(actor, id, input) {
  const existing = await findLeadForActor(actor, id)
  if (!existing) throw notFound()

  const nextEmail = input.email !== undefined ? input.email : existing.email
  const nextPhone = input.phone !== undefined ? input.phone : existing.phone
  const nextCompany =
    input.company !== undefined ? input.company : existing.company

  if (!nextEmail && !nextPhone) {
    throw validationError("email", "Provide an email address or phone number")
  }

  await assertLeadNotDuplicate(
    actor,
    { email: nextEmail, company: nextCompany },
    id
  )

  const updated = await prisma.lead.update({
    where: { id },
    data: input,
    include: leadDetailInclude,
  })

  return presentLead(updated)
}

export async function assignLead(actor, id, assignedToId) {
  const existing = await findLeadForActor(actor, id)
  if (!existing) throw notFound()

  if (existing.assignedToId === assignedToId) {
    return presentLead(existing)
  }

  await assertEligibleAssignee(actor, assignedToId)

  const updated = await prisma.$transaction(async (tx) => {
    await tx.lead.update({
      where: { id },
      data: { assignedToId },
    })

    await tx.leadAssignmentHistory.create({
      data: {
        leadId: id,
        fromUserId: existing.assignedToId,
        toUserId: assignedToId,
        assignedById: actor.id,
      },
    })

    return tx.lead.findUnique({
      where: { id },
      include: leadDetailInclude,
    })
  })

  return presentLead(updated)
}

export async function changeLeadStage(actor, id, stage) {
  const existing = await findLeadForActor(actor, id)
  if (!existing) throw notFound()

  if (existing.stage === stage) {
    return presentLead(existing)
  }

  const closedAt = CLOSED_STAGES.includes(stage) ? new Date() : null

  const updated = await prisma.$transaction(async (tx) => {
    await tx.lead.update({
      where: { id },
      data: { stage, closedAt },
    })

    await tx.leadStageHistory.create({
      data: {
        leadId: id,
        fromStage: existing.stage,
        toStage: stage,
        changedById: actor.id,
      },
    })

    return tx.lead.findUnique({
      where: { id },
      include: leadDetailInclude,
    })
  })

  return presentLead(updated)
}
