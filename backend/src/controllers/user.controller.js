import { listUsers, updateUser } from "@/services/user.service.js"
import { sendSuccess } from "@/utils/api-response.js"

export async function listUsersHandler(req, res) {
  const data = await listUsers(req.validatedQuery)
  sendSuccess(res, { message: "Users retrieved", data })
}

export async function updateUserHandler(req, res) {
  const user = await updateUser(req.auth.user, req.params.id, req.body)
  sendSuccess(res, { message: "User updated", data: { user } })
}
