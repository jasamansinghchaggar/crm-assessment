import { listUsers, updateUser } from "@/services/user.service.js"
import {
  getIndividualPermissions,
  replaceIndividualPermissions,
} from "@/services/user-permission.service.js"
import { sendSuccess } from "@/utils/api-response.js"

export async function listUsersHandler(req, res) {
  const data = await listUsers(req.validatedQuery)
  sendSuccess(res, { message: "Users retrieved", data })
}

export async function updateUserHandler(req, res) {
  const user = await updateUser(req.auth.user, req.params.id, req.body)
  sendSuccess(res, { message: "User updated", data: { user } })
}

export async function getUserPermissionsHandler(req, res) {
  const data = await getIndividualPermissions(req.auth.user.id, req.params.id)
  sendSuccess(res, { message: "User permissions retrieved", data })
}

export async function replaceUserPermissionsHandler(req, res) {
  const data = await replaceIndividualPermissions(
    req.auth.user.id,
    req.params.id,
    req.body.overrides
  )
  sendSuccess(res, { message: "User permissions updated", data })
}
