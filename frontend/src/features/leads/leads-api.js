import { authenticatedRequest } from "@/lib/auth"

function leadQuery(filters) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(filters ?? {})) {
    if (value === undefined || value === null || value === "") continue
    search.set(key, String(value))
  }
  const query = search.toString()
  return query ? `?${query}` : ""
}

export function loadLeads(signal, filters) {
  return authenticatedRequest(`leads${leadQuery(filters)}`, { signal })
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
