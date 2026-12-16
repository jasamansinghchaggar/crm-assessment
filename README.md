# CRM

A Customer Relationship Management and Lead Tracking System for managing leads, customer interactions, follow-ups and sales performance.

## Tech Stack

- Frontend: JavaScript (JSX), React, Vite, Tailwind CSS, shadcn/ui
- Backend: JavaScript (ES modules), Node.js, Express.js
- Database: PostgreSQL, Prisma ORM
- Validation: Zod

## Project Structure

- `frontend/`: The React app starts at `src/main.jsx`. UI components and the theme provider live in `src/components`. See [the design system](frontend/DESIGN_SYSTEM.md) for styling guidance. shadcn/ui generates JSX using the existing `--preset b8NqGxgqFm` configuration.
- `backend/`: `src/server.js` starts the Express app defined in `src/app.js`. The backend keeps separate directories for routes, controllers, services, middleware, validators, and configuration. Prisma reads `prisma/schema.prisma` through `prisma7.config.js` and generates a JavaScript client in `src/generated/prisma`.
- `@/` points to each app's own `src/` directory. Vite resolves it on the frontend. Both backend start scripts preload a Node.js module resolution hook; backend imports include the `.js` extension. Each app's `jsconfig.json` provides the same alias to editors.

## Setup

Use Node.js 22.15+ on the 22.x line, or Node.js 24 or newer, with npm and a PostgreSQL database.

In `backend/`:

```sh
npm ci
cp .env.example .env.local
```

Set `DATABASE_URL` in `.env.local` to your development database. Zod validates the backend environment on startup. The API defaults to port `8000`.

```sh
npm run db:validate
npm run db:generate
npm run dev
```

The API health check is `GET http://localhost:8000/api/health`.

In a separate terminal, from `frontend/`:

```sh
npm ci
cp .env.example .env.local
npm run dev
```

The frontend runs at `http://localhost:5173` by default. Set `VITE_API_URL` if the API runs on a different URL. Run `npm run lint` and `npm run format:check` from either app directory.

## Production

In `frontend/`, set the production `VITE_API_URL` in `.env.prod` or in the build environment. Run `npm ci` and `npm run build`, then serve `dist/` with a static host. Use `npm run preview` to check the build locally.

In `backend/`, set the production environment variables directly or put them in `.env.prod`. Node.js runs the JavaScript source directly; the backend has no compile step.

```sh
npm ci
NODE_ENV=production npm exec -- prisma generate
npm start
```
