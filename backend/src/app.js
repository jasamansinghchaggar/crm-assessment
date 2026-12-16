import cookieParser from "cookie-parser"
import express from "express"
import helmet from "helmet"
import routes from "@/routes/index.js"
import { errorHandler, notFoundHandler } from "@/middleware/error.middleware.js"

const app = express()

app.use(helmet())
app.use(express.json())
app.use(cookieParser())

app.use("/api", routes)
app.use(notFoundHandler)
app.use(errorHandler)

export default app
