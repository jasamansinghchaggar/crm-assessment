import { AppError } from "@/utils/app-error.js"

function toField(issue, fallback) {
  return issue.path.length > 0 ? issue.path.join(".") : fallback
}

export function validate({ body, query, params } = {}) {
  return (req, _res, next) => {
    const details = []

    if (body) {
      const result = body.safeParse(req.body)

      if (result.success) req.body = result.data
      else {
        details.push(
          ...result.error.issues.map((issue) => ({
            field: toField(issue, "body"),
            message: issue.message,
          }))
        )
      }
    }

    if (query) {
      const result = query.safeParse(req.query)

      if (result.success) req.validatedQuery = result.data
      else {
        details.push(
          ...result.error.issues.map((issue) => ({
            field: toField(issue, "query"),
            message: issue.message,
          }))
        )
      }
    }

    if (params) {
      const result = params.safeParse(req.params)

      if (result.success) req.params = result.data
      else {
        details.push(
          ...result.error.issues.map((issue) => ({
            field: toField(issue, "params"),
            message: issue.message,
          }))
        )
      }
    }

    if (details.length > 0) {
      throw new AppError("Validation failed", {
        status: 422,
        code: "VALIDATION_ERROR",
        details,
      })
    }

    next()
  }
}
