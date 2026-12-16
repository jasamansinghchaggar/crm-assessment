import { AppError } from "@/utils/app-error.js"

export function authorize(...requiredPermissions) {
  return (req, _res, next) => {
    const permissions = new Set(req.auth?.user?.permissions)

    const allowed = requiredPermissions.every((permission) =>
      permissions.has(permission)
    )

    if (!allowed) {
      throw new AppError("You do not have permission to perform this action", {
        status: 403,
        code: "FORBIDDEN",
      })
    }

    next()
  }
}
