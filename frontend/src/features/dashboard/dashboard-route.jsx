import {
  IconBuilding,
  IconLayoutDashboard,
  IconMailPlus,
  IconShieldLock,
  IconUserSearch,
  IconUsers,
} from "@tabler/icons-react"
import { matchPath, Navigate, useLocation } from "react-router"

import { DashboardLayout } from "@/features/dashboard/dashboard-layout"
import { DashboardOverview } from "@/features/dashboard/dashboard-overview"
import { LeadDetail } from "@/features/leads/lead-detail"
import { LeadsList } from "@/features/leads/leads-list"
import SecurityPage, { securityPath } from "@/features/security/security-page"
import { DepartmentManager } from "@/features/team/department-manager"
import { InvitationsPanel } from "@/features/team/invitations-panel"
import { TeamDirectory } from "@/features/team/team-directory"

export default function DashboardRoute({
  user,
  dashboard,
  onSignOut,
  onSessionEnded,
}) {
  const { pathname } = useLocation()

  if (!user) return <Navigate to="/login" replace />

  const home = dashboard?.path ?? "/dashboard"
  const permissions = user.permissions ?? []
  const links = [
    { path: home, label: "Overview", icon: IconLayoutDashboard },
    ...(dashboard && permissions.includes("leads:read")
      ? [
          {
            path: `${home}/leads`,
            label: "Leads",
            icon: IconUserSearch,
            description: "Track new contacts through the pipeline.",
            Component: LeadsList,
          },
        ]
      : []),
    ...(dashboard && permissions.includes("users:invite")
      ? [
          {
            path: `${home}/invitations`,
            label: "Invitations",
            icon: IconMailPlus,
            description:
              "Send an invitation, review its status, or resend a link.",
            Component: InvitationsPanel,
          },
        ]
      : []),
    ...(dashboard && permissions.includes("users:read")
      ? [
          {
            path: `${home}/team`,
            label: "Team directory",
            icon: IconUsers,
            description: "Browse CRM team members, departments, and roles.",
            Component: TeamDirectory,
          },
        ]
      : []),
    ...(dashboard && permissions.includes("departments:read")
      ? [
          {
            path: `${home}/departments`,
            label: "Departments",
            icon: IconBuilding,
            description:
              "Create departments and keep team membership organized.",
            Component: DepartmentManager,
          },
        ]
      : []),
    {
      path: securityPath,
      label: "Account security",
      icon: IconShieldLock,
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
  const title = Component
    ? current.label
    : dashboard
      ? `${dashboard.label} dashboard`
      : "Access denied"
  const description = Component
    ? current.description
    : dashboard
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
          permissions={permissions}
          currentUserId={user.id}
          home={home}
        />
      ) : (
        <DashboardOverview links={links.slice(1)} />
      )}
    </DashboardLayout>
  )
}
