# CRM API

All endpoints are served under `/api`. Requests and responses use JSON.

## Authentication

The API authenticates with HttpOnly cookies:

| Cookie          | Purpose                                  | Lifetime                             | Path        |
| --------------- | ---------------------------------------- | ------------------------------------ | ----------- |
| `access_token`  | JWT used to authenticate requests        | 15 minutes                           | `/`         |
| `refresh_token` | Opaque token used to start a new session | 7 days, or 30 days with `rememberMe` | `/api/auth` |
| `csrf_token`    | Double-submit CSRF token                 | Same as the refresh session          | `/`         |

Send cookies with `credentials: "include"` in the browser. A request is
authenticated when it carries a valid access token and the matching session is
still active. Sessions expire at a fixed time and are not extended by activity.

### CSRF

Every state-changing request made with cookies must echo the `csrf_token`
cookie in an `x-csrf-token` header. Requests are also rejected when the
`Origin` header does not match the configured frontend origin.

```http
POST /api/auth/logout
Cookie: access_token=...; refresh_token=...; csrf_token=...
x-csrf-token: <value of the csrf_token cookie>
```

Public endpoints (`login`, `register`, `forgot-password`, `reset-password`,
invitation verification) are not cookie-authenticated and do not require the
header.

### Response format

```json
{
  "success": true,
  "message": "Login successful",
  "data": {}
}
```

```json
{
  "success": false,
  "message": "Invalid email or password",
  "error": { "code": "INVALID_CREDENTIALS" }
}
```

Validation failures use HTTP 422 and include field-level details:

```json
{
  "success": false,
  "message": "Validation failed",
  "error": {
    "code": "VALIDATION_ERROR",
    "details": [{ "field": "email", "message": "Invalid email address" }]
  }
}
```

## Endpoints

### Health

`GET /api/health` — public.

```json
{ "success": true, "message": "CRM API is running" }
```

### Authentication

| Method | Endpoint                    | Access            | Body                                                    |
| ------ | --------------------------- | ----------------- | ------------------------------------------------------- |
| POST   | `/api/auth/login`           | Public            | `email`, `password`, `rememberMe`                       |
| POST   | `/api/auth/register`        | Valid invitation  | `token`, `password`, `name` (optional)                  |
| POST   | `/api/auth/refresh`         | Refresh cookie    | none                                                    |
| POST   | `/api/auth/logout`          | Current session   | none                                                    |
| GET    | `/api/auth/me`              | Authenticated     | none                                                    |
| PATCH  | `/api/auth/profile`         | Authenticated     | `name`                                                   |
| POST   | `/api/auth/forgot-password` | Public            | `email`                                                 |
| POST   | `/api/auth/reset-password`  | Valid reset token | `token`, `password`                                     |
| PATCH  | `/api/auth/change-password` | Authenticated     | `currentPassword`, `newPassword`, `revokeOtherSessions` |

