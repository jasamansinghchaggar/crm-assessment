export function invitationTemplate({ inviteUrl }) {
  const subject = "You have been invited to the CRM"

  const text = [
    "You have been invited to join the CRM.",
    "",
    `Set up your account using this link: ${inviteUrl}`,
    "",
    "The link expires in 24 hours and can only be used once.",
    "If you were not expecting this invitation, you can ignore this email.",
  ].join("\n")

  const html = `
    <p>You have been invited to join the CRM.</p>
    <p><a href="${inviteUrl}">Set up your account</a></p>
    <p>The link expires in 24 hours and can only be used once.</p>
    <p>If you were not expecting this invitation, you can ignore this email.</p>
  `

  return { subject, text, html }
}
