import {
  IconBuilding,
  IconLayoutDashboard,
  IconMailPlus,
  IconShieldCog,
  IconShieldLock,
  IconUserCircle,
  IconUserSearch,
  IconUsers,
} from "@tabler/icons-react"
import { matchPath, Navigate, useLocation } from "react-router"

import { DashboardLayout } from "@/features/dashboard/dashboard-layout"
import { DashboardOverview } from "@/features/dashboard/dashboard-overview"
import { LeadDetail } from "@/features/leads/lead-detail"
import { LeadsList } from "@/features/leads/leads-list"
import { ProfilePage, profilePath } from "@/features/profile/profile-page"
import SecurityPage, { securityPath } from "@/features/security/security-page"
import { DepartmentManager } from "@/features/team/department-manager"
import { InvitationsPanel } from "@/features/team/invitations-panel"
import { RolesManager } from "@/features/team/roles-manager"
import { TeamDirectory } from "@/features/team/team-directory"

const WORKSPACE = "Workspace"
const ACCOUNT = "Account"

export default function DashboardRoute({
  user,
  dashboard,
  onSignOut,
  onSessionEnded,
  onUserUpdated,
}) {
  const { pathname } = useLocation()

  if (!user) return <Navigate to="/login" replace />

  const home = dashboard?.path ?? "/dashboard"
  const permissions = user.permissions ?? []
  const links = [
    {
      path: home,
      label: "Overview",
      icon: IconLayoutDashboard,
      group: WORKSPACE,
    },
    ...(permissions.includes("leads:read")
      ? [
          {
            path: `${home}/leads`,
            label: "Leads",
            icon: IconUserSearch,
            group: WORKSPACE,
            description: "Track new contacts through the pipeline.",
            Component: LeadsList,
          },
        ]
      : []),
    ...(permissions.includes("users:invite")
      ? [
          {
            path: `${home}/invitations`,
            label: "Invitations",
            icon: IconMailPlus,
            group: WORKSPACE,
            description:
              "Send an invitation, review its status, or resend a link.",
            Component: InvitationsPanel,
          },
        ]
      : []),
    ...(permissions.includes("users:read")
      ? [
          {
            path: `${home}/team`,
            label: "Team directory",
            icon: IconUsers,
            group: WORKSPACE,
            description: "Browse CRM team members, departments, and roles.",
            Component: TeamDirectory,
          },
        ]
      : []),
    ...(permissions.includes("departments:read")
      ? [
          {
            path: `${home}/departments`,
            label: "Departments",
            icon: IconBuilding,
            group: WORKSPACE,
            description:
              "Create departments and keep team membership organized.",
            Component: DepartmentManager,
          },
        ]
      : []),
    ...(permissions.includes("roles:read")
      ? [
          {
            path: `${home}/roles`,
            label: "Roles & permissions",
            icon: IconShieldCog,
            group: WORKSPACE,
            description: "Configure access to individual CRM actions.",
            Component: RolesManager,
          },
        ]
      : []),
    {
      path: profilePath,
      label: "Profile",
      icon: IconUserCircle,
      group: ACCOUNT,
      description: "Update the name shown across the CRM.",
      Component: ProfilePage,
    },
    {
      path: securityPath,
      label: "Account security",
      icon: IconShieldLock,
      group: ACCOUNT,
      description: "Change your password or manage active sessions.",
      Component: SecurityPage,
    },
  ]
  const leadsPath = `${home}/leads`
  const detailMatch = links.some(({ path }) => path === leadsPath)
    ? matchPath({ path: `${leadsPath}/:leadId`, end: true }, pathname)
    : null
  if (detailMatch) {
    return (
      <DashboardLayout
        dashboardLabel={dashboard?.label ?? "Account"}
        links={links}
        activePath={leadsPath}
        title="Lead details"
        description="Review contact details, stage, assignment and history."
        onSignOut={onSignOut}
      >
        <LeadDetail
          leadId={detailMatch.params.leadId}
          home={home}
          permissions={permissions}
          onSessionEnded={onSessionEnded}
        />
      </DashboardLayout>
    )
  }

  const current = links.find(({ path }) => path === pathname)
  if (!current) return <Navigate to={home} replace />

  const { Component } = current
  const canViewDashboard = permissions.includes("dashboard:read")
  const title = Component
    ? current.label
    : canViewDashboard
      ? `${dashboard?.label ?? "Workspace"} dashboard`
      : "Access denied"
  const description = Component
    ? current.description
    : canViewDashboard
      ? `Signed in as ${user.name?.trim() || user.email}.`
      : "Your account role does not have access to a CRM dashboard. Contact your CRM administrator for help."

  return (
    <DashboardLayout
      dashboardLabel={dashboard?.label ?? "Account"}
      links={links}
      activePath={pathname}
      title={title}
      description={description}
      onSignOut={onSignOut}
    >
      {Component ? (
        <Component
          onSessionEnded={onSessionEnded}
          onUserUpdated={onUserUpdated}
          permissions={permissions}
          currentUserId={user.id}
          user={user}
          home={home}
        />
      ) : canViewDashboard ? (
        <DashboardOverview links={links.slice(1)} onSessionEnded={onSessionEnded} />
      ) : null}
    </DashboardLayout>
  )
}
