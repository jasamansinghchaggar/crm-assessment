import { getRoleDashboard } from "@/features/dashboard/dashboard-roles"

const statuses = new Map([
  ["ACCEPTED", { label: "Accepted", variant: "default" }],
  ["ACTIVE", { label: "Active", variant: "default" }],
  ["EXPIRED", { label: "Expired", variant: "outline" }],
  ["INACTIVE", { label: "Inactive", variant: "outline" }],
  ["PENDING", { label: "Pending", variant: "secondary" }],
  ["REVOKED", { label: "Revoked", variant: "outline" }],
  ["SUSPENDED", { label: "Suspended", variant: "destructive" }],
])

export function teamStatus(status) {
  return statuses.get(status) ?? { label: "Unknown", variant: "outline" }
}

export function roleLabel(role) {
  return getRoleDashboard(role.name)?.label ?? role.name
}
