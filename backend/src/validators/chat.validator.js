import { z } from "zod"
import { paginationSchema } from "@/validators/pagination.validator.js"

const id = z.string().trim().min(1).max(100)

export const conversationIdSchema = z.object({ id })
export const chatPaginationSchema = paginationSchema.strict()
export const chatParticipantQuerySchema = paginationSchema
  .extend({ q: z.string().trim().max(100).optional() })
  .strict()

export const createConversationSchema = z.strictObject({
  participantIds: z
    .array(id)
    .min(1)
    .max(19)
    .refine(
      (ids) => new Set(ids).size === ids.length,
      "Participant IDs must be unique"
    ),
})

export const sendMessageSchema = z.strictObject({
  body: z.string().trim().min(1).max(5000),
})

export const markConversationReadSchema = z.strictObject({ messageId: id })
