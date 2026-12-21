import { authenticatedRequest } from "@/lib/auth"

export function loadManagedRoles(signal) {
  return authenticatedRequest("roles/management", { signal })
}

export function saveRole(id, body) {
  return authenticatedRequest(
    id ? `roles/${encodeURIComponent(id)}` : "roles",
    {
      method: id ? "PATCH" : "POST",
      body,
      csrf: true,
    }
  )
}

export function deleteRole(id) {
  return authenticatedRequest(`roles/${encodeURIComponent(id)}`, {
    method: "DELETE",
    csrf: true,
  })
}
