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

#### Staging demo

On staging with `crm_demo`, `POST /api/auth/demo` starts a demo session as the
Sales Representative. It takes no body and requires the configured staging
`Origin`. Use it only on an access-protected staging deployment.

`POST /api/auth/demo/role` accepts `{ "role": "ADMIN" }`, or `SALES_MANAGER`,
`SALES_REP`, or `VIEWER`. It requires an authenticated demo session and CSRF
header. It revokes the current session, issues replacement cookies, and
returns `data: { user }` under the chosen role. The replacement retains the
original expiry. Both endpoints and `/auth/me` and `/auth/refresh` return
`user.isDemo: true` for demo sessions only. A normal session gets `403` when
attempting a switch; invalid roles get `422`. Both demo routes are absent
outside staging (`404`). Staging does not send emails.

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
      "role": {
        "id": "cm...",
        "name": "SALES_REP",
        "systemKey": "SALES_REP",
        "scope": "OWN"
      },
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
| POST   | `/api/invitations/:id/revoke` | `users:invite` | none              |

Invitations expire after 24 hours. Verification does not consume the token, so
a user can inspect the invitation before submitting the registration form. A
resend revokes any previous outstanding invitation for the same user.

`POST /api/invitations/:id/revoke` requires `users:invite` and a CSRF header.
It marks the invitation `revokedAt` without deleting the row, so the history
keeps showing it as `REVOKED` while its link stops verifying or registering
immediately. Revoking is idempotent for an already-revoked invitation. It
returns `404 INVITATION_NOT_FOUND` for an unknown id, `409
INVITATION_ALREADY_ACCEPTED` once the invitation has been accepted, and `403
ROLE_NOT_ALLOWED` when the caller can no longer assign the invitation's role.

Inviting a role requires every permission that role grants; otherwise the API
returns `403 ROLE_NOT_ALLOWED`.

`GET /api/invitations/roles` returns `data.roles` as `{ id, name }` entries for
roles the caller can assign. `GET /api/invitations` returns
`data: { invitations, hasMore }`, newest first, restricted to invitations for
assignable roles. Each item includes `id`, `email`, `role: { id, name }`,
`createdAt`, `expiresAt`, `status` (`PENDING`, `EXPIRED`, `ACCEPTED` or
`REVOKED`), `canResend`, and `canRevoke`. Tokens and hashes are never returned.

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

### Individual user permissions

`GET /api/users/:id/permissions` returns the permission catalog and the user's
`inheritedPermissions`, `effectivePermissions`, and `overrides`. Both this
endpoint and `PUT /api/users/:id/permissions` require `users:read` and
`users:update`. PUT also requires CSRF and takes the complete set of exceptions:

```json
{"overrides":[{"permission":"leads:create","allowed":true},{"permission":"reports:read","allowed":false}]}
```

Omit a permission from `overrides` to inherit it from the role again. An empty
array restores all role defaults. The caller cannot edit their own overrides,
manage an account with permissions beyond their own, or grant an action they
cannot perform. ADMIN, pending, and deleted accounts cannot receive overrides.
Changing a user's role clears their overrides. Changes are applied on the next
authenticated API request, including requests from existing sessions.

### Roles

| Method | Endpoint                | Access          | Body                                      |
| ------ | ----------------------- | --------------- | ----------------------------------------- |
| GET    | `/api/roles`            | `roles:read`    | none                                      |
| GET    | `/api/roles/permissions`| `roles:read`    | none                                      |
| GET    | `/api/roles/:id`        | `roles:read`    | none                                      |
| POST   | `/api/roles`            | `roles:create`  | `name`, `description`, `permissions`      |
| PATCH  | `/api/roles/:id`        | `roles:update`  | any of `name`, `description`, `permissions` |
| DELETE | `/api/roles/:id`        | `roles:delete`  | none                                      |

Role management endpoints require CSRF for writes. `GET /api/roles` is the
paginated management directory and returns `data: { roles, hasMore }`. Each
role includes `id`, `name`, `description`, `isSystem`, `systemKey`, `scope`,
sorted `permissions` names, `userCount`, `pendingInvitationCount`, `createdAt`,
and `updatedAt`. It supports positive integer `page` and `limit` query
parameters with the same bounds as other list endpoints.

