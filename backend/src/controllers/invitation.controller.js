import {
  createInvitation,
  resendInvitation,
  verifyInvitation,
} from "@/services/invitation.service.js"
import { sendSuccess } from "@/utils/api-response.js"

function presentInvitation(invitation) {
  return {
    id: invitation.id,
    email: invitation.email,
    roleId: invitation.roleId,
    expiresAt: invitation.expiresAt,
  }
}

export async function createInvitationHandler(req, res) {
  const invitation = await createInvitation({
    ...req.body,
    invitedBy: req.auth.user,
  })

  sendSuccess(res, {
    status: 201,
    message: "Invitation sent",
    data: { invitation: presentInvitation(invitation) },
  })
}

export async function verifyInvitationHandler(req, res) {
  const invitation = await verifyInvitation(req.body.token)

  sendSuccess(res, {
    message: "Invitation is valid",
    data: { invitation },
  })
}

export async function resendInvitationHandler(req, res) {
  const invitation = await resendInvitation({
    id: req.params.id,
    invitedBy: req.auth.user,
  })

  sendSuccess(res, {
    message: "Invitation resent",
    data: { invitation: presentInvitation(invitation) },
  })
}
