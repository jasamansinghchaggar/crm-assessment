# CRM API

All routes start with `/api`. Requests and responses use JSON.

## Common rules

| Cookie          | Purpose                              | Lifetime                     | Path        |
| --------------- | ------------------------------------ | ---------------------------- | ----------- |
| `access_token`  | Authenticates requests               | 15 minutes                   | `/`         |
| `refresh_token` | Refreshes an active session          | 7 days; 30 with `rememberMe` | `/api/auth` |
| `csrf_token`    | Verifies cookie-authenticated writes | Same as the refresh session  | `/`         |

- In the browser, use `credentials: "include"`. The server checks both the access token and its session. Activity does not extend session expiry.
- For cookie-authenticated writes, copy `csrf_token` into `x-csrf-token`. If sent, `Origin` must match the configured frontend origin.
- Public login, registration, password recovery, and invitation verification don't need CSRF.
- Permissions use `resource:action` names and are read from the database on each authenticated request.
- Paginated lists use `page` (default `1`, max `1,000,000`) and `limit` (default `20`, max `100`). `hasMore` indicates another page.

| Response                                    | JSON shape / meaning                                            |
| ------------------------------------------- | --------------------------------------------------------------- |
| Success                                     | `{ success: true, message, data }` (`/api/health` omits `data`) |
| Error                                       | `{ success: false, message, error: { code, details? } }`        |
| `401 UNAUTHENTICATED`                       | Missing or invalid authentication                               |
| `403 FORBIDDEN`                             | Missing required permission                                     |
| `403 CSRF_TOKEN_INVALID` / `INVALID_ORIGIN` | Missing or invalid CSRF token / untrusted origin                |
| `422 VALIDATION_ERROR`                      | Invalid input; `error.details` lists `{ field, message }`       |
| `429 RATE_LIMITED`                          | Too many requests                                               |

## Health and authentication

| Route                             | Access           | Input                                                            |
| --------------------------------- | ---------------- | ---------------------------------------------------------------- |
| `GET /api/health`                 | Public           | —                                                                |
| `POST /api/auth/login`            | Public           | `email`, `password`, optional `rememberMe`                       |
| `POST /api/auth/register`         | Invitation token | `token`, `password`, optional `name`                             |
| `POST /api/auth/refresh`          | Refresh cookie   | —                                                                |
| `POST /api/auth/logout`           | Current session  | —                                                                |
| `GET /api/auth/me`                | Authenticated    | —                                                                |
| `PATCH /api/auth/profile`         | Authenticated    | `name`                                                           |
| `POST /api/auth/forgot-password`  | Public           | `email`                                                          |
| `POST /api/auth/reset-password`   | Reset token      | `token`, `password`                                              |
| `PATCH /api/auth/change-password` | Authenticated    | `currentPassword`, `newPassword`, optional `revokeOtherSessions` |

- Login sets all three cookies. The returned `data.user` includes `id`, `email`, `name`, `status`, `role: { id, name, systemKey, scope }`, and `permissions`.
- Refresh rotates the refresh token and returns the current user. Reusing a rotated token returns `401 INVALID_REFRESH_TOKEN`.
- Password recovery returns the same message whether or not the email exists. Reset links are single-use, expire after 15 minutes, and revoke all sessions when used successfully.
- Password changes keep the current session. `revokeOtherSessions` defaults to `true`.
- Profile updates change the caller's name. Email updates are rejected.

### Staging demo

| Route                      | Input                                | Behavior                                                                           |
| -------------------------- | ------------------------------------ | ---------------------------------------------------------------------------------- |
| `POST /api/auth/demo`      | No body; configured staging `Origin` | Starts a `SALES_REP` demo session                                                  |
| `POST /api/auth/demo/role` | `{ role }` and CSRF                  | Revokes the old demo session and sets replacement cookies with the original expiry |

- Demo routes are mounted only on staging (`crm_demo`); otherwise they return `404`. Use an access-protected staging deployment. Staging does not send email.
- Allowed roles: `ADMIN`, `SALES_MANAGER`, `SALES_REP`, `VIEWER`. Switching with a regular session returns `403`; an invalid role returns `422`.
- Both routes return `{ user }`. They and `/api/auth/me` and `/api/auth/refresh` set `user.isDemo: true` for demo sessions only.