`login` returns the authenticated user and sets the three cookies.

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "id": "cm...",
      "email": "jane@example.com",
      "name": "Jane Doe",
      "status": "ACTIVE",
      "role": { "id": "cm...", "name": "SALES_REP" },
      "permissions": ["dashboard:read", "leads:read"]
    }
  }
}
```

`refresh` rotates the refresh token and returns the current user. Reusing a
previously rotated refresh token returns `401 INVALID_REFRESH_TOKEN`.

`forgot-password` always returns the same message, whether or not the account
exists. Reset links expire after 15 minutes and can be used once. A successful
reset revokes all existing sessions.

`change-password` requires the current password. `revokeOtherSessions`
defaults to `true` and keeps the current session signed in.

`profile` updates the caller's own `name`. The email address is never
changeable through the API, so it is rejected as an unknown field; sign in
with the address the account was created with.

### Invitations

| Method | Endpoint                      | Access         | Body              |
| ------ | ----------------------------- | -------------- | ----------------- |
| GET    | `/api/invitations/roles`      | `users:invite` | none              |
| GET    | `/api/invitations`            | `users:invite` | none              |
| POST   | `/api/invitations`            | `users:invite` | `email`, `roleId` |
| POST   | `/api/invitations/verify`     | Public         | `token`           |
| POST   | `/api/invitations/:id/resend` | `users:invite` | none              |

Invitations expire after 24 hours. Verification does not consume the token, so
a user can inspect the invitation before submitting the registration form. A
resend revokes any previous outstanding invitation for the same user.

Inviting a role requires every permission that role grants; otherwise the API
returns `403 ROLE_NOT_ALLOWED`.

`GET /api/invitations/roles` returns `data.roles` as `{ id, name }` entries for
roles the caller can assign. `GET /api/invitations` returns
`data: { invitations, hasMore }`, newest first, restricted to invitations for
assignable roles. Each item includes `id`, `email`, `role: { id, name }`,
`createdAt`, `expiresAt`, `status` (`PENDING`, `EXPIRED`, `ACCEPTED` or
`REVOKED`), and `canResend`. Tokens and hashes are never returned.

### Team directory

`GET /api/users` requires `users:read` and returns `data: { users, hasMore }`,
newest first. Each non-deleted user includes `id`, `email`, `name`, `status`,
`role: { id, name }`, and `department` (`{ id, name }` or `null`).

`PATCH /api/users/:id` requires `users:update` and a CSRF header. The body may
include any of `name` (string or `null`), `departmentId` (string or `null`),
`roleId`, and `status` (`ACTIVE`, `INACTIVE`, or `SUSPENDED`). At least one
field is required. Unknown fields are rejected.

Role changes use the same rule as invitations: the target role must not grant
permissions beyond the caller's own permissions. Setting status to `INACTIVE`
or `SUSPENDED` revokes the user's active sessions immediately. A user cannot
change their own role or deactivate/suspend themselves.

Both list endpoints accept positive integer `page` and `limit` query parameters
(defaults `1` and `20`; maximum page `1000000`, maximum limit `100`).
Invalid parameters return `422 VALIDATION_ERROR`.

### Departments

| Method | Endpoint               | Access               | Body                             |
| ------ | ---------------------- | -------------------- | -------------------------------- |
| GET    | `/api/departments`     | `departments:read`   | none                             |
| POST   | `/api/departments`     | `departments:create` | `name`, `description` (optional) |
| PATCH  | `/api/departments/:id` | `departments:update` | `name` and/or `description`      |
| DELETE | `/api/departments/:id` | `departments:delete` | none                             |

`GET /api/departments` returns `data: { departments, hasMore }`, ordered by
name. Each department includes `id`, `name`, `description`, `memberCount`,
`createdAt`, and `updatedAt`.

Department names are trimmed, case-insensitively unique, and required.
`description` may be `null`/empty (stored as `null`) and is limited to 500
characters. Deleting a department unassigns its users (`departmentId` becomes
`null`) but does not delete users or leads.

### Roles

Role management preserves the existing assignment list. `GET /api/roles/management`
requires `roles:read` and returns `data: { roles, permissions }`. Roles include
`id`, `name`, `description`, `permissions` (permission names), `builtIn`,
`canEdit`, and `canDelete`. The permission catalog contains `name` and
`description` for each action.

| Method | Path | Permission | Success |
| --- | --- | --- | --- |
| POST | `/api/roles` | `roles:create` | `201`, `data: { role }` |
| PATCH | `/api/roles/:id` | `roles:update` | `200`, `data: { role }` |
| DELETE | `/api/roles/:id` | `roles:delete` | `200`, `data: { id }` |

Mutations require authentication and the CSRF header. Create takes a `name`,
optional nullable `description`, and a `permissions` array. PATCH accepts any
of those fields; a supplied `permissions` array replaces the role's grants.
Custom names use uppercase identifiers such as `SALES_ANALYST`. Unknown or
duplicate permissions return `422`. Managing roles beyond the caller's grants
returns `403`. Built-in role names and deletion are protected, as are all ADMIN
permissions. Roles referenced by users or invitations cannot be deleted.
Conflicts return `409`; missing roles return `404`.

`GET /api/roles` requires `roles:read` and returns `data: { roles }` containing
roles the caller may assign (`id`, `name`), using the same privilege rule as
invitations.

### Sessions

| Method | Endpoint                 | Access        |
| ------ | ------------------------ | ------------- |
| GET    | `/api/auth/sessions`     | Authenticated |
| DELETE | `/api/auth/sessions/:id` | Session owner |
| POST   | `/api/auth/logout-all`   | Authenticated |

`GET /api/auth/sessions` lists active sessions for the current user. Each item
includes `id`, `userAgent`, `ipAddress`, `createdAt`, `lastUsedAt`, `expiresAt`
and a `current` flag. Token hashes are never returned.

Deleting the current session also clears the authentication cookies. Deleting
another user's session returns `404 SESSION_NOT_FOUND`.

### Leads

| Method | Endpoint                    | Access         |
| ------ | --------------------------- | -------------- |
| GET    | `/api/leads`                | `leads:read`   |
| POST   | `/api/leads`                | `leads:create` |
| GET    | `/api/leads/:id`            | `leads:read`   |
| PATCH  | `/api/leads/:id`            | `leads:update` |
| PATCH  | `/api/leads/:id/assignment` | `leads:assign` |
| PATCH  | `/api/leads/:id/stage`      | `leads:update` |
| GET    | `/api/leads/assignees`      | `leads:assign` |

#### Lead scope

Lead visibility is enforced in the service layer in addition to route
permissions:

| Role            | Visible leads                                                                     |
| --------------- | --------------------------------------------------------------------------------- |
| `ADMIN`         | All leads                                                                         |
| `SALES_MANAGER` | Leads assigned to active users in the manager's department, plus unassigned leads |
| `SALES_REP`     | Only leads assigned to themselves                                                 |
| `VIEWER`        | All leads, read-only                                                              |

A manager without a department sees only unassigned leads and leads assigned to
themselves. A representative creating a lead is automatically assigned as its
owner. Administrators and managers can assign leads to active `SALES_REP` users
within their scope. Out-of-scope lead IDs return `404 LEAD_NOT_FOUND`; a missing
permission returns `403 FORBIDDEN`.

#### Lead fields

A lead includes `id`, `contactName`, `email`, `phone`, `company`, `jobTitle`,
`source`, `stage`, `value`, `notes`, `closedAt`, `createdAt`, `updatedAt`,
`assignedTo`, and `createdBy`. `value` is a decimal string with two places or
`null`. `assignedTo` includes the user's department when set.

Create requires `contactName` and at least one of `email` or `phone`. Optional
fields are `company`, `jobTitle`, `source`, `value`, `notes`, and
`assignedToId`. `email` is normalized to lowercase. Other fields are trimmed;
empty optional strings are stored as `null`. New leads start in stage `NEW`.

`PATCH /api/leads/:id` accepts only the editable lead fields. It rejects
`stage`, `assignedToId`, and unknown fields with `422 VALIDATION_ERROR`. A lead
must keep at least one contact method.

#### Pipeline stages

The exact stage values are:

`NEW`, `CONTACTED`, `QUALIFIED`, `PROPOSAL`, `NEGOTIATION`, `WON`, `LOST`.

`PATCH /api/leads/:id/stage` accepts `{ "stage": "PROPOSAL" }`. Moving to `WON`
or `LOST` sets `closedAt`; moving back to an active stage clears it. Repeating
the current stage is a no-op. Each real change appends a stage history entry.

`PATCH /api/leads/:id/assignment` accepts
`{ "assignedToId": "<user id>" }`. Repeating the current assignee is a no-op.
Each real change appends an assignment history entry recording the previous
assignee, new assignee, actor, and timestamp.

`GET /api/leads/:id` returns stage and assignment history newest first.

#### List query

`GET /api/leads` supports:

- `q` — case-insensitive search across contact name, email, phone, company, and job title.
- `stage` — one of the pipeline stage values.
- `source` — case-insensitive source match.
- `assignedToId` — filter by assignee.
- `unassigned=true` — only unassigned leads. Cannot be combined with `assignedToId`.
- `sort` — `createdAt`, `updatedAt`, `value`, `contactName`, or `stage` (default `createdAt`).
- `order` — `asc` or `desc` (default `desc`).
- `page` and `limit` — same bounds as other list endpoints (defaults `1` and `20`).

Responses return `{ leads, hasMore }`. Filters are applied on top of the
caller's scope.

`GET /api/leads/assignees` returns `{ assignees }` containing active
`SALES_REP` users the caller may assign to, with `id`, `name`, `email`, and
`department`.

#### Duplicate handling

Creating or updating a lead to match an existing lead's normalized email and
company (case-insensitive) within the caller's scope returns
`409 DUPLICATE_LEAD`. Leads with the same email but a different company, or the
same company with a different email, are allowed.

#### Lead errors

| Status | Code                     | Meaning                                             |
| ------ | ------------------------ | --------------------------------------------------- |
| 401    | `UNAUTHENTICATED`        | Missing or invalid session                          |
| 403    | `FORBIDDEN`              | Caller lacks the required permission                |
| 403    | `ASSIGNMENT_NOT_ALLOWED` | Representative tried to assign another user         |
| 403    | `ASSIGNEE_NOT_ALLOWED`   | Assignee is not an eligible representative in scope |
| 404    | `LEAD_NOT_FOUND`         | Lead does not exist or is outside caller scope      |
| 409    | `DUPLICATE_LEAD`         | Matching email and company already exist            |
| 422    | `VALIDATION_ERROR`       | Invalid body, query, or route parameters            |

## Permissions

Access checks use permissions stored in the database, so changes apply
immediately without issuing new access tokens. Permission names follow
`resource:action`, for example `users:invite`, `leads:read` and
`reports:read`.

A `401` means the request is not authenticated. A `403` means the
authenticated user lacks the required permission.

## Running the tests

Integration tests use the Node.js test runner with Supertest and require an
isolated PostgreSQL database:

```bash
TEST_DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/crm_test?schema=public" npm test
```

`TEST_DATABASE_URL` must also be present in `.env.local` (or the environment
when `NODE_ENV=test`). Tests apply migrations to that database and truncate it
between files, so it must never point at development or production data.
