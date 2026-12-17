import { authenticatedRequest } from "@/lib/auth"

export function loadAssignableRoles(signal) {
  return authenticatedRequest("invitations/roles", { signal })
}

export function loadInvitations(signal, page) {
  return authenticatedRequest(`invitations?page=${page}`, { signal })
}

export function loadTeam(signal, page) {
  return authenticatedRequest(`users?page=${page}`, { signal })
}

export function sendInvitation(values) {
  return authenticatedRequest("invitations", {
    method: "POST",
    body: values,
    csrf: true,
  })
}

export function resendInvitation(id) {
  return authenticatedRequest(`invitations/${encodeURIComponent(id)}/resend`, {
    method: "POST",
    csrf: true,
  })
}
