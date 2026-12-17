import { z } from "zod"

export const emailSchema = z
  .string()
  .trim()
  .pipe(z.email("Enter a valid email address."))

export const newPasswordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .refine((value) => new TextEncoder().encode(value).length <= 72, {
    message: "Use no more than 72 UTF-8 bytes.",
  })
  .regex(/[A-Z]/, "Add an uppercase letter.")
  .regex(/[a-z]/, "Add a lowercase letter.")
  .regex(/[0-9]/, "Add a number.")
  .regex(/[^A-Za-z0-9]/, "Add a special character.")

export const passwordConfirmationSchema = z
  .string()
  .min(1, "Confirm your password.")

const passwordsMatch = ({ password, confirmation }) => password === confirmation
export const passwordMismatchError = {
  path: ["confirmation"],
  message: "Passwords must match.",
}

const passwordFields = {
  password: newPasswordSchema,
  confirmation: passwordConfirmationSchema,
}

export const resetPasswordSchema = z
  .object(passwordFields)
  .refine(passwordsMatch, passwordMismatchError)

export const registerSchema = z
  .object({
    ...passwordFields,
    name: z.string().trim().max(100, "Use 100 characters or fewer."),
  })
  .refine(passwordsMatch, passwordMismatchError)

export function readLinkToken(params) {
  const tokens = params.getAll("token")
  // CRM links contain one unpadded base64url token generated from 48 bytes.
  if (tokens.length !== 1 || !/^[A-Za-z0-9_-]{64}$/.test(tokens[0])) return null
  return tokens[0]
}

export function showSubmitError(error, { fields, setError, setFocus }) {
  const fieldErrors =
    error.status === 422 && Array.isArray(error.details)
      ? error.details.filter(
          (detail) =>
            fields.includes(detail?.field) && typeof detail.message === "string"
        )
      : []

  if (fieldErrors.length) {
    for (const { field, message } of fieldErrors) setError(field, { message })
    setFocus(fieldErrors[0].field)
    return
  }

  setError("root", { message: error.message })
}
