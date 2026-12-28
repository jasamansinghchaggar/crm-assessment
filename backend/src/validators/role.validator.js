import { z } from "zod"
import { PERMISSIONS } from "@/constants/permissions.js"
import { paginationSchema } from "@/validators/pagination.validator.js"

const emptyToNull = (value) =>
  typeof value === "string" && value.trim() === "" ? null : value

const roleName = z
  .string()
  .trim()
  .min(1, "Role name is required")
  .max(100, "Role name must be at most 100 characters")

const optionalDescription = z.preprocess(
  emptyToNull,
  z
    .string()
    .trim()
    .max(500, "Description must be at most 500 characters")
    .nullable()
    .optional()
)

const permissions = z
  .array(z.enum(PERMISSIONS.map(({ name }) => name)))
  .max(PERMISSIONS.length)
  .refine(
    (values) => new Set(values).size === values.length,
    "Specify each permission only once"
  )

export const createRoleSchema = z
  .object({
    name: roleName,
    description: optionalDescription,
    permissions: permissions.default([]),
  })
  .strict()

export const updateRoleSchema = z
  .object({
    name: roleName.optional(),
    description: optionalDescription,
    permissions: permissions.optional(),
  })
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one field must be provided",
  })

export const roleIdSchema = z.object({
  id: z.string().min(1, "Role id is required"),
})

export const listRolesSchema = paginationSchema
