# Architecture

## System overview

```mermaid
flowchart LR
  subgraph Browser
    SPA["React app"]
  end
  subgraph Cloudflare
    Pages["Pages: static files<br/>+ headers (CSP)"]
    Proxy["Pages Function<br/>proxy for /api and /uploads"]
  end
  subgraph Render
    API["Express API"]
    Jobs["Scheduled jobs<br/>(node-cron, same process)"]
  end
  DB[("PostgreSQL<br/>Neon")]
  Files[("Supabase Storage<br/>receipts, avatars")]
  Mail["Brevo SMTP"]

  SPA --> Pages
  SPA -- "/api/v1/..." --> Proxy --> API
  API --> DB
  API --> Files
  API --> Mail
  Jobs --> DB
  Jobs --> Mail
```

The browser only talks to the Cloudflare site. The proxy function forwards API calls to the backend, so the login cookie is first-party, no CORS is needed, and the Content-Security-Policy can use `connect-src 'self'`. See [DEPLOYMENT.md](DEPLOYMENT.md) for the services and their settings.

## Backend (`backend/`)

Node.js with Express 5 and plain `pg` (no ORM). A request goes through these layers:

```
routes -> validators (Zod) -> controllers -> services -> repositories -> PostgreSQL
```

- **routes**: URL to handler, with the middleware each route needs (authentication, roles, rate limits, validation).
- **controllers**: read the request, call a service, shape the response. No business rules.
- **services**: business rules (balances, budget alerts, recurring schedules, exports). They are the unit-tested layer.
- **repositories**: all SQL. Every query on user data filters by `user_id`, so one user can never read another user's rows.
- **config**: environment validation (Zod, the app refuses to start with a bad configuration), the database pool, logging, API docs.
- **jobs**: the scheduled tasks (below).

Conventions: money is `NUMERIC` in the database and a string in the API (`"50.00"`), so no floating point errors; dates are UTC calendar dates; every response has the same envelope (`success`, `message`, `data`, `meta`); API responses are sent with `Cache-Control: no-store`.

### Authentication

- Passwords are hashed with bcrypt. New accounts verify their email with a code (stored hashed, with an expiry). Password reset uses a single-use token.
- Login returns a short-lived access token (JWT) in the response body. A long-lived refresh token travels in an `httpOnly` cookie limited to `/api/v1/auth` (`SameSite=None; Secure` in production), so JavaScript cannot read it.
- The refresh token is **rotated** on every use and only its hash is stored (`refresh_tokens`). If a token that was already used is presented again, the server treats it as stolen and revokes every token of that user.
- When the access token expires, the frontend calls the refresh endpoint once and retries the request.

### Scheduled jobs

Four jobs run inside the API process with `node-cron` (UTC):

| Job                    | Schedule     | What it does                                          |
| ---------------------- | ------------ | ----------------------------------------------------- |
| recurring-transactions | 00:05 daily  | Creates the expenses and incomes that are due         |
| budget-alerts          | 00:10 daily  | Finds budgets that crossed their alert level          |
| weekly-summary         | Monday 08:00 | Notification and email with last week's numbers       |
| cleanup                | 03:30 daily  | Removes expired codes, tokens and unverified accounts |

Each job also runs once at startup, so a day missed while the free host was asleep is caught up. They are safe to run twice: marks in the database (`weekly_summaries`, per-day checks, a database lock for concurrent runs) prevent duplicates.

### Files

`backend/src/services/storage/` has two drivers behind one interface: `local` (disk, for development and tests) and `supabase` (production), chosen by `STORAGE_DRIVER`. Receipts are private: only the API reads the bucket, after checking that the receipt belongs to the signed-in user. Avatars are served through `/uploads/avatars/...` with a long cache header.

### Notifications

The backend stores a notification as a type, an English text (fallback) and `params`, the raw values (week, amounts, category, percentage). The frontend builds the sentence from `params` in the language selected on the device (`frontend/src/features/notifications/notificationText.js`). Older rows without `params` show their stored text.

### Security measures

Helmet headers, a CORS allowlist (`CORS_ORIGIN`), rate limits per client (300 requests and 10 sign-in, registration or password attempts per 15 minutes by default, lower for exports), input validation on every route, ownership checks in every query, private receipts, secrets only in environment variables. Behind the Cloudflare proxy the real visitor is identified through a shared-secret header (see [DEPLOYMENT.md](DEPLOYMENT.md)).

## Frontend (`frontend/`)

React 19 with Vite and Tailwind CSS.

```
src/
  api/          one small module per API area, on a shared axios client
  app/          providers, the TanStack Query client, the Redux store
  components/   UI building blocks (ui/), shared pieces (common/), layout
  features/     feature code: forms, lists, charts, hooks (expenses, budgets, ...)
  pages/        one component per route, loaded lazily
  hooks/        reusable hooks (auth, theme, local storage, ...)
  i18n/         en.json and ar.json
  utils/        formatting (money, dates), validators, constants
```

- **Server state** lives in TanStack Query (caching, refetching, invalidation after a change). **Session and UI state** lives in a small Redux store.
- The access token is kept in memory only, never in `localStorage`. On start the app asks the refresh endpoint whether the cookie is still valid.
- Every page is a separate chunk. Heavy parts below the fold, such as the dashboard charts, load only when they come near the screen.
- **Languages and direction:** English and Arabic (right-to-left). A small inline script in `index.html` applies the saved theme and language before the first paint. The language chosen on a device wins over the profile.
- **Currencies:** every account has its own currency; the dashboard shows one currency at a time.
- Forms use React Hook Form with the same Zod rules as the API.

## Data model

Thirteen tables, created by the migrations in `backend/database/migrations/`: `users`, `refresh_tokens`, `password_reset_tokens`, `email_verification_codes`, `accounts`, `categories`, `expenses`, `incomes`, `transfers`, `budgets`, `recurring_transactions`, `notifications` and `weekly_summaries`. Columns, constraints and indexes are in [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md).

## Testing

- **Backend:** Jest and Supertest against a real PostgreSQL database (unit tests for services, integration tests for every route, security and job tests).
- **Frontend:** Vitest and Testing Library.
- **CI:** GitHub Actions runs lint, migrations on an empty database, all tests and the production build on every push.
