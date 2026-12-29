# CRM

A Customer Relationship Management and Lead Tracking System for managing leads, customer interactions, follow-ups and sales performance.

## Tech Stack

- Frontend: JavaScript, React, Vite, Tailwind CSS, shadcn/ui
- Backend: JavaScript, Node.js, Express.js
- Database: PostgreSQL, Prisma ORM
- Validation: Zod

## Project Structure

- `frontend/` - Frontend application
- `backend/` - Backend application

## Setup

Use Node.js 22.15+ on the 22.x line (or Node.js 24+) and PostgreSQL. Create separate `crm_dev` and `crm_test` databases. The test suite truncates data in the database it targets.

From the repository root, prepare the backend:

```sh
cd backend
npm ci
cp .env.example .env.local
```

Edit `backend/.env.local` before continuing:

| Setting | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection URL for `crm_dev`. |
| `TEST_DATABASE_URL` | PostgreSQL connection URL for the isolated `crm_test` database. |
| `JWT_SECRET` | Private signing secret, at least 32 characters. |
| `PORT` | API port; defaults to `8000`. |
| `FRONTEND_ORIGIN`, `APP_URL` | Allowed browser origin and base URL for invitation and recovery links; default to `http://localhost:5173`. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Resend credentials and sender for invitations and password recovery. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Initial administrator used by the seed script. Replace the example credentials. |
| `COOKIE_DOMAIN`, `COOKIE_SAMESITE`, `TRUST_PROXY` | Cookie domain, SameSite policy, and number of trusted proxy hops. Leave the domain unset locally; defaults are `lax` and `0`. |

Then run:

```sh
npm run db:migrate
npm run db:generate
npm run db:seed
npm run dev
```

In a separate terminal, from the repository root:

```sh
cd frontend
npm ci
cp .env.example .env.local
npm run dev
```

Set `VITE_API_URL` to `http://localhost:8000/api` when using the default backend port. Open `http://localhost:5173` and sign in with the administrator created by the seed script.

## Checks

Run `npm run lint` and `npm test` from `backend/`. The tests apply migrations to `TEST_DATABASE_URL` and exercise the API against that database. Run `npm run lint` and `npm run build` from `frontend/`. The API contract is in [`backend/API.md`](backend/API.md).

## Production deployment

1. Configure the backend service with the production `DATABASE_URL`, `JWT_SECRET`, `RESEND_API_KEY`, verified `EMAIL_FROM`, and the public HTTPS `FRONTEND_ORIGIN` and `APP_URL`. Use host-managed secrets or a private `backend/.env.prod` file. Configure `TRUST_PROXY` to match the actual reverse proxy topology.
2. Back up PostgreSQL. From `backend/`, install dependencies with `npm ci`, run `npm run db:generate`, then apply committed migrations with `npm run db:deploy`. On a new database, set the initial administrator values and run `NODE_ENV=production node --import ./src/config/register-alias.js prisma/seed.js`. Run the backend with `npm start`.
3. Set `VITE_API_URL` to the public HTTPS API URL ending in `/api` before running `npm ci` and `npm run build` from `frontend/`. Vite also reads `frontend/.env.prod` for that build. Serve `frontend/dist/` with an `index.html` fallback for client-side URLs. If serving both on one origin, route `/api` to Express before the frontend fallback.
4. Verify `/api/health`, browser sign-in, a CSRF-protected write, and role-scoped access. Check that invitation and recovery links point to the deployed frontend.

For the simplest cookie setup, expose the browser app and API on the same HTTPS origin and leave `COOKIE_DOMAIN` unset. If using sibling subdomains, set `COOKIE_DOMAIN` to their shared parent so the frontend can read the CSRF cookie. Keep secrets out of frontend environment variables: `VITE_*` values are public in the bundle.
