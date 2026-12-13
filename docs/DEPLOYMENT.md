# Deployment

The app runs on the free tiers of five services. Pushing to `main` deploys it, and nothing is uploaded by hand.

## Overview

```mermaid
flowchart LR
  Browser --> Pages["Cloudflare Pages<br/>React app + proxy function"]
  Pages -- "/api and /uploads (proxied)" --> API["Render<br/>Express API (Docker)"]
  API --> DB[("Neon<br/>PostgreSQL")]
  API --> Files[("Supabase Storage<br/>receipts and avatars")]
  API --> Mail["Brevo<br/>SMTP"]
  Monitor["UptimeRobot"] -- "every 5 minutes" --> API
```

The browser only ever talks to the Cloudflare site. A small function (`frontend/functions/_middleware.js`) forwards `/api` and `/uploads` to the backend, so the login cookie stays first-party, no CORS is involved, and the Content-Security-Policy can say `connect-src 'self'`.

| Service          | What runs there                                                                                      | Plan             | Region           |
| ---------------- | ---------------------------------------------------------------------------------------------------- | ---------------- | ---------------- |
| Cloudflare Pages | The frontend (`frontend/`), the proxy function and the security headers (`frontend/public/_headers`) | Free             | Global           |
| Render           | The backend, built from `backend/Dockerfile`                                                         | Free web service | Ohio (US East)   |
| Neon             | PostgreSQL                                                                                           | Free             | us-east-2 (Ohio) |
| Supabase         | Storage only: the private buckets `receipts` and `avatars`                                           | Free             | East US (Ohio)   |
| Brevo            | Email through its SMTP relay                                                                         | Free             | -                |
| UptimeRobot      | Keep-alive and uptime alerts                                                                         | Free             | -                |

Keep the backend, the database and the file storage in the same region: one request often makes several round trips.

## How a deploy happens

1. A push runs CI (GitHub Actions): backend lint, migrations on an empty database and tests; frontend lint, tests and build.
2. A pull request is squash-merged into `main`.
3. Render rebuilds the Docker image of `backend/` and starts it with `npm run start:prod`, which applies pending migrations, seeds the default categories and starts the server. Cloudflare Pages builds `frontend/` and publishes it.
4. Check the Render logs for `Done. N migration(s) applied.` (or `Database is up to date`) and `PostgreSQL connection OK`, then open `/api/v1/health`.

Migrations only go forward and each file runs in its own transaction under an advisory lock. Write them so the old code still works with the new schema (for example a nullable column), because the old and the new version overlap during a deploy.

## Settings per service

### Render (backend)

- Language: Docker. Branch: `main`. Region: Ohio. Root directory: `backend`. Instance type: Free.
- Docker command: `npm run start:prod`. Health check path: `/api/v1/health`. Auto-deploy: on commit.

| Variable                                  | Value                                                                                                |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                                | `production`                                                                                         |
| `PORT`                                    | `5000`                                                                                               |
| `DATABASE_URL`                            | Neon connection string from the **direct** endpoint (host without `-pooler`), without `?sslmode=...` |
| `DB_SSL`                                  | `true`                                                                                               |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Two different long random strings                                                                    |
| `CORS_ORIGIN`, `FRONTEND_URL`             | `https://pro-expense-tracker.pages.dev` (no trailing slash)                                          |
| `COOKIE_SECURE`                           | `true`                                                                                               |
| `STORAGE_DRIVER`                          | `supabase`                                                                                           |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY`     | Project URL and the secret key (`sb_secret_...`), never the publishable key                          |
| `SMTP_HOST`, `SMTP_PORT`                  | `smtp-relay.brevo.com` and `2525` (free Render instances block ports 25, 465 and 587)                |
| `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`    | Brevo SMTP login, SMTP key and a sender verified in Brevo                                            |
| `LOG_LEVEL`                               | `info`                                                                                               |
| `PROXY_SECRET`                            | A random string shared with Cloudflare (see "Rate limiting behind the proxy")                        |

A random secret can be generated with `openssl rand -hex 32`.

### Cloudflare Pages (frontend)

- Production branch: `main`. Root directory: `frontend`. Build command: `npm run build`. Output directory: `dist`.
- Variables: `NODE_VERSION` = `22`, `API_ORIGIN` = the public Render URL, and `PROXY_SECRET` as a **Secret**.
- Variable changes only apply to new deployments: use **Retry deployment** after changing one.

### Neon

Use the direct connection string, not the pooled one: the migration runner takes a session-level advisory lock, which a pooled connection does not support.

### Supabase

Two private buckets, `receipts` and `avatars`. Only the backend reads and writes them, with the secret key, and it checks ownership before returning a receipt.

### UptimeRobot

One HTTP(s) monitor on `https://<render-url>/api/v1/health/live`, every 5 minutes (the free minimum), with email alerts. It calls Render directly: a request that arrives through the Cloudflare proxy does not wake a sleeping free instance. The route never touches the database, so Neon can still go to sleep.

## Security headers

`frontend/public/_headers` sets the Content-Security-Policy. The only inline script is the theme and language script in `frontend/index.html`, allowed by its SHA-256 hash. If you edit that script, recompute the hash and update `frontend/public/_headers` (and `frontend/nginx.conf`, used by the Docker setup):

