import {
  createManagedRole,
  deleteManagedRole,
  listAssignableRoles,
  listManagedRoles,
  updateManagedRole,
} from "@/services/role.service.js"
import { sendSuccess } from "@/utils/api-response.js"

export async function listRolesHandler(req, res) {
  const roles = await listAssignableRoles(req.auth.user.permissions)
  sendSuccess(res, { message: "Roles retrieved", data: { roles } })
}

export async function listManagedRolesHandler(req, res) {
  const data = await listManagedRoles(req.auth.user)
  sendSuccess(res, { message: "Role management data retrieved", data })
}

export async function createRoleHandler(req, res) {
  const role = await createManagedRole(req.auth.user, req.body)
  sendSuccess(res, { status: 201, message: "Role created", data: { role } })
}

export async function updateRoleHandler(req, res) {
  const role = await updateManagedRole(req.auth.user, req.params.id, req.body)
  sendSuccess(res, { message: "Role updated", data: { role } })
}

export async function deleteRoleHandler(req, res) {
  const data = await deleteManagedRole(req.auth.user, req.params.id)
  sendSuccess(res, { message: "Role deleted", data })
}
