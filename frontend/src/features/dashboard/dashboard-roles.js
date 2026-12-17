const dashboardsByRole = new Map([
  ["ADMIN", { path: "/dashboard/admin", label: "Admin" }],
  [
    "SALES_MANAGER",
    { path: "/dashboard/sales-manager", label: "Sales Manager" },
  ],
  ["SALES_REP", { path: "/dashboard/sales-rep", label: "Sales Rep" }],
  ["VIEWER", { path: "/dashboard/viewer", label: "Viewer" }],
])

export function getRoleDashboard(user) {
  return dashboardsByRole.get(user?.role?.name)
}
