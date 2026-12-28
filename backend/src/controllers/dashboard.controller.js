import { getDashboardSummary } from "@/services/dashboard.service.js"
import { getFollowUpStatistics } from "@/services/follow-up-statistics.service.js"
import { sendSuccess } from "@/utils/api-response.js"

export async function getDashboardSummaryHandler(req, res) {
  const summary = await getDashboardSummary(
    req.auth.user,
    req.validatedQuery ?? {}
  )
  sendSuccess(res, {
    message: "Dashboard summary retrieved",
    data: { summary },
  })
}

export async function getDashboardFollowUpsHandler(req, res) {
  const data = await getFollowUpStatistics(req.auth.user)
  sendSuccess(res, { message: "Follow-up statistics retrieved", data })
}