`GET /api/roles/permissions` returns `data: { permissions }`, the permission
catalog as `{ name, description }` entries.

`GET /api/roles/:id` returns `data: { role }` with the same fields as the
directory. Missing roles return `404 ROLE_NOT_FOUND`.

Create accepts a trimmed `name` (1–100 characters), an optional `description`
(empty becomes `null`, maximum 500 characters), and an optional `permissions`
array of known permission names (defaults to `[]`). Duplicate permission names,
unknown names, and fields other than these are rejected with
`422 VALIDATION_ERROR`. Create returns `201` with `data: { role }`. Custom roles
receive `scope: "OWN"` and are never eligible lead assignees.

Update accepts any of `name`, `description`, and `permissions`, with at least
one field required. Providing `permissions` replaces the complete set. Delete
returns `data: { role: { id } }` and only succeeds when no users or invitations
reference the role.

Built-in roles (`ADMIN`, `SALES_MANAGER`, `SALES_REP`, `VIEWER`) are identified
by `systemKey` and are immutable through the API. Only custom roles can be
edited or deleted.

The permission catalog includes `chat:read` and `chat:send`. The seed grants
both to `ADMIN`, `SALES_MANAGER`, and `SALES_REP`. Run `npm run db:seed` on
existing databases to add these permissions to the catalog and built-in roles.

Delegation rules apply to writes: the actor cannot grant a permission they do
not hold, cannot edit or delete a role whose current permissions exceed their
own, and cannot edit or delete the role assigned to themselves. A role can only
be assigned to users or invitations when the actor holds every permission the
role grants. Role changes apply on the next authenticated API request.

`GET /api/invitations/roles` remains the assignable-role source for user and
invitation pickers; `GET /api/roles` is the management directory.

#### Role errors

| Status | Code                          | Meaning                                               |
| ------ | ----------------------------- | ----------------------------------------------------- |
| 401    | `UNAUTHENTICATED`             | Missing or invalid session                            |
| 403    | `FORBIDDEN`                   | Caller lacks the required permission                  |
| 403    | `SYSTEM_ROLE_PROTECTED`       | Attempt to edit or delete a built-in role             |
| 403    | `SELF_ROLE_NOT_ALLOWED`       | Attempt to edit or delete the caller's own role       |
| 403    | `ROLE_ACCESS_NOT_ALLOWED`     | Existing role has permissions beyond the caller       |
| 403    | `PERMISSION_GRANT_NOT_ALLOWED`| Attempt to grant a permission the caller lacks        |
| 403    | `ROLE_NOT_ALLOWED`            | Assignment of a role with permissions beyond caller   |
| 404    | `ROLE_NOT_FOUND`              | Role does not exist                                   |
| 409    | `ROLE_ALREADY_EXISTS`         | Another role has the same normalized name             |
| 409    | `ROLE_IN_USE`                 | Role is referenced by users or invitations            |
| 409    | `ROLE_CONFLICT`               | Concurrent role change; refresh and try again         |
| 422    | `VALIDATION_ERROR`            | Invalid body, query, or route parameters              |

`409 ROLE_IN_USE` includes `error.details` with `userCount`,
`pendingInvitationCount`, and `invitationCount`. Deleting a role is rejected
rather than reassigning or deleting users.

### Dashboard

| Method | Endpoint                    | Access          |
| ------ | --------------------------- | --------------- |
| GET    | `/api/dashboard/summary`    | `dashboard:read` |

Reporting fields in `data.summary`:

- `pipelineValue` (requires `leads:read`): `{ total, leadCount, missingValueCount, byStage }`. Each open stage has `{ value, leadCount, missingValueCount }`. This is a current snapshot independent of the requested period.
- `performance` (requires `leads:read` and `reports:read`): `{ scope, overall, representatives }`, where `scope` is `OWN`, `DEPARTMENT`, or `ORGANIZATION`. Both `overall` and each representative row include `won`, `lost`, `rate`, `closedValue`, `openPipelineValue`, and `closedByStage` (`WON` and `LOST`, each with `count` and `value`). Representative rows additionally include `assigneeId` and `assigneeName`. Rows appear for current open leads and for leads closed within the requested window; `representatives` is empty when there are none.
- `ownPerformance` (for sales representatives with `leads:read`): same metrics as a representative row, for the signed-in representative's own leads.

