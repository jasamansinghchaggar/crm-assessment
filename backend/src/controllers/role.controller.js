import { listAssignableRoles } from "@/services/role.service.js"
import { sendSuccess } from "@/utils/api-response.js"

export async function listRolesHandler(req, res) {
  const roles = await listAssignableRoles(req.auth.user.permissions)
  sendSuccess(res, { message: "Roles retrieved", data: { roles } })
}
