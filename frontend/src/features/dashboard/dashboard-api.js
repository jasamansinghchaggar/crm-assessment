import { authenticatedRequest } from "@/lib/auth"

export function loadDashboardFollowUps(signal) {
  return authenticatedRequest("dashboard/followups", { signal })
}

export function loadDashboardSummary(signal, { period, from, to } = {}) {
  const params = new URLSearchParams()

  if (from && to) {
    params.set("from", from)
    params.set("to", to)
  } else if (period) {
    params.set("period", period)
  }

  const query = params.size > 0 ? `?${params.toString()}` : ""
  return authenticatedRequest(`dashboard/summary${query}`, { signal })
}
