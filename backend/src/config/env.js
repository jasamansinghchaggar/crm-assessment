import dotenv from "dotenv"
import { z } from "zod"

const envFile =
  process.env.NODE_ENV === "production" ? ".env.prod" : ".env.local"

dotenv.config({ path: envFile })

if (process.env.NODE_ENV === "test" && process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL
}

function optionalString() {
  return z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().min(1).optional()
  )
}

function optionalUrl() {
  return z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.url().optional()
  )
}

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),

    PORT: z.coerce.number().int().min(1).max(65535).default(8000),

    DATABASE_URL: z.url(),
    APP_ENV: z.enum(["standard", "staging"]).default("standard"),

    JWT_SECRET: z
      .string()
      .min(32, "JWT_SECRET must be at least 32 characters long"),

    FRONTEND_ORIGIN: z.url().default("http://localhost:5173"),
    APP_URL: z.url().default("http://localhost:5173"),

    RESEND_API_KEY: optionalString(),
    EMAIL_FROM: z.string().min(1).default("CRM <no-reply@example.com>"),

    ADMIN_NAME: optionalString(),
    ADMIN_EMAIL: z.preprocess(
      (value) => (value === "" ? undefined : value),
      z.email().optional()
    ),
    ADMIN_PASSWORD: optionalString(),

    TEST_DATABASE_URL: optionalUrl(),

    COOKIE_DOMAIN: optionalString(),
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

    if (value.COOKIE_SAMESITE === "none" && value.NODE_ENV !== "production") {
      ctx.addIssue({
        code: "custom",
        path: ["COOKIE_SAMESITE"],
        message: "SameSite=None cookies require a production HTTPS environment",
      })
    }

    if (value.APP_ENV === "staging" && value.NODE_ENV !== "test") {
      const database = URL.canParse(value.DATABASE_URL)
        ? new URL(value.DATABASE_URL).pathname
        : null
      if (database !== "/crm_demo") {
        ctx.addIssue({
          code: "custom",
          path: ["DATABASE_URL"],
          message: "Staging must use the crm_demo database",
        })
      }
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

    if (value.APP_ENV !== "staging" && !value.RESEND_API_KEY) {
      ctx.addIssue({
        code: "custom",
        path: ["RESEND_API_KEY"],
        message: "RESEND_API_KEY is required in production",
      })
    }
  })

export const env = envSchema.parse(process.env)
