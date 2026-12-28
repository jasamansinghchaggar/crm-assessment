import { authenticatedRequest } from "@/lib/auth"

export function loadFollowUps(signal, { leadId, page, mine, status }) {
  const query = new URLSearchParams({ page })
  if (leadId) query.set("leadId", leadId)
  if (mine) query.set("mine", "true")
  if (status) query.set("status", status)
  return authenticatedRequest(`followups?${query}`, { signal })
}

export function scheduleFollowUp(body) {
  return authenticatedRequest("followups", { method: "POST", body, csrf: true })
}

export function rescheduleFollowUp(id, dueAt) {
  return authenticatedRequest(`followups/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: { dueAt },
    csrf: true,
  })
}

export function completeFollowUp(id) {
  return authenticatedRequest(`followups/${encodeURIComponent(id)}/complete`, {
    method: "POST",
    csrf: true,
  })
}
