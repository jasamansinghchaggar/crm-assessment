import { env } from "@/config/env.js"
import { resend } from "@/config/resend.js"
import { invitationTemplate } from "@/templates/invitation.template.js"
import { resetPasswordTemplate } from "@/templates/reset-password.template.js"
import { AppError } from "@/utils/app-error.js"

function appLink(path, token) {
  const url = new URL(path, env.APP_URL)
  url.searchParams.set("token", token)
  return url.toString()
}

async function sendEmail({ to, subject, html, text }) {
  if (env.APP_ENV === "staging") return

  if (!resend) {
    throw new AppError("Email delivery is not configured", {
      status: 503,
      code: "EMAIL_NOT_CONFIGURED",
    })
  }

  const { error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to,
    subject,
    html,
    text,
  })

  if (error) {
    console.error("Email delivery failed:", error.name)
    throw new AppError("Email could not be sent", {
      status: 502,
      code: "EMAIL_DELIVERY_FAILED",
    })
  }
}

export function sendInvitationEmail({ to, token }) {
  const template = invitationTemplate({
    inviteUrl: appLink("/register", token),
  })

  return sendEmail({ to, ...template })
}

export function sendPasswordResetEmail({ to, token }) {
  const template = resetPasswordTemplate({
    resetUrl: appLink("/reset-password", token),
  })

  return sendEmail({ to, ...template })
}
