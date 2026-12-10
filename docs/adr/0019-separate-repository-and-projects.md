# 0019. Separate repository and projects for the iOS work

| Field | Value |
|---|---|
| Status | **Accepted** (owner decision D15, 2026-12-09) |
| Date | 2026-12-09 |
| Deciders | Product owner (recorded by the tech lead) |
| Related | `MIGRATION_PLAN.md` D6, D15, §8, R5, §12; [0007](0007-monorepo-pnpm-turborepo.md), [0013](0013-demo-hosting.md), [0015](0015-turnstile-on-native.md); [backend-changes.md](../architecture/backend-changes.md); [repository-and-deployments.md](../runbooks/repository-and-deployments.md) |

## Context

- **The first plan** was a pull request into the `main` of [Valentin2333/MarketPlace-C2C](https://github.com/Valentin2333/MarketPlace-C2C) (draft PR #75):
  - the monorepo move would have changed the live Netlify and Render settings on merge day;
  - the backend changes and migrations 0010–0014 would have shipped to the live API and database.
- **The original is live** ([data-and-tooling.md](../discovery/data-and-tooling.md) §10):
  - Netlify site `https://marketplacec2c.netlify.app`;
  - Render API, Neon database and R2 bucket;
  - a Google OAuth client and a Turnstile widget.
- **The iOS app needs backend changes** (BC-01…BC-27, `MIGRATION_PLAN.md` §7 B1–B18):
  - CORS and WebSocket origins for the web preview and native sockets (BC-01, BC-03);
  - the iOS Google audience (BC-07);
  - App Store compliance: block, report a message, Sign in with Apple (BC-22, BC-23, BC-25), three of them with new tables.
- **The demo must show** that the iOS app and the web app share one API and database, without real users' data.
- **The owner wants** the original repository and its live projects left untouched.

## Options considered

| | A. Stay in MarketPlace-C2C | B. New repo with only the mobile app, against the unchanged original API | C. New repo with copies of the API and the web app (chosen) |
|---|---|---|---|
| Original repo and live projects | Changed: PR into its `main`, merge-day Netlify/Render switch, migrations on the live database | Code untouched, but its production API would serve the app | Untouched |
| Backend changes | Ship to the original production | Not possible without changing the original API: the web preview is blocked by CORS (BC-01), native realtime is likely rejected (BC-03), and the compliance features don't exist | Made in this repo's `apps/api` copy |
| Shared types and API client | In one workspace | Types copied by hand; contract tests can't run the API | In one workspace ([0007](0007-monorepo-pnpm-turborepo.md)) |
| "Web and iOS share data" check | Live web app and live API | Live web app and **live user data** in a demo | Web-app copy on its own Vercel project, against this repo's demo API |
| Drift from the original | None | The API changes upstream without this repo knowing | The copies drift (R5) |
| Where a store build points | The original production | The original production | TBD: this project's future production (owner decision) |

## Decision

All iOS work lives in the new public repository **[Valentin2333/MarketPlace-C2C-iOS](https://github.com/Valentin2333/MarketPlace-C2C-iOS)** (option C).

| Item | Rule |
|---|---|
| History | This repo's `main` is a copy of the original `main` at **`81024de`**, history included |
| Work branch | `feat/react-native-ios` gets a PR into **this** repo's `main` |
| Code | Own copies of the web app (`apps/web`) and the API (`apps/api`), with the backend changes the iOS app needs ([backend-changes.md](../architecture/backend-changes.md)) |
| Demo API | A **new** Render web service ([0013](0013-demo-hosting.md)) |
| Demo database | A **new** Neon project |
| Demo images | A **new** R2 bucket |
| iOS web preview | A **new** Vercel project (`apps/mobile`) |
| Web-app copy | A **second new** Vercel project (`apps/web`), used to prove that web and iOS share data |
| Google sign-in | **New** Google Cloud OAuth clients (web now, iOS later) |
| Turnstile | Cloudflare test keys in the demo ([0015](0015-turnstile-on-native.md)); a new widget only when this project's production exists |
| Git remotes | `origin` = MarketPlace-C2C-iOS; `upstream` = MarketPlace-C2C, fetch-only with push disabled |
| Production | **TBD: this project's future production (owner decision).** Until then only the demo environment exists |

**The original stays untouched.** Nothing is pushed to Valentin2333/MarketPlace-C2C, deployed to its projects or changed in their settings:

| Original project | Status |
|---|---|
| Netlify site `marketplacec2c.netlify.app` | Untouched |
| Render API | Untouched |
| Neon database | Untouched |
| R2 bucket | Untouched |
| Google OAuth client | Untouched, not reused |
| Turnstile widget | Untouched, not reused |
| Draft PR #75 | Closed; its branch was deleted |

```mermaid
flowchart LR
    ORIG["MarketPlace-C2C<br>original, untouched<br>Netlify, Render, Neon, R2"]
    IOSREPO["MarketPlace-C2C-iOS<br>apps/web, apps/api copies<br>+ apps/mobile, packages"]
    DEMO["Demo deployments<br>Render, Neon, R2,<br>two Vercel projects"]
    PROD["Production<br>TBD, owner decision"]
    ORIG -- "copied at 81024de" --> IOSREPO
    IOSREPO --> DEMO
    IOSREPO -.-> PROD
    IOSREPO -. "porting backend changes:<br>owner decision only" .-> ORIG
```

## Consequences

**Positive**
- No risk to the live original, and no merge-day step: the merge-day runbook is replaced by [repository-and-deployments.md](../runbooks/repository-and-deployments.md).
- Backend changes and migrations can be built and tested end to end without touching real users.
- "Same backend and database" now means the iOS app (native and web preview) and the copied web app share **this repo's** API and database, and the demo proves it.

**Negative**
- **Drift (R5):** the copies drift from the original from `81024de` on.
  - Fixes made upstream don't reach this repo unless someone pulls them.
  - Fixes made here don't reach the original: the D4 security fixes, the B18 unread-badge bug fix and the compliance features.
- **Original users aren't served.** The iOS app talks only to this project's API, so it doesn't see the original's users or listings.
- **More accounts to run:** Render, Neon, R2, two Vercel projects and Google OAuth clients, all new.
- **Production is undefined.** Production values (web domain, API host, Turnstile hostname, CORS origin, email link base) are written as "TBD: this project's future production domain (owner decision)", and store builds can't be configured until the owner decides.

**Follow-ups**
- **Pulling a later fix from upstream**, if ever wanted: `git fetch upstream`, then cherry-pick into `apps/web` or `apps/api` with the path mapping `frontend/` → `apps/web/`, `backend/` → `apps/api/` ([runbook §4](../runbooks/repository-and-deployments.md#4-pull-a-later-fix-from-upstream-optional)).
- **Porting the backend changes upstream:** needed only if the owner wants the original production to serve iOS. That is an owner decision. [backend-changes.md](../architecture/backend-changes.md) lists every change, and the [runbook §5](../runbooks/repository-and-deployments.md#5-port-backend-changes-upstream-owner-decision-documented-only) documents the steps.
- **Production hosting** for this project: open owner decision (`MIGRATION_PLAN.md` §12).

## Links

- `MIGRATION_PLAN.md` header, D6, D15, §8, R5, §12
- https://github.com/Valentin2333/MarketPlace-C2C-iOS (this repository)
- https://github.com/Valentin2333/MarketPlace-C2C (the original, untouched)
- [repository-and-deployments.md](../runbooks/repository-and-deployments.md)
- [backend-changes.md](../architecture/backend-changes.md), [environments.md](../architecture/environments.md), [c4.md](../architecture/c4.md)
- [data-and-tooling.md](../discovery/data-and-tooling.md) §10 (the original's hosting)
