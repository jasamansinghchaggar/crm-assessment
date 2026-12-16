import dotenv from "dotenv"
import { z } from "zod"

const envFile =
  process.env.NODE_ENV === "production" ? ".env.prod" : ".env.local"

dotenv.config({ path: envFile })

if (process.env.NODE_ENV === "test" && process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL
}

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),

    PORT: z.coerce.number().int().min(1).max(65535).default(8000),

    DATABASE_URL: z.url(),

    JWT_SECRET: z
      .string()
      .min(32, "JWT_SECRET must be at least 32 characters long"),

    FRONTEND_ORIGIN: z.url().default("http://localhost:5173"),
    APP_URL: z.url().default("http://localhost:5173"),

    RESEND_API_KEY: z.string().min(1).optional(),
    EMAIL_FROM: z.string().min(1).default("CRM <no-reply@example.com>"),

    ADMIN_NAME: z.string().min(1).optional(),
    ADMIN_EMAIL: z.email().optional(),
    ADMIN_PASSWORD: z.string().min(1).optional(),

    TEST_DATABASE_URL: z.url().optional(),

    COOKIE_DOMAIN: z.string().min(1).optional(),
    COOKIE_SAMESITE: z.enum(["lax", "strict", "none"]).default("lax"),

    TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
  })
  .superRefine((value, ctx) => {
    if (value.NODE_ENV === "test" && !value.TEST_DATABASE_URL) {
      ctx.addIssue({
        code: "custom",
        path: ["TEST_DATABASE_URL"],
        message: "TEST_DATABASE_URL is required when running tests",
      })
    }

    if (value.NODE_ENV !== "production") return

    for (const key of ["FRONTEND_ORIGIN", "APP_URL"]) {
      if (!value[key].startsWith("https://")) {
        ctx.addIssue({
          code: "custom",
          path: [key],
          message: `${key} must use HTTPS in production`,
        })
      }
    }

    if (!value.RESEND_API_KEY) {
      ctx.addIssue({
        code: "custom",
        path: ["RESEND_API_KEY"],
        message: "RESEND_API_KEY is required in production",
      })
    }
  })

export const env = envSchema.parse(process.env)

export const isProduction = env.NODE_ENV === "production"
