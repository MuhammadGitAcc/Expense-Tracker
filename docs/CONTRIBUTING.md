# Contributing

## Setup

Follow "Getting started" in the [README](../README.md). The backend needs Node.js 22 or newer and PostgreSQL 15 or newer.

## Workflow

1. Start from an up-to-date `main` and create a branch named `feat/...`, `fix/...`, `perf/...`, `chore/...` or `docs/...`.
2. Commit in small steps, written as `type(scope): summary`, for example `fix(frontend): keep the language chosen on this device`.
3. Run the checks below before pushing.
4. Open a pull request into `main`. CI must pass. Merge with **Squash and merge**.
5. Delete the branch afterwards, except a branch that Render or Cloudflare deploys from.

## Checks

From `backend/`:

```bash
npx prettier --check src tests
npm run lint
npm test
```

From `frontend/`:

```bash
npx prettier --check src
npm run lint
npm test
npm run build
```

CI runs the same commands on every push.

## Tests

Backend tests run against a real PostgreSQL database named by `TEST_DATABASE_URL` (the name must end in `_test`). The tests do not create the tables: after pulling a change that adds a migration, apply it to the test database too:

```bash
cd backend
DATABASE_URL="$(grep '^TEST_DATABASE_URL=' .env | cut -d= -f2-)" npm run migrate
```

Frontend tests use Vitest and Testing Library.

## Database changes

- Add a new numbered file in `backend/database/migrations/`. Never edit a migration that has been applied.
- Prefer additive changes (nullable columns, new tables), because the old and the new code overlap during a deploy.
- Update [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md).

## API changes

Every route declared in `backend/src/routes/index.js` must be described in `backend/docs/openapi.yaml`: a test checks it. Keep [API_REFERENCE.md](API_REFERENCE.md) in step.

## Translations

Add every user-facing text to both `frontend/src/i18n/en.json` and `frontend/src/i18n/ar.json`. Notifications are written by the backend: store the raw values in `params` and build the sentence in the frontend (`frontend/src/features/notifications/notificationText.js`), so it follows the selected language.

## Style

Prettier and ESLint are configured in each package. `npm run format` fixes formatting.

## Security

Never commit secrets (`.env` files are ignored). Do not paste keys, passwords or connection strings into issues, pull requests or screenshots. Report vulnerabilities privately to the repository owner.
