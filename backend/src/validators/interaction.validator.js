import { z } from "zod"
import { INTERACTION_TYPES } from "@/constants/lead.js"
import { paginationSchema } from "@/validators/pagination.validator.js"

export const listInteractionsSchema = paginationSchema.strict()

export const createInteractionSchema = z.strictObject({
  type: z.enum(INTERACTION_TYPES),
  description: z
    .string()
    .trim()
    .min(1, "Description is required")
    .max(5000, "Description must be at most 5000 characters"),
  occurredAt: z.iso
    .datetime({ offset: true })
    .transform((value) => new Date(value)),
})
