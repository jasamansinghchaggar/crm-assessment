import { useLocation } from "react-router"

import { PageCard } from "@/components/layout/page-card"
import { LoginForm } from "@/features/auth/login-form"

const descriptions = new Map([
  [
    "registered",
    "Your account is ready. Sign in with your work email and new password.",
  ],
  ["passwordReset", "Your password was reset. Sign in with your new password."],
])

export function LoginPage({ onSignIn, onStartDemo, restoreError }) {
  const { state } = useLocation()
  const description =
    descriptions.get(state?.authNotice) ??
    "Use your work email to access the CRM."

  return (
    <PageCard title="Sign in" description={description}>
      <LoginForm onSignIn={onSignIn} onStartDemo={onStartDemo} restoreError={restoreError} />
    </PageCard>
  )
}
