import { env } from "@/config/env.js"
import {
  ACCESS_COOKIE,
  ACCESS_COOKIE_PATH,
  ACCESS_TOKEN_TTL_MS,
  CSRF_COOKIE,
  CSRF_COOKIE_PATH,
  REFRESH_COOKIE,
  REFRESH_COOKIE_PATH,
} from "@/constants/auth.js"
import { generateOpaqueToken } from "@/utils/token.js"

function baseOptions() {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: env.COOKIE_SAMESITE,
    domain: env.COOKIE_DOMAIN,
  }
}

export function setAuthCookies(
  res,
  { accessToken, refreshToken, csrfToken, refreshMaxAge }
) {
  const options = baseOptions()

  res.cookie(ACCESS_COOKIE, accessToken, {
    ...options,
    path: ACCESS_COOKIE_PATH,
    maxAge: ACCESS_TOKEN_TTL_MS,
  })

  res.cookie(REFRESH_COOKIE, refreshToken, {
    ...options,
    path: REFRESH_COOKIE_PATH,
    maxAge: refreshMaxAge,
  })

  res.cookie(CSRF_COOKIE, csrfToken, {
    ...options,
    httpOnly: false,
    path: CSRF_COOKIE_PATH,
    maxAge: refreshMaxAge,
  })
}

export function currentCsrfToken(req) {
  return req.cookies?.[CSRF_COOKIE] ?? generateOpaqueToken()
}

export function clearAuthCookies(res) {
  const options = baseOptions()

  res.clearCookie(ACCESS_COOKIE, { ...options, path: ACCESS_COOKIE_PATH })
  res.clearCookie(REFRESH_COOKIE, { ...options, path: REFRESH_COOKIE_PATH })
  res.clearCookie(CSRF_COOKIE, {
    ...options,
    httpOnly: false,
    path: CSRF_COOKIE_PATH,
  })
}
