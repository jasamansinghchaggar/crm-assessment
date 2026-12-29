import {
  createInteraction,
  listInteractions,
} from "@/services/interaction.service.js"
import { sendSuccess } from "@/utils/api-response.js"

export async function listInteractionsHandler(req, res) {
  const data = await listInteractions(
    req.auth.user,
    req.params.id,
    req.validatedQuery
  )
  sendSuccess(res, { message: "Interactions retrieved", data })
}

export async function createInteractionHandler(req, res) {
  const interaction = await createInteraction(
    req.auth.user,
    req.params.id,
    req.body
  )
  sendSuccess(res, {
    status: 201,
    message: "Interaction recorded",
    data: { interaction },
  })
}