### Sessions

| Route                           | Behavior                                                          |
| ------------------------------- | ----------------------------------------------------------------- |
| `GET /api/auth/sessions`        | Lists the caller's active sessions                                |
| `DELETE /api/auth/sessions/:id` | Revokes an owned session; clears cookies if it is the current one |
| `POST /api/auth/logout-all`     | Signs the caller out everywhere                                   |

- Session rows expose `id`, `userAgent`, `ipAddress`, `createdAt`, `lastUsedAt`, `expiresAt`, and `current`. Token hashes are omitted.
- Deleting another user's session returns `404 SESSION_NOT_FOUND`.

## Invitations

| Route                              | Access         | Input or result                                                       |
| ---------------------------------- | -------------- | --------------------------------------------------------------------- |
| `GET /api/invitations/roles`       | `users:invite` | `{ roles }` with assignable `{ id, name }` entries                    |
| `GET /api/invitations`             | `users:invite` | `{ invitations, hasMore }`, newest first, limited to assignable roles |
| `POST /api/invitations`            | `users:invite` | `email`, `roleId`                                                     |
| `POST /api/invitations/verify`     | Public         | `token`                                                               |
| `POST /api/invitations/:id/resend` | `users:invite` | No body; revokes the previous outstanding invitation                  |
| `POST /api/invitations/:id/revoke` | `users:invite` | No body; marks the invitation revoked and disables the link           |

- Invitations expire after 24 hours. Verification does not consume the token.
- History shows `id`, `email`, `role: { id, name }`, `createdAt`, `expiresAt`, `status`, `canResend`, and `canRevoke`. Statuses: `PENDING`, `EXPIRED`, `ACCEPTED`, `REVOKED`. Tokens and hashes are omitted.
- Revoking is idempotent. Unknown IDs return `404 INVITATION_NOT_FOUND`; accepted invitations return `409 INVITATION_ALREADY_ACCEPTED`.
- Assigning a role requires every permission it grants. Otherwise, the API returns `403 ROLE_NOT_ALLOWED`, including when the caller can no longer assign a role on an invitation they try to revoke.

## Team and departments

| Route                         | Permission           | Input or result                                       |
| ----------------------------- | -------------------- | ----------------------------------------------------- |
| `GET /api/users`              | `users:read`         | `{ users, hasMore }`; non-deleted users, newest first |
| `PATCH /api/users/:id`        | `users:update`       | Any of `name`, `departmentId`, `roleId`, `status`     |
| `GET /api/departments`        | `departments:read`   | `{ departments, hasMore }`, sorted by name            |
| `POST /api/departments`       | `departments:create` | `name`, optional `description`                        |
| `PATCH /api/departments/:id`  | `departments:update` | `name` and/or `description`                           |
| `DELETE /api/departments/:id` | `departments:delete` | Unassigns users from the department                   |

- User rows include `id`, `email`, `name`, `status`, `role: { id, name }`, and `department: { id, name }` or `null`.
- User updates require at least one known field. `name` and `departmentId` accept a string or `null`. Allowed statuses: `ACTIVE`, `INACTIVE`, `SUSPENDED`.
- Inactivating or suspending a user revokes their sessions. Users cannot change their own role or inactivate or suspend themselves. Role changes follow invitation delegation rules.
- Department rows include `id`, `name`, `description`, `memberCount`, `createdAt`, and `updatedAt`.
- Department names are required, trimmed, and unique ignoring case. Descriptions are limited to 500 characters; empty descriptions become `null`. Deleting a department leaves its users and leads in place.

### Individual user permissions

Both routes require `users:read` and `users:update`.

| Route                            | Input or result                                                                 |
| -------------------------------- | ------------------------------------------------------------------------------- |
| `GET /api/users/:id/permissions` | Permission catalog, `inheritedPermissions`, `effectivePermissions`, `overrides` |
| `PUT /api/users/:id/permissions` | Complete `{ overrides: [{ permission, allowed }] }` set                         |

