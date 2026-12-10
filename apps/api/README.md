# MarketPlace C2C - backend

Custom Express + TypeScript API for MarketPlace C2C, living alongside
[`../web`](../web) in this monorepo (`@marketplace/api`). Replaced Supabase (auth,
database, storage, realtime, email) piece by piece — see the
[root README](../README.md) for the live demo link, full feature list, and
overall project overview.

## Setup

Commands below run inside `apps/api` (from the repo root, use `pnpm --filter @marketplace/api <script>` instead). The `.env` files are read from the current directory, so don't start API code from the repo root.

1. Copy `.env.example` to `.env` and fill in every value — see below for where each one comes from.
2. `pnpm install` (from the repo root; see [CONTRIBUTING.md](../../CONTRIBUTING.md) for Node 24 and pnpm 12)
3. `pnpm run migrate` — applies any pending SQL migration in `migrations/`, tracked in a `schema_migrations` table so it's safe to re-run.
4. `pnpm run dev` — starts the API on `http://localhost:4000` (both REST and the `/ws` WebSocket endpoint), restarting on file changes.

### Environment variables

| Variable | Where it comes from |
| --- | --- |
| `DATABASE_URL` | Neon project connection string |
| `PORT` | `4000` locally; Render sets this itself in production, don't override it there |
| `FRONTEND_ORIGIN` | Your frontend's URL — used for CORS and to validate WebSocket connection origins. **Behaviour change:** if `FRONTEND_ORIGIN`, `CORS_ORIGINS` and `CORS_ORIGIN_REGEX` are all unset, every browser origin is now denied (previously any origin was allowed), and the API logs a `[startup]` warning. Native clients send no `Origin` and are unaffected |
| `JWT_SECRET` | Any long random string, e.g. `openssl rand -hex 32` |
| `GMAIL_USER` | The Gmail address you'll send from |
| `GMAIL_CLIENT_ID` / `GMAIL_CLIENT_SECRET` | An OAuth 2.0 Client ID (type "Web application") from [Google Cloud Console](https://console.cloud.google.com/apis/credentials), with the Gmail API enabled for that project and `http://localhost:3000/oauth2callback` added as an authorized redirect URI |
| `GMAIL_REFRESH_TOKEN` | Run `pnpm run get-gmail-token` after setting the two values above — it opens a browser consent screen and prints the refresh token to save here |
| `GOOGLE_CLIENT_ID` | OAuth 2.0 Client ID (type "Web application") used for **Sign in with Google** — the same value the frontend uses as `VITE_GOOGLE_CLIENT_ID`. Add your frontend origin (e.g. `http://localhost:5173`, and your production URL) under **Authorized JavaScript origins**. No client secret is needed — the backend only verifies the Google ID token's signature. This is a *separate* concern from the `GMAIL_*` credentials above, though both can live in the same Google Cloud project |
| `TURNSTILE_SECRET_KEY` | Optional — Cloudflare Turnstile **secret key** for the "check you're human" bot protection. Create a widget at [Cloudflare dashboard → Turnstile](https://dash.cloudflare.com/?to=/:account/turnstile); the widget's **site key** goes in the frontend as `VITE_TURNSTILE_SITE_KEY`, its secret key here. Used in two places: `POST /turnstile/verify` (the on-load gate) and the `requireTurnstile` middleware on `POST /auth/register` and `POST /auth/login`, which require a fresh token in the request body. Both verify tokens against Cloudflare's siteverify API. If left blank, all of these let everyone through, so the check is effectively off (the frontend also won't render any widget without its site key) |
| `R2_ACCOUNT_ID` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` / `R2_BUCKET_NAME` / `R2_PUBLIC_URL` | Cloudflare R2 bucket + an API token scoped to it |
| `R2_STORAGE_LIMIT_GB` | Optional, defaults to `9.5` — total storage cap before uploads start getting rejected |

#### Optional variables for the iOS app and web preview

These are all optional, and leaving any of them unset keeps today's behaviour. Feature flags count as on only when set to `true`. The background is in [backend-changes.md](../../docs/architecture/backend-changes.md) §5.

| Variable | Default | What it does |
| --- | --- | --- |
| `CORS_ORIGINS` | unset | Comma list of extra exact origins allowed by CORS and the WebSocket origin check. `FRONTEND_ORIGIN` is always allowed |
| `CORS_ORIGIN_REGEX` | unset | One anchored regex (`^…$`) for preview URLs; ignored if it is not anchored |
| `EMAIL_LINK_BASE_URL` | `FRONTEND_ORIGIN` | Base URL for the verify-email and reset-password links |
| `WS_HEARTBEAT_MS` | `30000` | WebSocket ping interval; `0` disables it |
| `GOOGLE_CLIENT_IDS` | `GOOGLE_CLIENT_ID` | Comma list of accepted Google ID-token audiences (web + iOS client IDs) |
| `TURNSTILE_ALLOWED_HOSTNAMES` | unset (no check) | Comma list; when set, a Turnstile token must come from one of these hostnames |
| `TURNSTILE_SITE_KEY` | unset | Public site key returned by `GET /config` (`siteKey: null` when unset) |
| `MIN_SUPPORTED_APP_VERSION` / `LATEST_APP_VERSION` | `0.0.0` / the minimum | Semver values returned by `GET /config` |
| `LOG_LEVEL` | `info` | `warn`, `error` or `silent` turn the access log off |
| `REFRESH_ROTATION_GRACE_SECONDS` | `10` | How long a just-rotated refresh token still works; needs migration 0011 (until then, refresh works as before) |
| `BAN_ENFORCEMENT_ENABLED` | `false` | Banned users get 403 `ACCOUNT_BANNED` on writes, and their tokens are revoked on ban |
| `USER_BLOCKING_ENABLED` | `false` | Turns on the block endpoints and filtering; needs migration 0007 |
| `MESSAGE_REPORTS_ENABLED` | `false` | Turns on chat-message reports and their admin endpoints; needs migration 0008 |
| `CONTENT_FILTER_ENABLED` | `false` | Rejects listings and messages with prohibited terms (400 `CONTENT_REJECTED`) |
| `CONTENT_FILTER_EXTRA_TERMS` | unset | Comma list of extra blocked terms. Suggested for the owner to decide on: `pistol, shotgun, silencer, counterfeit, pipe, kill yourself, kys`. They are kept out of the built-in list because they also match legitimate listings (water pistol, shotgun seat, exhaust silencer, counterfeit detector pen, tobacco pipe) |
| `APPLE_SIGN_IN_ENABLED` | `false` | Turns on `POST /auth/apple`; also needs migration 0009 and all five `APPLE_*` values below |
| `APPLE_BUNDLE_IDS` | unset | Comma list of accepted identity-token audiences (app bundle IDs) |
| `APPLE_TEAM_ID` / `APPLE_KEY_ID` | unset | Apple developer Team ID and the Sign in with Apple key ID |
| `APPLE_PRIVATE_KEY` | unset | **Secret.** Contents of the `.p8` key; `\n` escapes are accepted |
| `APPLE_CREDENTIALS_ENC_KEY` | unset | **Secret.** 32 random bytes in base64 (`openssl rand -base64 32`), used to encrypt the stored Apple refresh tokens |
| `DEMO_MODE` | `false` | Demo seed/reset scripts only; never set it in production |
| `DEMO_DATABASE_HOSTS` | unset (scripts refuse) | Comma list of database hosts the demo scripts may touch |
| `DEMO_USER_PASSWORD` | unset | **Secret (demo only).** Password for the seeded demo users, at least 8 characters |

> Email goes out over the **Gmail API via HTTPS** (OAuth2), not SMTP — Render's free tier blocks outbound SMTP ports (25/465/587) entirely, but HTTPS is never blocked. That's why the setup is an OAuth Client ID + refresh token instead of the simpler Gmail app-password/SMTP approach you may have seen elsewhere.

## Scripts

- `pnpm run dev` — local development server (auto-restart via `tsx watch`)
- `pnpm run build` — type-checks and compiles to `dist/`
- `pnpm start` — runs the compiled output (`dist/index.js`) — used in production
- `pnpm run lint` / `pnpm run typecheck` — Biome and `tsc` (including tests and scripts)
- `pnpm run migrate` — applies pending SQL migrations to the database in `.env` (your dev database)
- `pnpm run migrate:test` — applies pending SQL migrations to the database in `.env.test` instead — see [Testing](#testing)
- `pnpm run get-gmail-token` — one-time OAuth flow that prints the `GMAIL_REFRESH_TOKEN` value for `.env` (see the env var table above)
- `pnpm test` — runs the integration test suite once against `.env.test` or `DATABASE_URL` (see below); skips with a hint when neither is set
- `pnpm run test:local` — runs the suite against a throwaway local Postgres 16, no database setup needed (see below)
- `pnpm run test:watch` — reruns the integration test suite as you edit
- `pnpm run seed:categories` — inserts the category list (`scripts/seedCategories.ts`) into the database in `.env`; idempotent, existing slugs are skipped
- `pnpm run demo:seed` — seeds the demo data: 5 verified users including the App Review account `demo@example.com` and the admin `admin@example.com`, 40 listings, conversations, favourites and one report. It refuses to run unless `DEMO_MODE=true`, the `DATABASE_URL` host is listed in `DEMO_DATABASE_HOSTS`, and `DEMO_USER_PASSWORD` is set
- `pnpm run demo:reset` — same guard as above; truncates every app table and seeds again, in a single transaction. **Demo database only**

## Adding a migration

Add a new numbered file to `migrations/` (e.g. `0006_something.sql`) and run `pnpm run migrate`. This only applies it to the database in `.env` — **also run `pnpm run migrate:test`**, or your own and everyone else's test suite will start failing with 500s on whatever the new migration touches (this is exactly what happened with `0005_email_verification.sql` — see below). Never edit a migration that's already been applied — add a new one instead.

## Testing

Tests use [Vitest](https://vitest.dev) + [Supertest](https://github.com/ladjs/supertest) to hit your real Express app over HTTP, backed by a real Postgres database — not mocks. This catches the kind of bug a pure unit test can't: a route that's missing its auth middleware, a broken merge that dropped a router, a wrong status code.

**They must run against a separate database from your real one.** The easiest way to get one: in Neon, create a **branch** off your main project (Neon dashboard → your project → Branches → Create branch). It's instant and free, and it inherits whatever schema your main branch has *at the moment you create it* — but a Neon branch is a one-time snapshot, not a live mirror. Any migration you apply to your main database *after* the branch already exists does **not** automatically show up on the branch. You have to run it there yourself.

The quickest option needs no setup at all: `pnpm run test:local` starts a temporary PostgreSQL 16 from the `embedded-postgres` package on a free port, applies the migrations, runs the suite with the same environment as CI and deletes everything afterwards. It never touches a Postgres server already installed on your machine.

To run against a Neon branch instead:
1. Copy `.env.test.example` to `.env.test`.
2. Set `DATABASE_URL` to the branch's connection string.
3. Leave the other values as the placeholders in the example file — they're intentionally dummy values. `app.ts` imports every router at startup (including uploads, which validates R2 config exists at import time), so something has to be there even though no test actually calls R2. Outbound email is mocked in `tests/env.setup.ts`, so `GMAIL_*` never gets used for real either.
4. Run `pnpm run migrate:test` once to bring the branch's schema up to date. Do this again any time a new migration file is added to `migrations/` (see [Adding a migration](#adding-a-migration)) — it's the same idempotent runner as `pnpm run migrate`, just pointed at `.env.test` instead of `.env`.

If you skip step 4 (or forget to rerun it after a new migration lands), tests will fail with `500`s on anything that touches the missing table/column — `registerTestUser` failing with `"Internal server error"` almost always means this.

Each developer's test branch is separate, so this is a per-person, one-time-per-migration step — running it on your own branch doesn't cover anyone else's.

Run with:
```bash
pnpm test             # runs once
pnpm run test:watch   # reruns as you edit
pnpm run test:local   # throwaway Postgres 16, no .env.test needed
```

Test files live in `tests/`, one per resource (`auth.test.ts`, `listings.test.ts`, …). `tests/helpers.ts` has shared setup: `resetDatabase()` (truncates every table between test cases), `registerTestUser()` (registers a real user through `/auth/register`, then completes the email-verification handshake so it comes back with a ready-to-use access token), `ensureTestCategory()`, and `makeAdmin()`.

**Current coverage:** full auth flow, listings CRUD + ownership. Not yet covered: favorites, messages, uploads, admin/reports, WebSocket broadcasts.

## Deploying to Render

This is a copy of the original MarketPlace-C2C API. In this repository it deploys only to its own **new** Render service, Neon project and R2 bucket (the demo). Never connect it to the original's Render service, database or bucket. Production hosting for this project is TBD (owner decision). See [docs/runbooks/repository-and-deployments.md](../../docs/runbooks/repository-and-deployments.md).

1. Push this repo (MarketPlace-C2C-iOS) to GitHub (the whole monorepo).
2. On render.com, **New > Web Service**, connect this repo.
3. **Root Directory**: `apps/api`
4. **Build Command**: `corepack enable && pnpm install --frozen-lockfile && pnpm --filter @marketplace/api... build`
5. **Start Command**: `node dist/index.js`
   Also set **Build Filters** so changes outside `apps/api` that affect it still deploy: see [docs/runbooks/repository-and-deployments.md](../../docs/runbooks/repository-and-deployments.md#demo-api-render).
6. **Environment variables**: everything from the table above. Don't set `PORT` — Render provides it automatically and `index.ts` already reads `process.env.PORT`.
7. Free tier spins the service down after ~15 minutes idle and takes a few seconds to wake on the next request — nothing is deleted, just a cold start, same trade-off as Neon's free tier.
8. WebSockets work over the same HTTP service Render already gives you — no separate service or extra config needed.
