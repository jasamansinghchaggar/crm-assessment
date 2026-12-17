import { Navigate, useLocation } from "react-router"

import { DashboardPage } from "@/features/dashboard/dashboard-page"

export function DashboardRoute({ user, dashboard, onSignOut }) {
  const { pathname } = useLocation()

  if (!user) return <Navigate to="/login" replace />
  if (dashboard && pathname !== dashboard.path) {
    return <Navigate to={dashboard.path} replace />
  }

  return (
    <DashboardPage user={user} dashboard={dashboard} onSignOut={onSignOut} />
  )
}
