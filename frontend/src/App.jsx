import { Navigate, Route, Routes } from "react-router"

import { AppShell } from "@/components/layout/app-shell"
import { Spinner } from "@/components/ui/spinner"
import { ForgotPasswordPage } from "@/features/auth/forgot-password-page"
import { LoginPage } from "@/features/auth/login-page"
import { useAuthSession } from "@/features/auth/use-auth-session"
import { getRoleDashboard } from "@/features/dashboard/dashboard-roles"
import { DashboardRoute } from "@/features/dashboard/dashboard-route"

function App() {
  const { loading, user, error, signIn, signOut } = useAuthSession()
  const dashboard = getRoleDashboard(user)
  const home = user ? (dashboard?.path ?? "/dashboard") : "/login"

  return (
    <AppShell>
      {loading ? (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Spinner aria-hidden="true" /> Checking your session…
        </p>
      ) : (
        <Routes>
          <Route
            path="/login"
            element={
              user ? (
                <Navigate to={home} replace />
              ) : (
                <LoginPage onSignIn={signIn} restoreError={error} />
              )
            }
          />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route
            path="/dashboard/*"
            element={
              <DashboardRoute
                user={user}
                dashboard={dashboard}
                onSignOut={signOut}
              />
            }
          />
          <Route path="*" element={<Navigate to={home} replace />} />
        </Routes>
      )}
    </AppShell>
  )
}

export default App
