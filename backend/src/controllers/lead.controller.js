import {
  assignLead,
  changeLeadStage,
  createLead,
  getLead,
  listAssignees,
  listLeads,
  updateLead,
} from "@/services/lead.service.js"
import { sendSuccess } from "@/utils/api-response.js"

export async function listLeadsHandler(req, res) {
  const data = await listLeads(req.auth.user, req.validatedQuery)
  sendSuccess(res, { message: "Leads retrieved", data })
}

export async function getLeadHandler(req, res) {
  const lead = await getLead(req.auth.user, req.params.id)
  sendSuccess(res, { message: "Lead retrieved", data: { lead } })
}

export async function listAssigneesHandler(req, res) {
  const data = await listAssignees(req.auth.user)
  sendSuccess(res, { message: "Assignable representatives retrieved", data })
}

export async function createLeadHandler(req, res) {
  const lead = await createLead(req.auth.user, req.body)
  sendSuccess(res, {
    status: 201,
    message: "Lead created",
    data: { lead },
  })
}

export async function updateLeadHandler(req, res) {
  const lead = await updateLead(req.auth.user, req.params.id, req.body)
  sendSuccess(res, { message: "Lead updated", data: { lead } })
}

export async function assignLeadHandler(req, res) {
  const lead = await assignLead(
    req.auth.user,
    req.params.id,
    req.body.assignedToId
  )
  sendSuccess(res, { message: "Lead assigned", data: { lead } })
}

export async function changeLeadStageHandler(req, res) {
  const lead = await changeLeadStage(
    req.auth.user,
    req.params.id,
    req.body.stage
  )
  sendSuccess(res, { message: "Lead stage updated", data: { lead } })
}
