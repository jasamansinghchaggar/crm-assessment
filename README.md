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

## Project URL

https://crm.jasaman.xyz

## Deployment

- Vercel builds the Vite site from `frontend/` with `npm run build` and serves `dist/`. The frontend uses `VITE_API_URL=/api`, and `frontend/vercel.json` forwards API requests to `https://yourdomain.com`.
- Set `VITE_SOCKET_URL=https://api.yourdomain.com` on the Vercel build and `COOKIE_DOMAIN=yourdomain.com` on Render to enable direct chat updates. Clear the old CRM cookies and sign in again to receive cookies scoped to both hosts.
- Render runs Express from `backend/`. Build with `npm ci --include=dev && npm run db:generate`, start with `NODE_ENV=production node --import ./src/config/register-alias.js src/server.js`, and use `/api/health` for the HTTP health check.
- Production deploys from `main`. Set Render's `FRONTEND_ORIGIN` and `APP_URL` to `https://yourdomain.com`.
- Run `npm run db:deploy` from `backend/` separately when a release includes migrations.
