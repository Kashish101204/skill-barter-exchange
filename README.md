# Skill Barter Exchange Platform

Production-ready full-stack app: React + Node/Express + PostgreSQL,
built milestone by milestone with every feature tested end-to-end
against a real database before moving on.

## Milestones
1. **Authentication** - JWT access + httpOnly-cookie refresh tokens, bcrypt, protected routes
2. **Skills Marketplace** (backend) - CRUD, categories, full-text search, filters, pagination
3. **Barter Exchange Workflow** - send/accept/reject/cancel/counter-offer, two-sided completion, transactional state machine
4. **Production hardening** - reviews & ratings, notifications, aggregate dashboard, rate limiting, responsive UI, deployment configs

## Local setup

**Backend**
```bash
cd backend
npm install
cp .env.example .env      # fill in a real DATABASE_URL + JWT secrets
npm run migrate           # idempotent - safe to re-run after every milestone
npm run dev                # http://localhost:5000
```

**Frontend**
```bash
cd frontend
npm install
cp .env.example .env       # VITE_API_BASE_URL=http://localhost:5000/api
npm run dev                 # http://localhost:5173
```

## Deployment

### Backend → Railway
1. Create a new Railway project, add a **PostgreSQL** plugin.
2. Add a service from this repo's `backend/` folder (Railway auto-detects Node via Nixpacks; `railway.json` pins the start command).
3. Set environment variables on the service (Variables tab):
   - `DATABASE_URL` → reference the Postgres plugin's `DATABASE_URL` variable
   - `NODE_ENV=production`
   - `PGSSL=true`
   - `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` → generate with `openssl rand -hex 32`
   - `JWT_ACCESS_EXPIRES_IN=15m`, `JWT_REFRESH_EXPIRES_IN=7d`
   - `CLIENT_ORIGIN` → your Vercel URL (set after step below)
4. Run the migration once against the Railway database: either use Railway's one-off command runner (`npm run migrate`), or run it locally with `DATABASE_URL` pointed at Railway's connection string.
5. Deploy. Confirm `GET /health` returns `200`.

### Frontend → Vercel
1. Import `frontend/` as the project root.
2. Framework preset: Vite.
3. Set `VITE_API_BASE_URL` to `https://<your-railway-app>.up.railway.app/api`.
4. Deploy. `vercel.json` handles SPA fallback routing so refreshing `/requests` or `/dashboard` doesn't 404.
5. Go back to Railway and set `CLIENT_ORIGIN` to the Vercel URL, redeploy the backend so CORS allows it.

## What's where
- `backend/src/db/schema.sql` - the entire database schema, idempotent, safe to re-run
- `backend/src/{controllers,models,routes,validators}/` - one set of four files per domain (auth, skill, category, barterRequest, review, notification, user)
- `backend/src/middleware/` - auth guard, validation, rate limiting, central error handler
- `frontend/src/pages/` - Login, Register, Dashboard, BarterDashboard
- `frontend/src/components/{barter,reviews,notifications,common,layout}/` - grouped by feature domain

See the chat responses for full architecture reasoning, the ER diagram, ACID/transaction explanations, and scalability notes.
