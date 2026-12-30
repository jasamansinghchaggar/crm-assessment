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

## Project URLs
- Production: https://crm.jasaman.xyz
- Staging and demo: https://stagging.crm.jasaman.xyz

## Deployment

- Vercel builds the Vite site from `frontend/` with `npm run build` and serves `dist/`. The frontend uses `VITE_API_URL=/api`. The rewrites in `frontend/vercel.json` forward each site's API requests to its matching Render service.
- Render runs Express from `backend/`. Build with `npm ci --include=dev && npm run db:generate`, start with `NODE_ENV=production node --import ./src/config/register-alias.js src/server.js`, and use `/api/health` for the HTTP health check.
- Production uses `main` and `api.crm.jasaman.xyz`; staging uses `dev` and `api.stagging.crm.jasaman.xyz`. Each Render service uses the matching frontend URL for `FRONTEND_ORIGIN` and `APP_URL` and its own PostgreSQL configuration. Staging also sets `APP_ENV=staging` on Render and `VITE_APP_ENV=staging` on Vercel.
- Run `npm run db:deploy` from `backend/` against the intended database separately when a release includes migrations.
