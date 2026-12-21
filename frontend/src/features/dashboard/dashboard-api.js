import { authenticatedRequest } from "@/lib/auth"

export function loadDashboardSummary(signal) {
  return authenticatedRequest("dashboard/summary", { signal })
}
