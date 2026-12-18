import { z } from "zod"
import { paginationSchema } from "@/validators/pagination.validator.js"

const emptyToNull = (value) =>
  typeof value === "string" && value.trim() === "" ? null : value

const optionalDescription = z.preprocess(
  emptyToNull,
  z
    .string()
    .trim()
    .max(500, "Description must be at most 500 characters")
    .nullable()
    .optional()
)

export const createDepartmentSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Department name is required")
      .max(100, "Department name must be at most 100 characters"),
    description: optionalDescription,
  })
  .strict()

export const updateDepartmentSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Department name is required")
      .max(100, "Department name must be at most 100 characters")
      .optional(),
    description: optionalDescription,
  })
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one field must be provided",
  })

export const departmentIdSchema = z.object({
  id: z.string().min(1, "Department id is required"),
})

export const listDepartmentsSchema = paginationSchema