- Omit an override to inherit that permission again. An empty list restores all role defaults. Changing a user's role clears their overrides.
- Callers cannot edit their own overrides, grant permissions they lack, or manage users with broader access. `ADMIN`, pending, and deleted users cannot receive overrides.

## Roles

| Route                        | Permission     | Input or result                                                  |
| ---------------------------- | -------------- | ---------------------------------------------------------------- |
| `GET /api/roles`             | `roles:read`   | Paginated `{ roles, hasMore }` management directory              |
| `GET /api/roles/permissions` | `roles:read`   | `{ permissions }` with `{ name, description }` entries           |
| `GET /api/roles/:id`         | `roles:read`   | `{ role }`, same fields as the directory                         |
| `POST /api/roles`            | `roles:create` | `name`, optional `description` and `permissions`; `201 { role }` |
| `PATCH /api/roles/:id`       | `roles:update` | Any of `name`, `description`, `permissions`                      |
| `DELETE /api/roles/:id`      | `roles:delete` | `{ role: { id } }`                                               |

- Role rows include `id`, `name`, `description`, `isSystem`, `systemKey`, `scope`, sorted `permissions`, `userCount`, `pendingInvitationCount`, `createdAt`, and `updatedAt`.
- Names are trimmed (1–100 characters). Descriptions have a 500-character limit; empty becomes `null`. `permissions` defaults to `[]` on create and replaces the full set on update. Duplicate or unknown permissions are rejected.
- Built-in roles cannot be changed or deleted through the API. Custom roles use `OWN` scope and are ineligible as lead assignees.
- Callers cannot edit or delete their own role, manage a role with broader permissions, or grant a permission they lack. Use `/api/invitations/roles` for assignable role pickers.

| Status | Code                           | When                                                                                                                        |
| ------ | ------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| 403    | `SYSTEM_ROLE_PROTECTED`        | Editing or deleting a built-in role                                                                                         |
| 403    | `SELF_ROLE_NOT_ALLOWED`        | Editing or deleting your own role                                                                                           |
| 403    | `ROLE_ACCESS_NOT_ALLOWED`      | Role has broader permissions than the caller                                                                                |
| 403    | `PERMISSION_GRANT_NOT_ALLOWED` | Caller lacks a permission they tried to grant                                                                               |
| 403    | `ROLE_NOT_ALLOWED`             | Caller cannot assign that role                                                                                              |
| 404    | `ROLE_NOT_FOUND`               | Role does not exist                                                                                                         |
| 409    | `ROLE_ALREADY_EXISTS`          | Normalized name is taken                                                                                                    |
| 409    | `ROLE_IN_USE`                  | Users or invitations still reference the role; details include `userCount`, `pendingInvitationCount`, and `invitationCount` |
| 409    | `ROLE_CONFLICT`                | Concurrent role change; refresh and retry                                                                                   |

## Dashboard

| Route                          | Access                                           | Result                                                               |
| ------------------------------ | ------------------------------------------------ | -------------------------------------------------------------------- |
| `GET /api/dashboard/summary`   | `dashboard:read`                                 | `{ summary }`, with sections based on permissions                    |
| `GET /api/dashboard/followups` | `dashboard:read`, `leads:read`, `followups:read` | `{ upcoming, overdue, completed, total, asOf }`; no query parameters |

| `summary` field                      | Additional access                                              | Contents                                                                                       |
| ------------------------------------ | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `leads`                              | `leads:read`                                                   | `{ total, byStatus }`                                                                          |
| `team`, `invitations`, `departments` | `users:read`, `users:invite`, `departments:read`, respectively | Summary for each resource                                                                      |
| `pipelineValue`                      | `leads:read`                                                   | `{ total, leadCount, missingValueCount, byStage }`; each open stage has `{ value, leadCount }` |
| `performance`                        | `leads:read`, `reports:read`                                   | `{ scope, overall, representatives }`                                                          |
| `ownPerformance`                     | `leads:read` and `SALES_REP`                                   | Performance for the caller's own leads                                                         |
| `conversion`                         | `leads:read`                                                   | `{ period?, from, to, label, start, end, won, lost, closed, rate }`                            |

