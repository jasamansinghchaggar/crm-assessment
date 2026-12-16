import { z } from "zod"

export const sessionIdSchema = z.object({
  id: z.string().min(1, "Session id is required"),
})
