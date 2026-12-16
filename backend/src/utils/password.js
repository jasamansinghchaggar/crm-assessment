import bcrypt from "bcrypt"
import { BCRYPT_COST } from "@/constants/auth.js"

export function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_COST)
}

export function verifyPassword(password, passwordHash) {
  if (!passwordHash) return Promise.resolve(false)

  return bcrypt.compare(password, passwordHash)
}