- Reporting windows use Asia/Kolkata (IST). Pass `period=YYYY-MM` or both `from=YYYY-MM&to=YYYY-MM` (inclusive months). Default: current IST month. Invalid ranges or unknown parameters return `422`.
- Conversion counts currently won or lost leads with `closedAt` in `[start, end)`, expressed in UTC. `period` appears only for single-month results. `closed = won + lost`; `rate` is `won / closed` or `null` when none closed.
- Pipeline value is a current snapshot. It sums `NEW` through `NEGOTIATION`. Closed value includes both `WON` and `LOST` within the reporting window. Values are two-decimal strings in INR; missing values count as zero.
- Performance scope is `OWN`, `DEPARTMENT`, or `ORGANIZATION`. Metrics: `won`, `lost`, `rate`, `closedValue`, `openPipelineValue`, and `closedByStage` (`WON` and `LOST`, each `{ count, value }`).
- Representative rows add `assigneeId` and `assigneeName`. They cover current open leads and leads closed within the window. All aggregates respect lead visibility and use the current assignee (`null` means unassigned).
- Follow-up counts cover visible leads, regardless of assignee or reporting window. At UTC `asOf`, open items due later are upcoming; items due at or before it are overdue. Completed items count once, in their own bucket.

## Leads

| Route                             | Permission     | Input or result                                                             |
| --------------------------------- | -------------- | --------------------------------------------------------------------------- |
| `GET /api/leads`                  | `leads:read`   | `{ leads, hasMore }`; see filters below                                     |
| `POST /api/leads`                 | `leads:create` | `contactName` plus `email` or `phone`; optional fields below                |
| `GET /api/leads/:id`              | `leads:read`   | Lead with stage and assignment history, newest first                        |
| `PATCH /api/leads/:id`            | `leads:update` | Editable lead fields; use separate routes for stage and assignee            |
| `PATCH /api/leads/:id/assignment` | `leads:assign` | `{ assignedToId }`                                                          |
| `PATCH /api/leads/:id/stage`      | `leads:update` | `{ stage }`                                                                 |
| `GET /api/leads/assignees`        | `leads:assign` | `{ assignees }` with eligible reps' `id`, `name`, `email`, and `department` |

| Role            | Visible leads                                                                                                                      |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `ADMIN`         | All leads                                                                                                                          |
| `SALES_MANAGER` | Unassigned leads and leads assigned to non-deleted users in their department. Without a department: unassigned and own leads only. |
| `SALES_REP`     | Leads assigned to themselves                                                                                                       |
| `VIEWER`        | All leads, read-only                                                                                                               |

- Optional create fields: `company`, `jobTitle`, `source`, `value`, `notes`, `assignedToId`. Emails are lowercased; other strings are trimmed. Empty optional strings become `null`.
- Lead responses include `id`, contact fields, `source`, `stage`, `value`, `notes`, `closedAt`, `createdAt`, `updatedAt`, `assignedTo`, and `createdBy`. `value` is a two-decimal string or `null`. `assignedTo` includes the department when set.
- Leads must keep at least one contact method. New leads start in `NEW`. Reps creating leads become their owners. Admins and managers can assign active reps in scope.
- Stages: `NEW`, `CONTACTED`, `QUALIFIED`, `PROPOSAL`, `NEGOTIATION`, `WON`, `LOST`. Moving to `WON` or `LOST` sets `closedAt`; reopening clears it.
- Assignment and stage changes write history; repeats are no-ops. Assignment history records the previous assignee, new assignee, actor, and timestamp.

| List filter                       | Meaning                                                                                                  |
| --------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `q`                               | Searches name, email, phone, company, and job title, ignoring case                                       |
| `stage`, `source`                 | Filter by stage or source; source ignores case                                                           |
| `assignedToId`, `unassigned=true` | Filter by assignee or show only unassigned leads; cannot be combined                                     |
| `sort`, `order`                   | `createdAt`, `updatedAt`, `value`, `contactName`, or `stage`; `asc` or `desc` (default `createdAt desc`) |
| `page`, `limit`                   | Standard pagination                                                                                      |

