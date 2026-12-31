export const PERMISSIONS = [
  { name: "users:create", description: "Create users" },
  { name: "users:read", description: "View users" },
  { name: "users:update", description: "Update users" },
  { name: "users:delete", description: "Delete users" },
  { name: "users:invite", description: "Invite users" },
  { name: "departments:create", description: "Create departments" },
  { name: "departments:read", description: "View departments" },
  { name: "departments:update", description: "Update departments" },
  { name: "departments:delete", description: "Delete departments" },
  { name: "roles:create", description: "Create roles" },
  { name: "roles:read", description: "View roles" },
  { name: "roles:update", description: "Update roles" },
  { name: "roles:delete", description: "Delete roles" },
  { name: "leads:create", description: "Create leads" },
  { name: "leads:read", description: "View leads" },
  { name: "leads:update", description: "Update leads" },
  { name: "leads:assign", description: "Assign leads to users" },
  { name: "followups:read", description: "View follow-ups" },
  { name: "followups:create", description: "Schedule follow-ups" },
  { name: "followups:update", description: "Reschedule and complete follow-ups" },
  { name: "reports:read", description: "View reports" },
  { name: "dashboard:read", description: "View the dashboard" },
  { name: "chat:read", description: "Read conversations you participate in" },
  { name: "chat:send", description: "Send messages in your conversations" },
]

const ALL_PERMISSIONS = PERMISSIONS.map(({ name }) => name)

export const ROLE_SCOPES = {
  OWN: "OWN",
  DEPARTMENT: "DEPARTMENT",
  ORGANIZATION: "ORGANIZATION",
}

export const SYSTEM_ROLES = {
  ADMIN: "ADMIN",
  SALES_MANAGER: "SALES_MANAGER",
  SALES_REP: "SALES_REP",
  VIEWER: "VIEWER",
}

export const DEFAULT_ROLES = [
  {
    systemKey: SYSTEM_ROLES.ADMIN,
    name: "ADMIN",
    description: "Full access to every CRM resource",
    scope: ROLE_SCOPES.ORGANIZATION,
    permissions: ALL_PERMISSIONS,
  },
  {
    systemKey: SYSTEM_ROLES.SALES_MANAGER,
    name: "SALES_MANAGER",
    description: "Manages the sales pipeline and the sales team",
    scope: ROLE_SCOPES.DEPARTMENT,
    permissions: [
      "users:read",
      "users:invite",
      "leads:create",
      "leads:read",
      "leads:update",
      "leads:assign",
      "followups:read",
      "followups:create",
      "followups:update",
      "reports:read",
      "dashboard:read",
      "chat:read",
      "chat:send",
    ],
  },
  {
    systemKey: SYSTEM_ROLES.SALES_REP,
    name: "SALES_REP",
    description: "Works assigned leads",
    scope: ROLE_SCOPES.OWN,
    permissions: [
      "leads:create",
      "leads:read",
      "leads:update",
      "followups:read",
      "followups:create",
      "followups:update",
      "dashboard:read",
      "chat:read",
      "chat:send",
    ],
  },
  {
    systemKey: SYSTEM_ROLES.VIEWER,
    name: "VIEWER",
    description: "Read-only access to CRM data",
    scope: ROLE_SCOPES.ORGANIZATION,
    permissions: ["leads:read", "followups:read", "reports:read", "dashboard:read"],
  },
]
