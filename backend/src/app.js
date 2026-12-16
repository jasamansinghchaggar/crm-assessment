import cookieParser from "cookie-parser"
import cors from "cors"
import express from "express"
import helmet from "helmet"
import { env } from "@/config/env.js"
import { CSRF_HEADER } from "@/constants/auth.js"
import { verifyTrustedOrigin } from "@/middleware/csrf.js"
import { errorHandler, notFoundHandler } from "@/middleware/error.middleware.js"
import { globalRateLimiter } from "@/middleware/rate-limit.js"
import routes from "@/routes/index.js"

const app = express()

if (env.TRUST_PROXY > 0) app.set("trust proxy", env.TRUST_PROXY)

app.use(helmet())
app.use(
  cors({
    origin(origin, callback) {
      callback(null, !origin || origin === env.FRONTEND_ORIGIN)
    },
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", CSRF_HEADER],
  })
)
app.use(express.json())
app.use(cookieParser())

app.use("/api", globalRateLimiter, verifyTrustedOrigin, routes)
app.use(notFoundHandler)
app.use(errorHandler)

export default app
