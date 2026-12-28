import { z } from "zod"

export const dashboardFollowUpsQuerySchema = z.strictObject({})

const monthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Month must be a valid YYYY-MM value")

export const dashboardSummaryQuerySchema = z
  .object({
    period: monthSchema.optional(),
    from: monthSchema.optional(),
    to: monthSchema.optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if ((value.from && !value.to) || (!value.from && value.to)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [value.from ? "to" : "from"],
        message: "Both from and to are required when filtering by a range",
      })
    }

    if (value.period && (value.from || value.to)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["period"],
        message: "Use either period or from/to, not both",
      })
    }

    if (value.from && value.to && value.from > value.to) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["to"],
        message: "to must be the same as or after from",
      })
    }
  })