Values are decimal strings with two fractional digits; the dashboard displays them in INR. Missing values add zero to sums. Pipeline value sums New through Negotiation and excludes Won and Lost. Closed value sums both Won and Lost lead values within the same IST period as conversion; the rate is null when no leads closed. Attribution uses the **current** assignee, so reassignment can change past-period results. A null `assigneeId` means unassigned. All aggregates use existing lead visibility.

`GET /api/dashboard/summary` returns `data: { summary }`. The summary contains
only the sections the caller may access: `leads` (`{ total, byStatus }`) for
`leads:read`, `team` for `users:read`, `invitations` for `users:invite`,
`departments` for `departments:read`, and `conversion` for `leads:read`.

The endpoint accepts an optional reporting window in **Asia/Kolkata (IST)**:

- `period=YYYY-MM` for a single month, or
- `from=YYYY-MM&to=YYYY-MM` for an inclusive month range (same-month range is allowed).

When omitted, it defaults to the current IST month. Use either `period` or
`from`/`to`, not both. `from` must be the same as or before `to`. Malformed
months, incomplete ranges and unknown query parameters return `422
VALIDATION_ERROR`.

When the caller has `leads:read`, `summary.conversion` contains:

```json
{
  "period": "2026-12",
  "from": "2026-12",
  "to": "2026-12",
  "label": "December 2026 IST",
  "start": "2026-11-30T18:30:00.000Z",
  "end": "2026-12-31T18:30:00.000Z",
  "won": 3,
  "lost": 1,
  "closed": 4,
  "rate": 0.75
}
```

`period` is present only for a single-month result (`from === to`). `start` is
inclusive and `end` is exclusive; they are the UTC instants covering the whole
selected IST range. The counts include leads currently in `WON` or `LOST` whose
`closedAt` falls inside that range, restricted by the caller's lead visibility
scope. Open and reopened leads and closed-stage leads without a `closedAt` are
excluded. `closed` is `won + lost`, and `rate` is `won / (won + lost)`, or
`null` when `closed` is `0`.

The migration `20261228010000_conversion_metrics` backfills missing `closedAt`
values for closed-stage leads from their latest stage-history entry only when
that entry transitions to the lead's current `WON`/`LOST` stage. Closed leads
without such a matching latest event remain unset and are excluded until the
closing date is repaired.

Dashboard errors:

| Status | Code              | Meaning                                        |
| ------ | ----------------- | ---------------------------------------------- |
| 401    | `UNAUTHENTICATED` | Missing or invalid session                     |
| 403    | `FORBIDDEN`       | Caller lacks `dashboard:read`                  |
| 422    | `VALIDATION_ERROR`| Invalid month/range or unknown query parameter |

#### Follow-up snapshot

`GET /api/dashboard/followups` requires `dashboard:read`, `leads:read`, and
`followups:read`. It takes no query parameters and returns
`data: { upcoming, overdue, completed, total, asOf }`.

The counts cover all follow-ups on leads the caller can see, regardless of
assignee or conversion period. `asOf` is a UTC ISO 8601 timestamp. Open
follow-ups due after `asOf` are upcoming; open follow-ups due at or before it
are overdue. Completed follow-ups count only as completed, and `total` is
the sum of the three buckets. All counts come from one database snapshot.
Unknown query parameters return `422 VALIDATION_ERROR`.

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
| `SALES_MANAGER` | Leads assigned to non-deleted users in the manager's department, plus unassigned leads |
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

#### Interactions

| Method | Endpoint                       | Access         | Body                                     |
| ------ | ------------------------------ | -------------- | ---------------------------------------- |
| GET    | `/api/leads/:id/interactions`  | `leads:read`   | none                                     |
| POST   | `/api/leads/:id/interactions`  | `leads:update` | `type`, `description`, `occurredAt`      |

