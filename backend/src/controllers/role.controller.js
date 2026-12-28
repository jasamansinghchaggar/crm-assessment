import { PERMISSIONS } from "@/constants/permissions.js"
import {
  createRole,
  deleteRole,
  getRole,
  listRoles,
  updateRole,
} from "@/services/role.service.js"
import { sendSuccess } from "@/utils/api-response.js"

export async function listRolesHandler(req, res) {
  const data = await listRoles(req.validatedQuery)
  sendSuccess(res, { message: "Roles retrieved", data })
}

export async function listRolePermissionsHandler(_req, res) {
  sendSuccess(res, {
    message: "Role permissions retrieved",
    data: { permissions: PERMISSIONS },
  })
}

export async function getRoleHandler(req, res) {
  const role = await getRole(req.params.id)
  sendSuccess(res, { message: "Role retrieved", data: { role } })
}

export async function createRoleHandler(req, res) {
  const role = await createRole(req.auth.user, req.body)
  sendSuccess(res, {
    status: 201,
    message: "Role created",
    data: { role },
  })
}

export async function updateRoleHandler(req, res) {
  const role = await updateRole(req.auth.user, req.params.id, req.body)
  sendSuccess(res, { message: "Role updated", data: { role } })
}

export async function deleteRoleHandler(req, res) {
  const role = await deleteRole(req.auth.user, req.params.id)
  sendSuccess(res, { message: "Role deleted", data: { role } })
}
