import dotenv from "dotenv";
import { z } from "zod";

const envFile =
    process.env.NODE_ENV === "production" ? ".env.prod" : ".env.local";

dotenv.config({ path: envFile });

const envSchema = z.object({
    NODE_ENV: z
        .enum(["development", "production", "test"])
        .default("development"),

    PORT: z.coerce.number().int().min(1).max(65535).default(5000),

    DATABASE_URL: z.url(),
});

export const env = envSchema.parse(process.env);
