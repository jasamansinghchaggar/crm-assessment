import { z } from "zod"

import {
  LEAD_SOURCES,
  PIPELINE_STAGES,
  leadSortItems,
} from "@/features/leads/lead-display"
import { authenticatedRequest } from "@/lib/auth"

const leadFiltersSchema = z
  .strictObject({
    page: z.number().int().min(1).max(1_000_000).optional(),
    limit: z.number().int().min(1).max(100).optional(),
    q: z.string().trim().min(1).max(120).optional(),
    stage: z.enum(PIPELINE_STAGES).optional(),
    source: z.enum(LEAD_SOURCES).optional(),
    assignedToId: z.string().trim().min(1).optional(),
    unassigned: z.boolean().optional(),
    sort: z.enum(leadSortItems.map(({ value }) => value)).optional(),
    order: z.enum(["asc", "desc"]).optional(),
  })
  .refine(
    ({ assignedToId, unassigned }) => !(assignedToId && unassigned),
    "Select either an assignee or unassigned leads."
  )

function leadQuery(filters) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(filters ?? {})) {
    if (value === undefined || value === null || value === "") continue
    search.set(key, String(value))
  }
  const query = search.toString()
  return query ? `?${query}` : ""
}

export async function loadLeads(signal, filters) {
  const result = leadFiltersSchema.safeParse(filters ?? {})
  if (!result.success) {
    const issue = result.error.issues[0]
    throw new Error(
      issue.path.length
        ? `Invalid lead filter: ${issue.path.join(".")}.`
        : issue.message
    )
  }
  return authenticatedRequest(`leads${leadQuery(result.data)}`, { signal })
}

export function loadLead(signal, { id }) {
  return authenticatedRequest(`leads/${encodeURIComponent(id)}`, { signal })
}

export function loadAssignees(signal) {
  return authenticatedRequest("leads/assignees", { signal })
}

export function createLead(values) {
  return authenticatedRequest("leads", {
    method: "POST",
    body: values,
    csrf: true,
  })
}

export function updateLead(id, values) {
  return authenticatedRequest(`leads/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: values,
    csrf: true,
  })
}

export function assignLead(id, assignedToId) {
  return authenticatedRequest(`leads/${encodeURIComponent(id)}/assignment`, {
    method: "PATCH",
    body: { assignedToId },
    csrf: true,
  })
}

export function changeLeadStage(id, stage) {
  return authenticatedRequest(`leads/${encodeURIComponent(id)}/stage`, {
    method: "PATCH",
    body: { stage },
    csrf: true,
  })
}

const interactionQuerySchema = z.strictObject({
  id: z.string().min(1),
  page: z.number().int().min(1).max(1_000_000).default(1),
  limit: z.number().int().min(1).max(100).default(20),
})

export function loadInteractions(signal, input) {
  const result = interactionQuerySchema.safeParse(input ?? {})
  if (!result.success) {
    const issue = result.error.issues[0]
    throw new Error(
      issue.path.length
        ? `Invalid interaction query: ${issue.path.join(".")}.`
        : issue.message
    )
  }
  const { id, page, limit } = result.data
  return authenticatedRequest(
    `leads/${encodeURIComponent(id)}/interactions?page=${page}&limit=${limit}`,
    { signal }
  )
}

export function createInteraction(id, values) {
  return authenticatedRequest(`leads/${encodeURIComponent(id)}/interactions`, {
    method: "POST",
    body: values,
    csrf: true,
  })
}
