import { z } from "zod"

export const dashboardSummaryQuerySchema = z
  .object({
    period: z
      .string()
      .regex(
        /^\d{4}-(0[1-9]|1[0-2])$/,
        "Period must be a valid month in YYYY-MM format"
      )
      .optional(),
  })
  .strict()
