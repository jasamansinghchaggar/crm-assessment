import { z } from "zod"

const emptyToNull = (value) =>
  typeof value === "string" && value.trim() === "" ? null : value

export const updateUserSchema = z
  .object({
    name: z.preprocess(
      emptyToNull,
      z
        .string()
        .trim()
        .max(100, "Name must be at most 100 characters")
        .nullable()
        .optional()
    ),
    departmentId: z.preprocess(
      emptyToNull,
      z.string().trim().min(1).nullable().optional()
    ),
    roleId: z.string().trim().min(1).optional(),
    status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED"]).optional(),
  })
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one field must be provided",
  })

export const userIdSchema = z.object({
  id: z.string().min(1, "User id is required"),
})
