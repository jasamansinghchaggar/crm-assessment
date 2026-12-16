export function sendSuccess(res, { status = 200, message, data = {} }) {
  return res.status(status).json({ success: true, message, data })
}

export function sendError(res, { status, message, code, details }) {
  const error = { code }

  if (details) error.details = details

  return res.status(status).json({ success: false, message, error })
}
