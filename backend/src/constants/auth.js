const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

export const BCRYPT_COST = 12

export const RATE_LIMIT_WINDOW_MS = 15 * MINUTE
export const GLOBAL_RATE_LIMIT_MAX = 500
export const AUTH_RATE_LIMIT_MAX = 10

export const ACCESS_TOKEN_TTL_MS = 15 * MINUTE
export const SESSION_TTL_MS = 7 * DAY
export const REMEMBER_ME_SESSION_TTL_MS = 30 * DAY
export const INVITATION_TTL_MS = 24 * HOUR
export const PASSWORD_RESET_TTL_MS = 15 * MINUTE

export const JWT_ALGORITHM = "HS256"
export const JWT_ISSUER = "crm-api"
export const JWT_AUDIENCE = "crm-web"

export const ACCESS_COOKIE = "access_token"
export const REFRESH_COOKIE = "refresh_token"
export const CSRF_COOKIE = "csrf_token"
export const CSRF_HEADER = "x-csrf-token"

export const ACCESS_COOKIE_PATH = "/"
export const REFRESH_COOKIE_PATH = "/api/auth"
export const CSRF_COOKIE_PATH = "/"
