# Expense Tracker

A full-stack expense tracking app: React (Vite) frontend, Node.js/Express API and PostgreSQL database.

**Live demo:** https://pro-expense-tracker.pages.dev (runs on free tiers: after a long idle period the first request can be slow)

## Features

- Expenses (with image or PDF receipts), income and transfers between accounts
- Several accounts, each with its own currency and balance
- Categories (defaults plus your own), budgets with alerts, and recurring expenses and income
- Dashboard with charts, reports, and exports to CSV, Excel and PDF
- Notifications and a weekly summary by email
- English and Arabic (right-to-left), light and dark theme, installable on phones
- Email verification, password reset, and secure sessions (rotating refresh tokens)

## Tech stack

- **Frontend:** React 19, Vite, React Router, TanStack Query, Redux Toolkit, Tailwind CSS, Recharts, i18next
- **Backend:** Node.js 22, Express 5, PostgreSQL (`pg`), JWT auth, Zod validation, node-cron
- **Hosting:** Cloudflare Pages (frontend), Render (API), Neon (PostgreSQL), Supabase Storage (files), Brevo (email)
- **Tooling:** ESLint, Prettier, Docker Compose, GitHub Actions, Jest (486 tests), Vitest (53 tests)

How the pieces fit together is described in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), and how it is deployed in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Prerequisites

- Node.js 22+ and npm
- PostgreSQL 15+ (or Docker)
- Git

## Getting started

### 1. Clone and install

```bash
git clone https://github.com/MuhammadGitAcc/Expense-Tracker.git
cd Expense-Tracker
cd backend && npm install
cd ../frontend && npm install
```

### 2. Database

Create a PostgreSQL user and database, or run `docker compose up -d postgres`
(the container listens on port 5433).

```sql
CREATE USER expense_user WITH PASSWORD 'your_password';
CREATE DATABASE expense_tracker OWNER expense_user;
```

### 3. Environment files

```bash
cp backend/.env.example backend/.env     # then edit DATABASE_URL and the JWT secrets
cp frontend/.env.example frontend/.env
```

### 4. Run

```bash
# terminal 1
cd backend && npm run dev     # API on http://localhost:5000

# terminal 2
cd frontend && npm run dev    # app on http://localhost:5173
```

### Everything in Docker

`docker compose up --build` starts PostgreSQL, the API and the frontend behind nginx. Open http://localhost:8080.

## Tests

```bash
cd backend && npm test      # needs TEST_DATABASE_URL in backend/.env (a database whose name ends in _test)
cd frontend && npm test
```

The test database must have the migrations applied: run `npm run migrate` once with `DATABASE_URL` pointing at it (see [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md)).

## Useful scripts

| Where    | Command           | What it does                  |
| -------- | ----------------- | ----------------------------- |
| backend  | `npm run dev`     | Start API with auto-reload    |
| backend  | `npm run migrate` | Run database migrations       |
| backend  | `npm run seed`    | Insert default data           |
| backend  | `npm test`        | Run backend tests             |
| frontend | `npm run dev`     | Start the dev server          |
| frontend | `npm run build`   | Production build              |
| both     | `npm run lint`    | Lint the code                 |
| both     | `npm run format`  | Format the code with Prettier |

## Project structure

```
backend/    Express API (routes, controllers, services, repositories)
frontend/   React app (pages, features, components)
docs/       Architecture, deployment, contributing, database schema and API reference
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Deployment and operations](docs/DEPLOYMENT.md)
- [Contributing](docs/CONTRIBUTING.md)
- [Database schema](docs/DATABASE_SCHEMA.md)
- [API reference](docs/API_REFERENCE.md)

## License

MIT
