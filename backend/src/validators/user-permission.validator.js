import { z } from "zod"
import { PERMISSIONS } from "@/constants/permissions.js"

export const replaceUserPermissionsSchema = z.strictObject({
  overrides: z
    .array(
      z.strictObject({
        permission: z.enum(PERMISSIONS.map(({ name }) => name)),
        allowed: z.boolean(),
      })
    )
    .max(PERMISSIONS.length)
    .refine(
      (overrides) =>
        new Set(overrides.map(({ permission }) => permission)).size ===
        overrides.length,
      "Specify each permission only once"
    ),
})
