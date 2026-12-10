# Runbook: this repository, the original, and deployments

This repository, [Valentin2333/MarketPlace-C2C-iOS](https://github.com/Valentin2333/MarketPlace-C2C-iOS), is a **separate project** derived from [Valentin2333/MarketPlace-C2C](https://github.com/Valentin2333/MarketPlace-C2C) at commit `81024de`. The decision is [ADR 0019](../adr/0019-separate-repository-and-projects.md) (`MIGRATION_PLAN.md` D15).

This runbook replaces the old merge-day runbook. Nothing here merges into the original or changes its live settings, so there is no merge day. The old procedure is still in git history (`git show 23c55ab:docs/runbooks/merge-day.md`) and matters only if the owner ever moves the original to the monorepo layout (§5).

## 1. Relationship to the original

```mermaid
flowchart LR
    ORIG["MarketPlace-C2C<br>original, untouched"]
    MAIN["MarketPlace-C2C-iOS<br>main"]
    FEAT["feat/react-native-ios"]
    DEMO["This repo's live demo<br>Vercel web demo and<br>Render API"]
    NEON[("Neon Postgres<br>shared with the<br>original website")]
    ORIG -- "copied at 81024de<br>with history" --> MAIN
    FEAT -- "PR" --> MAIN
    MAIN --> DEMO
    DEMO --> NEON
    ORIG --> NEON
    ORIG -. "optional: pull a fix (§4)" .-> MAIN
    MAIN -. "owner decision only:<br>port backend changes (§5)" .-> ORIG
```

| | Original: MarketPlace-C2C | This repository: MarketPlace-C2C-iOS |
| --- | --- | --- |
| Repository | https://github.com/Valentin2333/MarketPlace-C2C | https://github.com/Valentin2333/MarketPlace-C2C-iOS |
| Layout | `frontend/`, `backend/` (npm) | `apps/web`, `apps/api` (copies), `apps/mobile`, `packages/*` (pnpm + Turborepo) |
| Web app | Netlify `https://marketplacec2c.netlify.app` | The web-app copy in `apps/web` has no deployment of its own |
| iOS web demo | – | Vercel Hobby project, root `apps/mobile`: https://marketplace-c2c-ios-mobile.vercel.app |
| API | Its Render service | Its own Render web service: https://marketplace-c2c-ios.onrender.com |
| Database | Its Neon project | **The same Neon database**, reached only through this repo's API |
| Images, Google sign-in, Turnstile | Its own settings | Set in the Render and Vercel dashboards, not in this repository |
| Code changed by this project | **Never** | Yes |

The iOS app and the original website share **one database**. A listing, chat or account created in either one shows up in the other. The app never connects to the database directly: every request goes through this repo's API on Render. The database also holds this repo's migrations 0010–0014 (§6).

## 2. Nothing deploys to the original

- Never push to `upstream`. Its push URL is disabled (§3).
- Never connect this repository to the original's Netlify site or Render service. Never change their build settings, environment variables, domains or deploy hooks.
- The one shared resource is the Neon database. The owner chose to share it, reviewed migrations 0010–0014 and applied them. Any further migration needs the same owner review, because it changes the live website's data too.
- Don't open pull requests or issues on the original for this work. The original's draft PR #75 was closed and its branch deleted.
- Before creating any service, check that the account, project and name belong to this project, not the original.

## 3. Git remotes

| Remote | Fetch | Push |
| --- | --- | --- |
| `origin` | `https://github.com/Valentin2333/MarketPlace-C2C-iOS.git` | same |
| `upstream` | `https://github.com/Valentin2333/MarketPlace-C2C.git` | `DISABLED-do-not-push-to-MarketPlace-C2C` |

Set them up on a fresh clone:

```sh
git clone https://github.com/Valentin2333/MarketPlace-C2C-iOS.git
cd MarketPlace-C2C-iOS
git remote add upstream https://github.com/Valentin2333/MarketPlace-C2C.git
git remote set-url --push upstream DISABLED-do-not-push-to-MarketPlace-C2C
git remote -v
```

The push URL is not a repository, so `git push upstream` fails.

## 4. Pull a later fix from upstream (optional)

Nothing flows across automatically (risk R5). Pull an upstream fix only when someone decides it's wanted. The original keeps its old layout, so paths map like this:

| Upstream path | Path here |
| --- | --- |
| `frontend/` | `apps/web/` |
| `backend/` | `apps/api/` |

1. Fetch and find the commit:

   ```sh
   git fetch upstream
   git log --oneline 81024de..upstream/main -- frontend backend
   ```

2. Branch from this repo's `main`:

   ```sh
   git switch -c fix/upstream-<topic> origin/main
   ```

3. Try a cherry-pick first. Git's rename detection usually maps the moved folders:

   ```sh
   git cherry-pick -x <sha>
   ```

   Check `git status`. If the change landed under `frontend/` or `backend/` instead of `apps/`, run `git cherry-pick --abort` and use step 4.

4. Otherwise apply the diff with the paths rewritten, one folder at a time:

   ```sh
   git diff <sha>^ <sha> -- frontend | git apply --3way -p2 --directory=apps/web
   git diff <sha>^ <sha> -- backend | git apply --3way -p2 --directory=apps/api
   ```

   `-p2` strips `a/frontend/` (or `a/backend/`), and `--directory` adds the new folder.

5. Resolve conflicts. The Biome formatting commits (`.git-blame-ignore-revs`) changed quotes and wrapping, so expect conflicts on formatting.
6. Run `pnpm format`, then `pnpm check` and `pnpm --filter @marketplace/api test:local`.
7. Commit with a Conventional Commit message that names the upstream commit (for example `fix(api): <subject>` with `Upstream: <sha>` in the body), and open a PR into this repo's `main`.

A fix that adds a migration needs care: the database is shared, so the original's migrations 0007–0009 and this repo's 0010–0014 ([backend-changes.md](../architecture/backend-changes.md)) already run against it. Pick the next free number on both sides.

## 5. Port backend changes upstream (owner decision, documented only)

This is **not planned**. It's needed only if the owner wants the original production to serve the iOS app. Only the owner can decide it, and it changes the original, so the rules in §2 stay in force until then.

| Step | What |
| --- | --- |
| 1. Decide | The owner approves the port and the list of changes. |
| 2. Scope | [backend-changes.md](../architecture/backend-changes.md) lists every change (BC-01…BC-27) with its environment variables, tests and migrations. `MIGRATION_PLAN.md` §7 maps B1–B18 to them. |
| 3. Apply | In a separate clone of the original, on a branch from its `main`, apply this repo's `apps/api` commits with the reverse mapping, `apps/api/` → `backend/`. The commands are below. |
| 4. Adapt | The original uses npm, TypeScript 5.9 and ESLint, and has no `packages/*`. A change that imports a workspace package such as `@marketplace/shared` needs an inlined copy there. |
| 5. Test | Run the original's backend tests and its CI. |
| 6. Migrations | Nothing to run: migrations 0010–0014 are already applied to the shared database. Copy the files so the original's migration list matches the database. |
| 7. Configure | New variables default to today's behaviour ([backend-changes.md](../architecture/backend-changes.md) §5), so the deploy changes nothing until they're set. Then add the iOS client to the original's Google OAuth setup, the app's hostnames to its Turnstile widget, and the origins to `CORS_ORIGINS` on its Render service. |

```sh
git remote add ios https://github.com/Valentin2333/MarketPlace-C2C-iOS.git
git fetch ios
git diff <from>..<to> -- apps/api | git apply --3way -p3 --directory=backend
```

`-p3` strips `a/apps/api/`, and `--directory=backend` adds the original's folder. Web changes map the same way, `apps/web/` → `frontend/`.

If the original also moves to the monorepo layout, its Netlify and Render settings must change when that move merges. The old merge-day runbook describes it: `git show 23c55ab:docs/runbooks/merge-day.md`.

## 6. This repository's deployments

Status as of 2026-12-10. Two services run. There is no separate preview or production environment, no second Vercel project and no store build.

| Target | Where | Source | Settings |
| --- | --- | --- | --- |
| iOS web demo | Vercel Hobby project, https://marketplace-c2c-ios-mobile.vercel.app | `apps/mobile` | Below |
| API | Render free web service, https://marketplace-c2c-ios.onrender.com | Repository root | Below |
| Database | The original website's Neon Postgres database | – | The Render service's `DATABASE_URL` |
| Web-app copy | Not deployed | `apps/web` | – |
| App Store, TestFlight, signing | Deliberately not set up | – | Chapter 7 of the technical PDF |

### iOS web demo (Vercel)

| Setting | Value |
| --- | --- |
| Root Directory | `apps/mobile` |
| Framework preset | None (`"framework": null` in `apps/mobile/vercel.json`) |
| Install | `npm install --global corepack@latest && corepack enable && pnpm install --frozen-lockfile` |
| Build | `pnpm run build`, which runs `expo export -p web` into `dist/` |
| Routing | Every path except `/turnstile` rewrites to `/` (single-page app). `/turnstile` serves the Turnstile page with its own strict CSP |
| Headers | CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy`, all in `apps/mobile/vercel.json` |

Google sign-in works on the web demo once the Google OAuth web client lists `https://marketplace-c2c-ios-mobile.vercel.app` as an authorised JavaScript origin.

### API (Render)

| Setting | Value |
| --- | --- |
| Root Directory | Repository root |
| Build Command | `corepack enable && pnpm install --frozen-lockfile && pnpm turbo run build --filter=@marketplace/api` |
| Start Command | `pnpm --filter @marketplace/api start` |
| Health check | `/health` |
| Node | `NODE_VERSION=24.14.0` (matches `.nvmrc`) |
| Plan | Free. The instance sleeps when idle, so the first request after a pause can take about 30–60 s. The app shows "Starting the server, this can take up to a minute…" meanwhile |

- Building from the root lets Turborepo build the workspace packages the API imports.
- The install needs devDependencies (TypeScript, `tsx`), so don't set `NODE_ENV=production` at build time.
- If a build fails, "your service continues running its most recent successful deploy" (https://render.com/docs/deploys, checked 2026-12-09). To undo a bad deploy, roll back to the previous one in the dashboard.

### Possible later steps (plans, not set up)

- Per-PR preview deployments of the web demo, with `CORS_ORIGIN_REGEX` on the API ([environments.md](../architecture/environments.md)).
- A deployment of the web-app copy.
- A separate production setup for the store app. Where it runs is still an owner decision.

### Migrations

Migrations are not part of any deploy. Migrations 0010–0014 were renumbered to follow the website's 0007–0009, reviewed by the owner and applied to the shared Neon database. A new migration changes the live website's database too, so it needs the owner's review first. Then run it by hand after the PR that adds it merges, from a machine with the target `DATABASE_URL` in `apps/api/.env`:

```sh
pnpm --filter @marketplace/api run migrate
```

The working directory matters: `dotenv` reads `.env` from it, and `pnpm --filter` runs inside `apps/api`.
