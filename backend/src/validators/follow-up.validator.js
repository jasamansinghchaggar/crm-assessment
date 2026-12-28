import { z } from "zod"
import { paginationSchema } from "@/validators/pagination.validator.js"

const id = z.string().min(1)
const dueAt = z.iso
  .datetime({ offset: true })
  .transform((value) => new Date(value))

export const followUpIdSchema = z.object({ id })
export const listFollowUpsSchema = paginationSchema
  .extend({
    leadId: id.optional(),
    mine: z.literal("true").optional(),
    status: z.enum(["OPEN", "UPCOMING", "OVERDUE", "COMPLETED"]).optional(),
  })
  .strict()
export const createFollowUpSchema = z.strictObject({
  leadId: id,
  title: z.string().trim().min(1).max(200),
  dueAt,
  responsibleUserId: id.optional(),
})
export const rescheduleFollowUpSchema = z.strictObject({ dueAt })
