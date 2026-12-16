import { AppError } from "@/utils/app-error.js"
import { sendError } from "@/utils/api-response.js"

export function notFoundHandler(req, res) {
  sendError(res, {
    status: 404,
    message: `Route ${req.method} ${req.originalUrl} not found`,
    code: "NOT_FOUND",
  })
}

export function errorHandler(error, _req, res, next) {
  if (res.headersSent) return next(error)

  if (error instanceof AppError) {
    return sendError(res, {
      status: error.status,
      message: error.message,
      code: error.code,
      details: error.details,
    })
  }

  if (error.type === "entity.parse.failed") {
    return sendError(res, {
      status: 400,
      message: "Malformed JSON payload",
      code: "INVALID_JSON",
    })
  }

  console.error("Unhandled error:", error)

  return sendError(res, {
    status: 500,
    message: "Internal server error",
    code: "INTERNAL_ERROR",
  })
}
