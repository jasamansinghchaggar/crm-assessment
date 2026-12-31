import {
  IconBuilding,
  IconCalendarDue,
  IconKey,
  IconLayoutDashboard,
  IconMailPlus,
  IconMessages,
  IconShieldLock,
  IconUserCircle,
  IconUserSearch,
  IconUsers,
} from "@tabler/icons-react"
import { matchPath, Navigate, useLocation } from "react-router"

import ChatPage from "@/features/chat/chat-page"
import { DashboardLayout } from "@/features/dashboard/dashboard-layout"
import { DashboardOverview } from "@/features/dashboard/dashboard-overview"
import { DemoRolePicker } from "@/features/dashboard/demo-role-picker"
import { FollowUpsPanel } from "@/features/follow-ups/follow-ups-panel"
import { LeadDetail } from "@/features/leads/lead-detail"
import { LeadsList } from "@/features/leads/leads-list"
import { ProfilePage, profilePath } from "@/features/profile/profile-page"
import SecurityPage, { securityPath } from "@/features/security/security-page"
import { RolesManager } from "@/features/roles/roles-manager"
import { DepartmentManager } from "@/features/team/department-manager"
import { InvitationsPanel } from "@/features/team/invitations-panel"
import { TeamDirectory } from "@/features/team/team-directory"

const WORKSPACE = "Workspace"
const ACCOUNT = "Account"

export default function DashboardRoute({
  user,
  dashboard,
  onSignOut,
  onSessionEnded,
  onUserUpdated,
  onSwitchDemoRole,
}) {
  const { pathname } = useLocation()

  if (!user) return <Navigate to="/login" replace />

  const demoRolePicker = user.isDemo && (
    <DemoRolePicker role={user.role.systemKey} onSwitch={onSwitchDemoRole} />
  )

  const home = dashboard?.path ?? "/dashboard"
  const permissions = user.permissions ?? []
  const links = [
    {
      path: home,
      label: "Overview",
      icon: IconLayoutDashboard,
      group: WORKSPACE,
    },
    ...(dashboard && permissions.includes("leads:read")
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
    ...(dashboard && permissions.includes("leads:read") && permissions.includes("followups:read")
      ? [
          {
            path: `${home}/followups`,
            label: "Follow-ups",
            icon: IconCalendarDue,
            group: WORKSPACE,
            description: "Manage scheduled follow-ups and overdue reminders.",
            Component: FollowUpsPanel,
          },
        ]
      : []),
    ...(permissions.includes("chat:read")
      ? [
          {
            path: `${home}/chat`,
            label: "Chat",
            icon: IconMessages,
            group: WORKSPACE,
            description: "Start a conversation or catch up with your team.",
            Component: ChatPage,
          },
        ]
      : []),
    ...(dashboard && permissions.includes("users:invite")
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
    ...(dashboard && permissions.includes("users:read")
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
    ...(dashboard && permissions.includes("roles:read")
      ? [
          {
            path: `${home}/roles`,
            label: "Roles",
            icon: IconKey,
            group: WORKSPACE,
            description:
              "Create custom roles and review what each role can access.",
            Component: RolesManager,
          },
        ]
      : []),
    ...(dashboard && permissions.includes("departments:read")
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
        demoRolePicker={demoRolePicker}
      >
        <LeadDetail
          leadId={detailMatch.params.leadId}
          home={home}
          permissions={permissions}
          currentUserId={user.id}
          onSessionEnded={onSessionEnded}
        />
      </DashboardLayout>
    )
  }

  const current = links.find(({ path }) => path === pathname)
  if (!current) return <Navigate to={home} replace />

  const { Component } = current
  const canViewOverview = dashboard && permissions.includes("dashboard:read")
  const title = Component
    ? current.label
    : canViewOverview
      ? `${dashboard.label} dashboard`
      : "Access denied"
  const description = Component
    ? current.description
    : canViewOverview
      ? `Signed in as ${user.name?.trim() || user.email}.`
      : "Your account does not have access to the CRM overview. Use the sidebar to open available pages."

  return (
    <DashboardLayout
      dashboardLabel={dashboard?.label ?? "Account"}
      links={links}
      activePath={pathname}
      title={title}
      description={description}
      onSignOut={onSignOut}
      demoRolePicker={demoRolePicker}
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
      ) : canViewOverview ? (
        <DashboardOverview links={links.slice(1)} onSessionEnded={onSessionEnded} />
      ) : null}
    </DashboardLayout>
  )
}
