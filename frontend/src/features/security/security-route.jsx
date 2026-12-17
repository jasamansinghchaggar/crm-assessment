import { lazy, Suspense } from "react"
import { Navigate } from "react-router"

const SecurityPage = lazy(() => import("@/features/security/security-page"))

export const securityPath = "/settings/security"

export function SecurityRoute({ user, dashboardPath, onSessionEnded }) {
  if (!user) return <Navigate to="/login" replace />

  return (
    <Suspense fallback={<p role="status">Loading account security…</p>}>
      <SecurityPage
        dashboardPath={dashboardPath}
        onSessionEnded={onSessionEnded}
      />
    </Suspense>
  )
}
