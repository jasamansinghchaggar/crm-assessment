import { prisma } from "@/config/prisma.js"
import { AppError } from "@/utils/app-error.js"

const departmentSelect = {
  id: true,
  name: true,
  description: true,
  createdAt: true,
  updatedAt: true,
  users: {
    where: { deletedAt: null },
    orderBy: [{ name: "asc" }, { email: "asc" }],
    select: { id: true, name: true, email: true },
  },
  _count: { select: { users: { where: { deletedAt: null } } } },
}

function notFound() {
  return new AppError("Department not found", {
    status: 404,
    code: "DEPARTMENT_NOT_FOUND",
  })
}

function duplicateName() {
  return new AppError("A department with this name already exists", {
    status: 409,
    code: "DEPARTMENT_ALREADY_EXISTS",
  })
}

function presentDepartment(department) {
  const { _count, users = [], ...fields } = department
  return {
    ...fields,
    memberCount: _count.users,
    members: users.map(({ id, name, email }) => ({ id, name, email })),
  }
}

async function assertNameAvailable(name, excludeId, db = prisma) {
  const existing = await db.department.findFirst({
    where: {
      name: { equals: name, mode: "insensitive" },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true },
  })

  if (existing) throw duplicateName()
}

function rethrowUniqueName(error) {
  if (error?.code === "P2002") throw duplicateName()
  throw error
}

export async function listDepartments({ page, limit }) {
  const rows = await prisma.department.findMany({
    orderBy: [{ name: "asc" }, { id: "asc" }],
    skip: (page - 1) * limit,
    take: limit + 1,
    select: departmentSelect,
  })

  return {
    departments: rows.slice(0, limit).map(presentDepartment),
    hasMore: rows.length > limit,
  }
}

export async function createDepartment({ name, description = null }) {
  await assertNameAvailable(name)

  try {
    const department = await prisma.department.create({
      data: { name, description },
      select: departmentSelect,
    })
    return presentDepartment(department)
  } catch (error) {
    rethrowUniqueName(error)
  }
}

export async function updateDepartment(id, input) {
  const existing = await prisma.department.findUnique({
    where: { id },
    select: { id: true },
  })

  if (!existing) throw notFound()
  if (input.name !== undefined) await assertNameAvailable(input.name, id)

  try {
    const department = await prisma.department.update({
      where: { id },
      data: input,
      select: departmentSelect,
    })
    return presentDepartment(department)
  } catch (error) {
    rethrowUniqueName(error)
  }
}

export async function deleteDepartment(id) {
  const existing = await prisma.department.findUnique({
    where: { id },
    select: { id: true },
  })

  if (!existing) throw notFound()

  await prisma.department.delete({ where: { id } })
  return { id }
}
