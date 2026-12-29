import { lazy, Suspense } from "react"
import { Navigate, Outlet, Route, Routes } from "react-router"

import { AppShell } from "@/components/layout/app-shell"
import { Spinner } from "@/components/ui/spinner"
import { ForgotPasswordPage } from "@/features/auth/forgot-password-page"
import { LoginPage } from "@/features/auth/login-page"
import { RegisterPage } from "@/features/auth/register-page"
import { ResetPasswordPage } from "@/features/auth/reset-password-page"
import { useAuthSession } from "@/features/auth/use-auth-session"
import { getRoleDashboard } from "@/features/dashboard/dashboard-roles"
import { profilePath } from "@/features/profile/profile-page"
import { securityPath } from "@/features/security/security-page"

const DashboardRoute = lazy(
  () => import("@/features/dashboard/dashboard-route")
)

function App() {
  const {
    loading,
    user,
    error,
    signIn,
    startDemo,
    switchDemoRole,
    signOut,
    resetPassword,
    clearSession,
    applyUser,
  } = useAuthSession()
  const dashboard = getRoleDashboard(user?.role)
  const home = user ? (dashboard?.path ?? "/dashboard") : "/login"

  if (loading) {
    return (
      <AppShell>
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Spinner aria-hidden="true" /> Checking your session…
        </p>
      </AppShell>
    )
  }

  return (
    <Routes>
      <Route
        element={
          <AppShell>
            <Outlet />
          </AppShell>
        }
      >
        <Route
          path="/login"
          element={
            user ? (
              <Navigate to={home} replace />
            ) : (
              <LoginPage
                onSignIn={signIn}
                onStartDemo={import.meta.env.VITE_APP_ENV === "staging" ? startDemo : undefined}
                restoreError={error}
              />
            )
          }
        />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route
          path="/register"
          element={<RegisterPage user={user} onSignOut={signOut} />}
        />
        <Route
          path="/reset-password"
          element={<ResetPasswordPage onReset={resetPassword} />}
        />
      </Route>
      <Route
        path={profilePath}
        element={
          <Suspense
            fallback={
              <AppShell>
                <p role="status">Loading dashboard…</p>
              </AppShell>
            }
          >
            <DashboardRoute
              key={user?.id}
              user={user}
              dashboard={dashboard}
              onSignOut={signOut}
              onSessionEnded={clearSession}
              onUserUpdated={applyUser}
              onSwitchDemoRole={switchDemoRole}
            />
          </Suspense>
        }
      />
      <Route
        path={securityPath}
        element={
          <Suspense
            fallback={
              <AppShell>
                <p role="status">Loading dashboard…</p>
              </AppShell>
            }
          >
            <DashboardRoute
              key={user?.id}
              user={user}
              dashboard={dashboard}
              onSignOut={signOut}
              onSessionEnded={clearSession}
              onUserUpdated={applyUser}
              onSwitchDemoRole={switchDemoRole}
            />
          </Suspense>
        }
      />
      <Route
        path="/dashboard/*"
        element={
          <Suspense
            fallback={
              <AppShell>
                <p role="status">Loading dashboard…</p>
              </AppShell>
            }
          >
            <DashboardRoute
              key={user?.id}
              user={user}
              dashboard={dashboard}
              onSignOut={signOut}
              onSessionEnded={clearSession}
              onUserUpdated={applyUser}
              onSwitchDemoRole={switchDemoRole}
            />
          </Suspense>
        }
      />
      <Route path="*" element={<Navigate to={home} replace />} />
    </Routes>
  )
}

export default App
