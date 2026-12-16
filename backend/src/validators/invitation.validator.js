import { z } from "zod"
import { emailSchema } from "@/validators/auth.validator.js"

export const createInvitationSchema = z.object({
  email: emailSchema,
  roleId: z.string().min(1, "Role is required"),
})

export const verifyInvitationSchema = z.object({
  token: z.string().min(1, "Invitation token is required"),
})

export const invitationIdSchema = z.object({
  id: z.string().min(1, "Invitation id is required"),
})
