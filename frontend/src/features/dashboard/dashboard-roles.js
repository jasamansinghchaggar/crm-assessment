const dashboardsByRole = new Map([
  ["ADMIN", { path: "/dashboard/admin", label: "Admin" }],
  [
    "SALES_MANAGER",
    { path: "/dashboard/sales-manager", label: "Sales Manager" },
  ],
  ["SALES_REP", { path: "/dashboard/sales-rep", label: "Sales Rep" }],
  ["VIEWER", { path: "/dashboard/viewer", label: "Viewer" }],
])

// Custom roles have no built-in dashboard URL, so they share /dashboard while
// keeping their own label. The four built-in URLs above stay unchanged.
const CUSTOM_DASHBOARD_PATH = "/dashboard"

export function getRoleDashboard(role) {
  if (typeof role === "string") return dashboardsByRole.get(role)
  if (!role) return undefined

  const builtIn = dashboardsByRole.get(role.name)
  if (builtIn) return builtIn
  if (role.systemKey === null) {
    return { path: CUSTOM_DASHBOARD_PATH, label: role.name || "Account" }
  }
  return undefined
}
