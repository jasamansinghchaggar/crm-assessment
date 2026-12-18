import { z } from "zod"
import { LEAD_SORT_FIELDS, PIPELINE_STAGES } from "@/constants/lead.js"
import { emailSchema } from "@/validators/auth.validator.js"
import { paginationSchema } from "@/validators/pagination.validator.js"

const emptyToNull = (value) =>
  typeof value === "string" && value.trim() === "" ? null : value

const emptyToUndefined = (value) =>
  typeof value === "string" && value.trim() === "" ? undefined : value

function optionalText(max, label) {
  return z.preprocess(
    emptyToNull,
    z
      .string()
      .trim()
      .max(max, `${label} must be at most ${max} characters`)
      .nullable()
      .optional()
  )
}

const optionalEmail = z.preprocess(
  emptyToNull,
  emailSchema.nullable().optional()
)

const optionalPhone = z.preprocess(
  emptyToNull,
  z
    .string()
    .trim()
    .min(5, "Phone number is too short")
    .max(30, "Phone number must be at most 30 characters")
    .regex(/^[+0-9().\-\s]+$/, "Invalid phone number")
    .nullable()
    .optional()
)

const optionalValue = z.preprocess(
  emptyToNull,
  z
    .union([
      z.number().finite().nonnegative().max(999_999_999_999.99),
      z
        .string()
        .trim()
        .regex(
          /^\d{1,12}(\.\d{1,2})?$/,
          "Value must be a positive amount with up to 2 decimal places"
        )
        .transform(Number),
    ])
    .nullable()
    .optional()
)

const leadFields = {
  contactName: z
    .string()
    .trim()
    .min(1, "Contact name is required")
    .max(120, "Contact name must be at most 120 characters"),
  email: optionalEmail,
  phone: optionalPhone,
  company: optionalText(160, "Company"),
  jobTitle: optionalText(120, "Job title"),
  source: optionalText(80, "Source"),
  value: optionalValue,
  notes: optionalText(5000, "Notes"),
}

function hasContactMethod(lead) {
  return Boolean(lead.email || lead.phone)
}

export const createLeadSchema = z
  .object({
    ...leadFields,
    assignedToId: z.string().trim().min(1).optional(),
  })
  .strict()
  .refine(hasContactMethod, {
    message: "Provide an email address or phone number",
    path: ["email"],
  })

export const updateLeadSchema = z
  .object(leadFields)
  .partial()
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one field must be provided",
  })

export const leadIdSchema = z.object({
  id: z.string().min(1, "Lead id is required"),
})

export const assignLeadSchema = z
  .object({
    assignedToId: z.string().trim().min(1, "Assignee is required"),
  })
  .strict()

export const changeLeadStageSchema = z
  .object({
    stage: z.enum(PIPELINE_STAGES),
  })
  .strict()

export const listLeadsSchema = paginationSchema
  .extend({
    q: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .trim()
        .min(1, "Search must not be empty")
        .max(120, "Search must be at most 120 characters")
        .optional()
    ),
    stage: z.preprocess(emptyToUndefined, z.enum(PIPELINE_STAGES).optional()),
    source: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .trim()
        .min(1)
        .max(80, "Source must be at most 80 characters")
        .optional()
    ),
    assignedToId: z.preprocess(
      emptyToUndefined,
      z.string().trim().min(1).optional()
    ),
    unassigned: z.preprocess(
      emptyToUndefined,
      z
        .enum(["true", "false"])
        .transform((value) => value === "true")
        .optional()
    ),
    sort: z.preprocess(
      emptyToUndefined,
      z.enum(LEAD_SORT_FIELDS).default("createdAt")
    ),
    order: z.preprocess(
      emptyToUndefined,
      z.enum(["asc", "desc"]).default("desc")
    ),
  })
  .refine((data) => !(data.assignedToId && data.unassigned === true), {
    message: "Cannot filter by both assignee and unassigned leads",
    path: ["unassigned"],
  })
