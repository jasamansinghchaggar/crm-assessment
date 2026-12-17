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
and `role: { id, name }`.

Both lists accept positive integer `page` and `limit` query parameters
(defaults `1` and `20`; maximum page `1000000`, maximum limit `100`).
Invalid parameters return `422 VALIDATION_ERROR`.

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
