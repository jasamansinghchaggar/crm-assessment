import { z } from "zod"

import { authenticatedRequest } from "@/lib/auth"

const pageSchema = z.number().int().min(1).max(1_000_000)

export function loadAssignableRoles(signal) {
  return authenticatedRequest("invitations/roles", { signal })
}

export function loadRoleDirectory(signal, page = 1) {
  return authenticatedRequest(
    `roles?page=${pageSchema.parse(page)}&limit=100`,
    { signal }
  )
}

export function loadPermissionCatalog(signal) {
  return authenticatedRequest("roles/permissions", { signal })
}

export function createRole(values) {
  return authenticatedRequest("roles", {
    method: "POST",
    body: values,
    csrf: true,
  })
}

export function updateRole(id, values) {
  return authenticatedRequest(`roles/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: values,
    csrf: true,
  })
}

export function deleteRole(id) {
  return authenticatedRequest(`roles/${encodeURIComponent(id)}`, {
    method: "DELETE",
    csrf: true,
  })
}

export async function loadUserEditOptions(signal) {
  const [{ roles }, { departments }] = await Promise.all([
    loadAssignableRoles(signal),
    loadDepartments(signal, 1),
  ])
  return { roles, departments }
}

export async function loadDepartments(signal, page = 1) {
  return authenticatedRequest(
    `departments?page=${pageSchema.parse(page)}&limit=100`,
    { signal }
  )
}

export async function loadInvitations(signal, page = 1) {
  return authenticatedRequest(`invitations?page=${pageSchema.parse(page)}`, {
    signal,
  })
}

export async function loadTeam(signal, page = 1) {
  return authenticatedRequest(`users?page=${pageSchema.parse(page)}`, {
    signal,
  })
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

export function revokeInvitation(id) {
  return authenticatedRequest(`invitations/${encodeURIComponent(id)}/revoke`, {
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
