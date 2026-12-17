import { PageCard } from "@/components/layout/page-card"
import { LoginForm } from "@/features/auth/login-form"

export function LoginPage({ onSignIn, restoreError }) {
  return (
    <PageCard
      title="Sign in"
      description="Use your work email to access the CRM."
    >
      <LoginForm onSignIn={onSignIn} restoreError={restoreError} />
    </PageCard>
  )
}
