import {
  createDepartment,
  deleteDepartment,
  listDepartments,
  updateDepartment,
} from "@/services/department.service.js"
import { sendSuccess } from "@/utils/api-response.js"

export async function listDepartmentsHandler(req, res) {
  const data = await listDepartments(req.validatedQuery)
  sendSuccess(res, { message: "Departments retrieved", data })
}

export async function createDepartmentHandler(req, res) {
  const department = await createDepartment(req.body)
  sendSuccess(res, {
    status: 201,
    message: "Department created",
    data: { department },
  })
}

export async function updateDepartmentHandler(req, res) {
  const department = await updateDepartment(req.params.id, req.body)
  sendSuccess(res, { message: "Department updated", data: { department } })
}

export async function deleteDepartmentHandler(req, res) {
  const department = await deleteDepartment(req.params.id)
  sendSuccess(res, { message: "Department deleted", data: { department } })
}
