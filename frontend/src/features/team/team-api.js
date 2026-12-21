import { authenticatedRequest } from "@/lib/auth"

export function loadAssignableRoles(signal) {
  return authenticatedRequest("invitations/roles", { signal })
}

export function loadRoles(signal) {
  return authenticatedRequest("roles", { signal })
}

export async function loadUserEditOptions(signal) {
  const [{ roles }, { departments }] = await Promise.all([
    loadRoles(signal),
    loadDepartments(signal, 1),
  ])
  return { roles, departments }
}

export function loadDepartments(signal, page = 1) {
  return authenticatedRequest(`departments?page=${page}&limit=100`, { signal })
}

export function loadInvitations(signal, page) {
  return authenticatedRequest(`invitations?page=${page}`, { signal })
}

export function loadTeam(signal, page) {
  return authenticatedRequest(`users?page=${page}`, { signal })
}

export function loadUserPermissions(id, signal) {
  return authenticatedRequest(`users/${encodeURIComponent(id)}/permissions`, {
    signal,
  })
}

export function saveUserPermissions(id, overrides) {
  return authenticatedRequest(`users/${encodeURIComponent(id)}/permissions`, {
    method: "PUT",
    body: { overrides },
    csrf: true,
  })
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

export function createDepartment(values) {
  return authenticatedRequest("departments", {
    method: "POST",
    body: values,
    csrf: true,
  })
}

export function updateDepartment(id, values) {
  return authenticatedRequest(`departments/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: values,
    csrf: true,
  })
}

export function deleteDepartment(id) {
  return authenticatedRequest(`departments/${encodeURIComponent(id)}`, {
    method: "DELETE",
    csrf: true,
  })
}

export function updateUser(id, values) {
  return authenticatedRequest(`users/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: values,
    csrf: true,
  })
}
