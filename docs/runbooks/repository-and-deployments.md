# Runbook: this repository, the original, and deployments

This repository, [Valentin2333/MarketPlace-C2C-iOS](https://github.com/Valentin2333/MarketPlace-C2C-iOS), is a **separate project** derived from [Valentin2333/MarketPlace-C2C](https://github.com/Valentin2333/MarketPlace-C2C) at commit `81024de`. The decision is [ADR 0019](../adr/0019-separate-repository-and-projects.md) (`MIGRATION_PLAN.md` D15).

This runbook replaces the old merge-day runbook. Nothing here merges into the original or changes its live settings, so there is no merge day. The old procedure is still in git history (`git show 23c55ab:docs/runbooks/merge-day.md`) and matters only if the owner ever moves the original to the monorepo layout (§5).

## 1. Relationship to the original

```mermaid
flowchart LR
    ORIG["MarketPlace-C2C<br>original, untouched"]
    MAIN["MarketPlace-C2C-iOS<br>main"]
    FEAT["feat/react-native-ios"]
    DEMO["This repo's demo<br>Render, Neon, R2,<br>two Vercel projects"]
    ORIG -- "copied at 81024de<br>with history" --> MAIN
    FEAT -- "PR" --> MAIN
    MAIN --> DEMO
    ORIG -. "optional: pull a fix (§4)" .-> MAIN
    MAIN -. "owner decision only:<br>port backend changes (§5)" .-> ORIG
```

| | Original: MarketPlace-C2C | This repository: MarketPlace-C2C-iOS |
| --- | --- | --- |
| Repository | https://github.com/Valentin2333/MarketPlace-C2C | https://github.com/Valentin2333/MarketPlace-C2C-iOS |
| Layout | `frontend/`, `backend/` (npm) | `apps/web`, `apps/api` (copies), `apps/mobile`, `packages/*` (pnpm + Turborepo) |
| Web app | Netlify `https://marketplacec2c.netlify.app` | Demo: a Vercel project for the web-app copy. Production: TBD |
| iOS web preview | – | Demo: a Vercel project for `apps/mobile` |
| API | Its Render service | Demo: a new Render service. Production: TBD |
| Database | Its Neon project | Demo: a new Neon project. Production: TBD |
| Images | Its R2 bucket | Demo: a new R2 bucket. Production: TBD |
| Google sign-in | Its OAuth client | New Google Cloud OAuth clients (web now, iOS later) |
| Turnstile | Its widget | Demo: Cloudflare test keys. Production: a new widget, TBD |
| Changed by this project | **Never** | Yes |

"Same backend and database" means that the iOS app and the copied web app share **this repo's** API and database. The original's users and data are not part of it.

## 2. Nothing deploys to the original

- Never push to `upstream`. Its push URL is disabled (§3).
- Never connect this repository to the original's Netlify site or Render service. Never change their build settings, environment variables, domains or deploy hooks.
- Never point any environment of this project at the original's Neon database, R2 bucket, Google OAuth client or Turnstile widget, and never reuse their secrets.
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

A fix that adds a migration needs a new number here: this repo's migrations 0007–0011 ([backend-changes.md](../architecture/backend-changes.md)) may clash with upstream numbers.

## 5. Port backend changes upstream (owner decision, documented only)

This is **not planned**. It's needed only if the owner wants the original production to serve the iOS app. Only the owner can decide it, and it changes the original, so the rules in §2 stay in force until then.

| Step | What |
| --- | --- |
| 1. Decide | The owner approves the port and the list of changes. |
| 2. Scope | [backend-changes.md](../architecture/backend-changes.md) lists every change (BC-01…BC-27) with its environment variables, tests and draft migrations. `MIGRATION_PLAN.md` §7 maps B1–B18 to them. |
| 3. Apply | In a separate clone of the original, on a branch from its `main`, apply this repo's `apps/api` commits with the reverse mapping, `apps/api/` → `backend/`. The commands are below. |
| 4. Adapt | The original uses npm, TypeScript 5.9 and ESLint, and has no `packages/*`. A change that imports a workspace package such as `@marketplace/shared` needs an inlined copy there. |
| 5. Test | Run the original's backend tests and its CI. |
| 6. Migrations | Renumber them after the original's latest migration, have the owner review the SQL, and run them by hand against the original's database after the merge. |
| 7. Configure | New variables default to today's behaviour ([backend-changes.md](../architecture/backend-changes.md) §5), so the deploy changes nothing until they're set. Then add the iOS client to the original's Google OAuth setup, the app's hostnames to its Turnstile widget, and the origins to `CORS_ORIGINS` on its Render service. |

```sh
git remote add ios https://github.com/Valentin2333/MarketPlace-C2C-iOS.git
git fetch ios
git diff <from>..<to> -- apps/api | git apply --3way -p3 --directory=backend
```

`-p3` strips `a/apps/api/`, and `--directory=backend` adds the original's folder. Web changes map the same way, `apps/web/` → `frontend/`.

If the original also moves to the monorepo layout, its Netlify and Render settings must change when that move merges. The old merge-day runbook describes it: `git show 23c55ab:docs/runbooks/merge-day.md`.

## 6. This repository's deployments

Only the demo environment exists. Production hosting for this project, which is where a store build would point, is **TBD (owner decision)**. Accounts and IDs are listed in `MIGRATION_PLAN.md` §12.

| Target | Project | Source | Settings |
| --- | --- | --- | --- |
| iOS web preview | New Vercel project | `apps/mobile` | [environments.md](../architecture/environments.md) §9 |
| Web-app copy | Second new Vercel project | `apps/web` | Below |
| Demo API | New Render web service, ideally in its own workspace ([ADR 0013](../adr/0013-demo-hosting.md)) | `apps/api` | Below |
| Demo database | New Neon project | – | Connection string in the Render service's `DATABASE_URL` |
| Demo images | New R2 bucket + an API token scoped to it | – | `R2_*` on the Render service |
| Google sign-in | New Google Cloud OAuth web client; an iOS client later | – | Authorized JavaScript origins: the two Vercel production URLs and `http://localhost:5173` / `http://localhost:8081` |
| Production | TBD | – | – |

### Web-app copy (Vercel)

| Setting | Value |
| --- | --- |
| Root Directory | `apps/web` |
| Framework preset | Vite (build `pnpm run build`, output `dist`) |
| Node | 24 (`.nvmrc`); pnpm 12.28.0 from `packageManager` |
| `VITE_API_URL` | The demo API URL |
| `VITE_GOOGLE_CLIENT_ID` | This project's new web client ID |
| `VITE_TURNSTILE_SITE_KEY` | Cloudflare's test site key `1x00000000000000000000AA` (the demo API uses the test secret) |
| SPA routing | Vercel doesn't read `public/_redirects`, so deep links need a rewrite of every path to `/index.html`. **To add in Phase 3** and verify with a direct load of `/listings/<id>` |

`apps/web/netlify.toml` is not used by any deployment of this project. It matters only if the owner picks Netlify for this project's production.

### Demo API (Render)

| Setting | Value |
| --- | --- |
| Root Directory | `apps/api` |
| Build Command | `corepack enable && pnpm install --frozen-lockfile && pnpm --filter @marketplace/api... build` |
| Start Command | `node dist/index.js` |
| Environment | `NODE_VERSION=24.14.0`, the demo values in [environments.md](../architecture/environments.md) §3.1–3.2 |
| Build Filters → included paths | `apps/api/**`, `tooling/tsconfig/**`, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.nvmrc` |

- The build filters matter because, with a root directory set, changes outside it don't auto-deploy (https://render.com/docs/monorepo-support, checked 2026-12-09). Add `packages/shared/**` once the API depends on it.
- Corepack resolves `pnpm@12.28.0` from the root `package.json` even when it runs inside `apps/api`. This was checked locally with Corepack 0.34.6 on Node 24.14.0.
- The install needs devDependencies (TypeScript, `tsx`), so don't set `NODE_ENV=production` at build time.
- The install also downloads the `embedded-postgres` Linux binaries, a devDependency used only by `test:local`. That costs build time but is harmless.
- If a build fails, "your service continues running its most recent successful deploy" (https://render.com/docs/deploys, checked 2026-12-09). To undo a bad deploy, roll back to the previous one in the dashboard.

### Migrations

Migrations are not part of any deploy. Run them by hand against the **demo** database after the PR that adds them merges. Use a machine with the demo `DATABASE_URL` in `apps/api/.env`:

```sh
pnpm --filter @marketplace/api run migrate
```

The working directory matters: `dotenv` reads `.env` from it, and `pnpm --filter` runs inside `apps/api`.
