import { z } from "zod"
import { normalizeEmail } from "@/utils/email.js"

const MAX_PASSWORD_BYTES = 72

export const emailSchema = z
  .string()
  .trim()
  .pipe(z.email("Invalid email address"))
  .transform(normalizeEmail)

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters long")
  .refine((value) => Buffer.byteLength(value, "utf8") <= MAX_PASSWORD_BYTES, {
    message: "Password must not exceed 72 UTF-8 bytes",
  })
  .regex(/[A-Z]/, "Password must contain an uppercase letter")
  .regex(/[a-z]/, "Password must contain a lowercase letter")
  .regex(/[0-9]/, "Password must contain a number")
  .regex(/[^A-Za-z0-9]/, "Password must contain a special character")

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
  rememberMe: z.boolean().default(false),
})

export const registerSchema = z.object({
  token: z.string().min(1, "Invitation token is required"),
  name: z.string().trim().min(1).max(100).optional(),
  password: passwordSchema,
})

export const forgotPasswordSchema = z.object({
  email: emailSchema,
})

export const resetPasswordSchema = z.object({
  token: z.string().min(1, "Reset token is required"),
  password: passwordSchema,
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: passwordSchema,
  revokeOtherSessions: z.boolean().default(true),
})

export const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Name is required")
      .max(100, "Name must be at most 100 characters")
      .optional(),
    email: emailSchema.optional(),
  })
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one field must be provided",
  })
