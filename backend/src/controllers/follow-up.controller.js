import {
  createFollowUp,
  listFollowUps,
  updateFollowUp,
} from "@/services/follow-up.service.js"
import { sendSuccess } from "@/utils/api-response.js"

export async function listFollowUpsHandler(req, res) {
  const data = await listFollowUps(req.auth.user, req.validatedQuery)
  sendSuccess(res, { message: "Follow-ups retrieved", data })
}

export async function createFollowUpHandler(req, res) {
  const followup = await createFollowUp(req.auth.user, req.body)
  sendSuccess(res, {
    status: 201,
    message: "Follow-up scheduled",
    data: { followup },
  })
}

export async function rescheduleFollowUpHandler(req, res) {
  const followup = await updateFollowUp(req.auth.user, req.params.id, req.body)
  sendSuccess(res, { message: "Follow-up rescheduled", data: { followup } })
}

export async function completeFollowUpHandler(req, res) {
  const followup = await updateFollowUp(req.auth.user, req.params.id)
  sendSuccess(res, { message: "Follow-up completed", data: { followup } })
}
