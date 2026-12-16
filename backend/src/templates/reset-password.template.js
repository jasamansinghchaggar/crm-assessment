export function resetPasswordTemplate({ resetUrl }) {
  const subject = "Reset your CRM password"

  const text = [
    "We received a request to reset your CRM password.",
    "",
    `Choose a new password using this link: ${resetUrl}`,
    "",
    "The link expires in 15 minutes and can only be used once.",
    "If you did not request a password reset, you can ignore this email.",
  ].join("\n")

  const html = `
    <p>We received a request to reset your CRM password.</p>
    <p><a href="${resetUrl}">Choose a new password</a></p>
    <p>The link expires in 15 minutes and can only be used once.</p>
    <p>If you did not request a password reset, you can ignore this email.</p>
  `

  return { subject, text, html }
}
