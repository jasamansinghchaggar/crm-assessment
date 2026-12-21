import { z } from "zod"

import { PERMISSIONS } from "@/constants/permissions.js"

const permissions = z
  .array(z.enum(PERMISSIONS.map(({ name }) => name)))
  .max(PERMISSIONS.length)
  .refine(
    (names) => new Set(names).size === names.length,
    "Use each permission only once"
  )

export const createRoleSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .regex(
      /^[A-Z][A-Z0-9_]*$/,
      "Use uppercase letters, numbers, and underscores"
    ),
  description: z.string().trim().max(250).nullable().optional(),
  permissions,
})

export const updateRoleSchema = createRoleSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, "Provide at least one field")

export const roleIdSchema = z.strictObject({ id: z.string().min(1) })
