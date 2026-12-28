import { getDashboardSummary } from "@/services/dashboard.service.js"
import { sendSuccess } from "@/utils/api-response.js"

export async function getDashboardSummaryHandler(req, res) {
  const summary = await getDashboardSummary(req.auth.user, req.validatedQuery ?? {})
  sendSuccess(res, { message: "Dashboard summary retrieved", data: { summary } })
}