| Status | Code                     | When                                                         |
| ------ | ------------------------ | ------------------------------------------------------------ |
| 403    | `ASSIGNMENT_NOT_ALLOWED` | A rep tried to assign another user                           |
| 403    | `ASSIGNEE_NOT_ALLOWED`   | Assignee is ineligible or outside scope                      |
| 404    | `LEAD_NOT_FOUND`         | Lead is missing or outside scope                             |
| 409    | `DUPLICATE_LEAD`         | Normalized email **and** company match another lead in scope |

### Interactions

| Route                              | Permission     | Input or result                                                           |
| ---------------------------------- | -------------- | ------------------------------------------------------------------------- |
| `GET /api/leads/:id/interactions`  | `leads:read`   | `{ interactions, hasMore }`; paginated, `occurredAt` then `id` descending |
| `POST /api/leads/:id/interactions` | `leads:update` | `type`, `description`, `occurredAt`; returns `201 { interaction }`        |

- Interactions are append-only and follow the same lead visibility rules.
- Types: `CALL`, `MEETING`, `FOLLOW_UP`, `NOTE`. `description` is 1–5,000 characters after trimming. `occurredAt` needs an ISO 8601 timezone and is stored in UTC.
- Each row includes `id`, `type`, `description`, `occurredAt`, `createdAt`, and `author: { id, name, email }`. The session sets the author; `authorId` and `followUpId` are not accepted in the body.

## Follow-up Management

All routes require `leads:read` and `followups:read`, and follow lead visibility.

| Route                              | Additional permission | Input or result                                                                     |
| ---------------------------------- | --------------------- | ----------------------------------------------------------------------------------- |
| `GET /api/followups`               | —                     | `page`, `limit`, optional `leadId`, `mine=true`, `status`; `{ followups, hasMore }` |
| `POST /api/followups`              | `followups:create`    | `leadId`, `title`, `dueAt`, optional `responsibleUserId`; `201 { followup }`        |
| `PATCH /api/followups/:id`         | `followups:update`    | `dueAt`; `{ followup }`                                                             |
| `POST /api/followups/:id/complete` | `followups:update`    | No body; `{ followup }`                                                             |

- `title` is required (max 200 characters). `dueAt` needs an ISO 8601 timezone and is stored in UTC.
- Responsibility defaults to the caller. With `leads:assign`, the active lead assignee can be selected. Lead reassignment does not change follow-up ownership.
- Lists sort by due time, then ID. Status filters: `OPEN` (upcoming and overdue), `UPCOMING`, `OVERDUE`, `COMPLETED`. Open records become overdue at `dueAt`.
- Rows include `id`, `title`, `lead: { id, contactName }`, `responsibleUser: { id, name, email }`, `dueAt`, `completedAt`, `createdAt`, `updatedAt`, and `status`.
- Completion is idempotent. Completed records stay in history and cannot be rescheduled. Reminders appear in the app; there is no email or push reminder, cancellation, or automatic lead interaction.

| Status | Code                            | When                                          |
| ------ | ------------------------------- | --------------------------------------------- |
| 403    | `FOLLOWUP_ASSIGNEE_NOT_ALLOWED` | Selected assignee is ineligible               |
| 404    | `LEAD_NOT_FOUND`                | Lead is missing or outside scope              |
| 404    | `FOLLOWUP_NOT_FOUND`            | Follow-up is missing or outside scope         |
| 409    | `FOLLOWUP_COMPLETED`            | Attempted to reschedule a completed follow-up |
| 409    | `FOLLOWUP_CONFLICT`             | Concurrent write; refresh and retry           |

## Chat

All routes require `chat:read`. Only participants can access a conversation, including admins.