```bash
node -e "const fs=require('fs');const h=fs.readFileSync('frontend/index.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];console.log('sha256-'+require('crypto').createHash('sha256').update(h).digest('base64'))"
```

Symptom of an outdated hash: the theme or language flashes on load and the browser console shows `Refused to execute inline script`.

## Rate limiting behind the proxy

The API limits requests per client address. Behind Cloudflare the address Express sees belongs to Cloudflare, not to the visitor. The proxy function therefore sends the visitor in `X-Client-IP` together with `X-Proxy-Secret`, and the backend trusts that header only when the secret equals its own `PROXY_SECRET`. Set the same value on Render and in Cloudflare. Without it nothing breaks, but visitors share rate-limit buckets.

To verify: the `pk=` value in the `ratelimit-policy` response header is the first 12 hex characters of the SHA-256 of the key, written in base64. For your own address:

```bash
printf '%s' "$(curl -4 -s https://ifconfig.me)" | sha256sum | cut -c1-12 | tr -d '\n' | base64; echo
```

It must equal the `pk=` returned by `curl -4 -s -D - -o /dev/null https://<site>/api/v1/categories`.

## Free tier limits and what they mean

| Limit                                                                                 | Effect                                                                               | What this project does                                      |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| Render free instances sleep after 15 minutes without traffic                          | The first request can take about a minute, and through the proxy it fails with a 502 | The monitor pings every 5 minutes                           |
| About 750 free instance hours a month on Render                                       | One always-on service uses about 744                                                 | Only one backend service; check the usage page now and then |
| Render free blocks outbound SMTP on ports 25, 465 and 587                             | Email would never leave                                                              | Brevo on port 2525                                          |
| No persistent disk on Render free                                                     | Uploaded files would vanish on every deploy                                          | Files live in Supabase Storage                              |
| Neon scales to zero after 5 minutes without queries, with a monthly compute allowance | An always-awake database would use up the allowance                                  | The monitor calls a route that does not touch the database  |
| Supabase pauses free projects with little activity for 7 days                         | Uploads and receipts stop until the project is resumed (no data is lost)             | Watch for the warning email and click **Resume project**    |

## Backups and recovery

**Database (Neon).** The free plan keeps a 6-hour history window (capped at 1 GB of changes) and one manual snapshot.

- Instant restore: Neon Console, **Backup & Restore**, pick a time inside the window and restore. It rewinds the `production` branch in place and keeps a backup branch. Check the moment first with **Preview data**, which shows the data as it was without changing anything.
- Before a risky change (a destructive migration, a big import), click **Create** under "Create snapshot" (one slot; scheduled snapshots need a paid plan).
- For a copy that survives longer than 6 hours, dump the database now and then and keep the file private, because it contains user data. Use the direct connection string and a `pg_dump` at least as new as the server:

```bash
pg_dump "$DATABASE_URL" --format=custom --no-owner --file="expense-tracker-$(date +%F).dump"
```

Restore into a new, empty database with `pg_restore --no-owner --dbname "<database url>" <file>`.

**Files (Supabase).** Nothing backs up the buckets. Losing a file loses that receipt or avatar.

## Rollback

- Backend: Render, **Deploys**, **Rollback** on an earlier deploy.
- Frontend: Cloudflare Pages, **Deployments**, roll back to an earlier Production deployment.
- Database migrations only go forward. To undo one, restore with Neon (above) or write a new migration.

## Troubleshooting

| Symptom                                                                      | Cause                                                                                              | Fix                                                                                                      |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| The site loads but every API call returns 502                                | The free Render instance is asleep                                                                 | `curl https://<render-url>/api/v1/health/live` wakes it; check that the monitor is running               |
| `Origin not allowed` when logging in                                         | The page is served from an origin that is not `CORS_ORIGIN` (for example a Cloudflare preview URL) | Use the production URL                                                                                   |
| Blank page or theme flash, `Refused to execute inline script` in the console | The CSP hash is outdated                                                                           | Recompute it (see "Security headers")                                                                    |
| `Too many requests` for everyone                                             | Visitors share one rate-limit bucket                                                               | Check that `PROXY_SECRET` is identical on Render and Cloudflare, and verify with the `pk` check          |
| Emails do not arrive                                                         | Wrong SMTP port or an unverified sender                                                            | `SMTP_PORT=2525`; verify `EMAIL_FROM` in Brevo                                                           |
| Receipts or avatars fail to load                                             | The Supabase project is paused, or the keys are wrong                                              | Resume the project and check `SUPABASE_URL` and `SUPABASE_SECRET_KEY`                                    |
| Backend tests fail locally with `column ... does not exist`                  | The test database is missing a migration                                                           | From `backend/`, run `DATABASE_URL="$(grep '^TEST_DATABASE_URL=' .env \| cut -d= -f2-)" npm run migrate` |
| Nothing deploys after a merge                                                | The branch a service deploys from was deleted                                                      | Check **Branch** in the Render settings and in Cloudflare **Settings**, **Builds**                       |

## Secrets

Secrets are only ever entered in the provider dashboards, never committed or pasted into chats or screenshots. If one leaks, rotate it: reset the Neon role password and update `DATABASE_URL`; create a new Supabase secret key; change the Brevo SMTP key; change `PROXY_SECRET` on both Render and Cloudflare and redeploy; changing the JWT secrets signs everyone out.
