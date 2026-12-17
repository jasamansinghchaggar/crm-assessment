import { z } from "zod"

const positiveInteger = (maximum) =>
  z
    .string()
    .regex(/^[1-9]\d*$/)
    .transform(Number)
    .pipe(z.number().int().max(maximum))

export const paginationSchema = z.object({
  page: positiveInteger(1_000_000)
    .optional()
    .transform((value) => value ?? 1),
  limit: positiveInteger(100)
    .optional()
    .transform((value) => value ?? 20),
})
