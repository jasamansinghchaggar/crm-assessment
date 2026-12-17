import { listUsers } from "@/services/user.service.js"
import { sendSuccess } from "@/utils/api-response.js"

export async function listUsersHandler(req, res) {
  const data = await listUsers(req.validatedQuery)
  sendSuccess(res, { message: "Users retrieved", data })
}