Interactions are append-only: no edit or delete endpoint is provided. Both
endpoints require lead visibility under the same scope as `GET /api/leads/:id`;
a lead outside the caller's scope returns `404 LEAD_NOT_FOUND`. `POST` requires
a CSRF header and sets `authorId` to the authenticated caller — `authorId` and
`followUpId` are not accepted in the body.

`type` is one of `CALL`, `MEETING`, `FOLLOW_UP`, or `NOTE`. `description` is
trimmed and limited to 1–5000 characters. `occurredAt` is a required ISO 8601
timestamp with an explicit timezone offset and is stored in UTC.

Each interaction is returned as:

```json
{
  "id": "cm...",
  "type": "CALL",
  "description": "Discussed renewal terms with the procurement team.",
  "occurredAt": "2026-12-29T10:30:00.000Z",
  "createdAt": "2026-12-29T10:35:00.000Z",
  "author": { "id": "cm...", "name": "Jane Doe", "email": "jane@example.com" }
}
```

`GET` returns `{ interactions, hasMore }`, ordered newest first by `occurredAt`
then `id`, with the same `page` and `limit` bounds as other list endpoints
(defaults `1` and `20`). `POST` returns `201` with `{ interaction }`. Only the
known fields above are returned; unrelated user data is not exposed.

| Status | Code               | Meaning                                                     |
| ------ | ------------------ | ----------------------------------------------------------- |
| 401    | `UNAUTHENTICATED`  | Missing or invalid session                                  |
| 403    | `FORBIDDEN`        | Caller lacks `leads:read`/`leads:update`, or CSRF is missing |
| 404    | `LEAD_NOT_FOUND`   | Lead does not exist or is outside caller scope              |
| 422    | `VALIDATION_ERROR` | Invalid body, query, or route parameters                    |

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

## Follow-up Management

All endpoints require `leads:read` and `followups:read`. Only follow-ups whose
leads are visible under the existing lead policy are returned or editable.

| Method | Endpoint | Additional permission | Input |
| --- | --- | --- | --- |
| GET | `/api/followups` | — | `page`, `limit`, optional `leadId`, `mine=true`, `status` |
| POST | `/api/followups` | `followups:create` | `leadId`, `title`, `dueAt`, optional `responsibleUserId` |
| PATCH | `/api/followups/:id` | `followups:update` | `dueAt` |
| POST | `/api/followups/:id/complete` | `followups:update` | none |

Writes require CSRF. `dueAt` is an ISO 8601 timestamp with an explicit timezone
and is stored in UTC. The title is required and limited to 200 characters.
Responsibility defaults to the caller. Callers with `leads:assign` may also
choose the lead's current active assignee. Lead reassignment does not rewrite
existing follow-up ownership.

The list returns `{ followups, hasMore }`, ordered by due time then ID. The
optional status filter accepts `OPEN` (both upcoming and overdue), `UPCOMING`,
`OVERDUE`, and `COMPLETED`. Open
follow-ups become overdue at `dueAt`; completed follow-ups remain completed.
Each record includes `id`, `title`, `lead: { id, contactName }`,
`responsibleUser: { id, name, email }`, `dueAt`, `completedAt`, `createdAt`,
`updatedAt`, and `status`. Writes return `{ followup }` (201 for create, 200
otherwise). Completion is idempotent and records a single completion timestamp.
Completed records remain in history and cannot be rescheduled.
Due-state reminders appear in the application through the follow-up list and
dashboard snapshot. There is no scheduled email or push reminder, cancellation,
or automatic creation of a lead interaction at completion.

Invalid input returns `422 VALIDATION_ERROR`; inaccessible or missing scoped
records return `404`; an ineligible assignee returns
`403 FOLLOWUP_ASSIGNEE_NOT_ALLOWED`. Rescheduling a completed record returns
`409 FOLLOWUP_COMPLETED`; conflicting concurrent writes can return
`409 FOLLOWUP_CONFLICT` and may be retried after refreshing.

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

Set `TEST_DATABASE_URL` in the environment as shown above or in `backend/.env.local`.
Tests apply migrations to that database and truncate test records, so it must
never point at development or production data.