| Route                                       | Additional permission | Input                | Success `data`                       |
| ------------------------------------------- | --------------------- | -------------------- | ------------------------------------ |
| `GET /api/chat/conversations`               | —                     | `page`, `limit`      | `200 { conversations, hasMore }`     |
| `GET /api/chat/participants`                | `chat:send`           | `page`, `limit`, `q` | `200 { participants, hasMore }`      |
| `POST /api/chat/conversations`              | `chat:send`           | `{ participantIds }` | `201 { conversation }`               |
| `GET /api/chat/conversations/:id/messages`  | —                     | `page`, `limit`      | `200 { messages, hasMore }`          |
| `POST /api/chat/conversations/:id/messages` | `chat:send`           | `{ body }`           | `201 { message }`                    |
| `PATCH /api/chat/conversations/:id/read`    | —                     | `{ messageId }`      | `200 { conversationId, lastReadAt }` |

- Create takes 1–19 distinct IDs of active, non-deleted users with `chat:read`. The caller is added automatically. Each successful request starts a new conversation.
- The participant picker lists eligible teammates other than the caller as `{ id, name, email }`, sorted by name then ID. `q` searches name or email, ignoring case.
- Conversation fields: `id`, `createdAt`, `updatedAt`, `participants: [{ id, name }]`, `latestMessage`, and the caller's `lastReadAt`. A missing latest message or read marker is `null`.
- Message fields: `id`, `conversationId`, `senderId`, `body`, `createdAt`. The session sets the sender. Plain-text bodies are 1–5,000 characters after trimming.
- Conversations sort by `updatedAt`, then `id`, descending. Sending a message updates activity. Messages sort by `createdAt`, then `id`, descending. Dates use ISO format.
- Mark read uses the timestamp of a message in that conversation. Older or repeated requests never move the marker backward.
- Sends are limited to 30 requests per minute per user across conversations, in addition to the global limit.
- The seed grants both chat permissions to `ADMIN`, `SALES_MANAGER`, and `SALES_REP`. Run `npm run db:seed` against an existing database to add them.

| Status | Code                           | When                                                        |
| ------ | ------------------------------ | ----------------------------------------------------------- |
| 404    | `CONVERSATION_NOT_FOUND`       | Missing conversation or caller is not a participant         |
| 404    | `MESSAGE_NOT_FOUND`            | Message is not in that conversation                         |
| 422    | `CHAT_PARTICIPANT_UNAVAILABLE` | Invitee is missing, inactive, deleted, or lacks `chat:read` |

### Realtime chat

Connect with a Socket.IO client using `/socket.io` on the backend host (local: `http://localhost:8000`; production: `https://api.crm.jasaman.xyz`). The handshake needs the `access_token` cookie, `chat:read`, and an `Origin` matching `FRONTEND_ORIGIN`. Use `withCredentials: true` in the browser.

| Event                  | Payload                          | Who receives it                                                  |
| ---------------------- | -------------------------------- | ---------------------------------------------------------------- |
| `conversation:updated` | `{ conversationId }`             | Participants when a conversation is created or a message is sent |
| `message:new`          | `{ message }`                    | Participants after a message is saved                            |
| `message:read`         | `{ conversationId, lastReadAt }` | The reader's devices after marking a message read                |

- Use the REST API for writes. Events are best-effort; refetch after connecting or reconnecting.
- Handshake errors use `connect_error`. `error.data.code` is `UNAUTHENTICATED` for invalid credentials or `FORBIDDEN` without `chat:read`. An origin rejection is a transport error.
- Logout, logout-all, explicit session revocation, and token or session expiry close the affected sockets. On expiry, refresh over HTTP before connecting again.
- With the production HTTP rewrite, a host-only cookie issued through `crm.jasaman.xyz` is not sent to `api.crm.jasaman.xyz`. Set `COOKIE_DOMAIN=crm.jasaman.xyz`, then clear the old CRM cookies and sign in again.

## Running the tests

From `backend/`, run the Node.js/Supertest suite against an isolated PostgreSQL database:

```bash
TEST_DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/crm_test?schema=public" npm test
```

- You can also set `TEST_DATABASE_URL` in `backend/.env.local`.
- Tests apply migrations and truncate records. Use a dedicated test database.
