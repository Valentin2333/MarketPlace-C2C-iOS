---
title: "Costs and accounts"
chapter: 10
summary: "The cheapest workable first year costs about 99 USD: the Apple Developer Program, with every other service on a free tier. A more robust setup with faster builds, an always-on demo server, a commercial web-preview plan and team error monitoring costs about 1,143 USD in the first year. All prices were read from the vendors' own pages and are as of 2026-12-09; they change often."
---

# 10 Costs and accounts

All prices are **as of 2026-12-09**, read from each vendor's official page. Vercel, Render, Apple and Google state US dollars; Expo, Neon, R2, Sentry and Google's Gmail pricing page show "$" without naming a currency. Taxes and currency conversion are not included.

## 10.1 Which accounts are needed, and when

```mermaid
flowchart TB
    subgraph P13["Phases 1 and 2: build"]
        GH["GitHub: new repository<br>MarketPlace-C2C-iOS"]
        EXF["Expo account, free"]
    end
    subgraph P3["Phase 3: demo, live"]
        RND["Render: a new free service<br>for this project's API"]
        NEO["Neon: the original website's<br>database, shared"]
        R2B["Cloudflare: R2 photo storage<br>and Turnstile"]
        VER["Vercel: one Hobby project<br>for the web demo"]
        GCP["Google Cloud: OAuth client<br>and Gmail credentials"]
    end
    subgraph ST["Store launch"]
        APL["Apple Developer Program"]
        SNT["Sentry, optional"]
        EXP["Expo paid plan, optional"]
    end
    subgraph ANDR["Android, later"]
        GPL["Google Play Console"]
    end
    P13 --> P3
    P3 --> ST
    ST --> ANDR
```

*Figure 10.1: Accounts in the order they are needed. The owner creates the accounts; the team never uses an account the owner has not named (migration plan §12). The original MarketPlace-C2C's Netlify site and Render service are never used (D15). Its Neon database is the exception: by the owner's decision, this project's API uses it, so the app and the website share data.*

## 10.2 Price list

| Service | What MarketPlace uses it for | Free tier (key limits) | Paid option | Source |
|---|---|---|---|---|
| **Apple Developer Program** | App Store, TestFlight, signing, Sign in with Apple | None | **99 USD per membership year**; prices may vary by region | [S23](99-sources.md#s23) |
| **Google Play Console** | Android only (not in v1) | None | **US$25 one-time** | [S98](99-sources.md#s98) |
| **Expo (EAS)** | Cloud builds, store submission, over-the-air updates | **Free $0**: up to 15 Android and 15 iOS builds a month at low priority; 1,000 update monthly active users; cannot incur overage | **Starter $19/month** plus usage, with $45 build credit, 3,000 update MAUs then $0.005 per MAU. **Production $199/month** with $225 credit and 50,000 MAUs. iOS builds beyond credit: $2 (medium) or $4 (large) each. Unlimited members. | [S93](99-sources.md#s93) [S94](99-sources.md#s94) |
| **Vercel** | The web demo of the app (one Hobby project; the web-app copy is not deployed) | **Hobby $0**, for personal or **non-commercial** use only (Terms §4) | **Pro $20 per developer seat per month**, including $20 usage credit; viewer seats free | [S128](99-sources.md#s128) [S129](99-sources.md#s129) [S130](99-sources.md#s130) |
| **Render** | Demo API hosting (the original MarketPlace-C2C's production API also runs on Render, untouched) | **Hobby workspace $0** plus compute; **free web service** 512 MB, spins down after 15 minutes without traffic, about one minute to wake; 750 free instance hours per workspace per month | Instance **0.5c-512mb $7/month**, **1c-2g $25/month**; Pro workspace $25/month flat; Scale $499/month | [S131](99-sources.md#s131) [S132](99-sources.md#s132) [S133](99-sources.md#s133) |
| **Neon** | Postgres database | **Free**: 100 compute-unit hours and 1 GB storage per project; scales to zero after 5 minutes | **Launch** pay as you go: $0.106 per CU-hour, $0.35 per GB-month; Neon says typical spend is "about $15/month" for a small database. **Scale** $0.222 per CU-hour. | [S134](99-sources.md#s134) |
| **Cloudflare R2** | Listing photos and avatars | **10 GB-month** storage, 1 million Class A and 10 million Class B operations a month; no egress fees | **$0.0185 per GB-month** for subscriptions from 1 Jan 2027 (older subscriptions keep $0.015 until 15 Mar 2027); Class A $4.50 per million, Class B $0.36 per million | [S135](99-sources.md#s135) |
| **Sentry** | Crash and error reporting | **Developer $0**: one user, 5,000 errors | **Team $29/month** (monthly) or **$26/month** (annual), 50,000 errors; Business $89 or $80 | [S140](99-sources.md#s140) |
| **Cloudflare Turnstile** | Bot check on login and sign-up | **Free**: unlimited challenges, 20 widgets, 10 hostnames per widget | Enterprise: contact sales | [S136](99-sources.md#s136) |
| **Gmail API** | Verify-email and reset-password emails | **Standard tier never charges**; sending one message uses 100 quota units | Optional "Scaled Tier" with charges from 1 Apr 2027 | [S142](99-sources.md#s142) [S143](99-sources.md#s143) |
| **Gmail sending limits** | — | Consumer Gmail: errors after more than 500 emails a day | Google Workspace: 2,000 messages per user per day (Workspace subscription price not researched, **unconfirmed**) | [S148](99-sources.md#s148) [S149](99-sources.md#s149) |
| **Google Cloud OAuth (Sign in with Google)** | Google sign-in on web and iPhone, with new OAuth clients for this project | Price **unconfirmed**: no official pricing page found for OAuth clients | — | — |
| **Netlify** | Host of the original MarketPlace-C2C web app, not used by this project | Never changed by this project; not researched | — | — |

### Account notes that affect cost or risk

- **This project's production hosting is not decided yet** (D15). The estimates below cover the demo and a review backend; production hosting costs are added once the owner chooses where it runs.
- **Render free hours are shared per workspace.** The original MarketPlace-C2C production API is also on Render's free tier. 750 free hours per workspace per month [S132](99-sources.md#s132) is enough for one always-on service, not two, so the demo goes in a **separate workspace**. Whether a second workspace gets its own 750 hours is **unconfirmed**.
- **Vercel Hobby is non-commercial.** The Terms limit Hobby to "personal or non-commercial use" [S130](99-sources.md#s130). A demo for a client is a grey area; a preview that stays up for a commercial product should move to Pro.
- **Google OAuth "Testing" status.** An external OAuth app left in "Testing" gets refresh tokens that expire after 7 days [S145](99-sources.md#s145). The Gmail sender's refresh token (`GMAIL_REFRESH_TOKEN`) would stop working weekly, so the OAuth app must be in production status. The `gmail.send` scope is classed as **sensitive** [S144](99-sources.md#s144); apps that use only non-sensitive scopes do not need verification [S146](99-sources.md#s146), so verification may be needed (**unconfirmed** for this setup). Google charges no fee for a security assessment itself [S147](99-sources.md#s147).
- **Expo free plan.** 15 iOS builds a month at low priority [S93](99-sources.md#s93) is enough for the bi-weekly train (about 2–4 production builds a month) but queues can be slow.

## 10.3 Launch-year estimate

Two scenarios for the first 12 months after store launch. Usage-based items assume the small scale of a launch; heavy growth would add usage charges.

| Item | Minimal | Recommended | Why the recommended option |
|---|---|---|---|
| Apple Developer Program | 99 | 99 | Required |
| Expo | 0 (Free) | 228 (Starter, 12 × 19) | Priority builds, more update users |
| Vercel (web preview) | 0 (Hobby) | 240 (Pro, 1 seat, 12 × 20) | Commercial use allowed |
| Render (demo or review API) | 0 (free, sleeps) | 84 (0.5c-512mb, 12 × 7) | No 1-minute cold start for users or App Review |
| Neon (database, shared with the website) | 0 (Free) | 180 (Launch, about 12 × 15) | No compute-hour cap |
| Sentry | 0 (Developer) | 312 (Team, annual, 12 × 26) | More users and error volume |
| Cloudflare R2, Turnstile, Gmail API | 0 | 0 | Free tiers fit launch volume |
| **Total (USD)** | **≈ 99** | **≈ 1,143** | |
| Optional: Google Play (Android) | +25 | +25 | Only if Android is added |

```mermaid
pie showData
    title Recommended launch year (about 1,143 USD)
    "Sentry Team" : 312
    "Vercel Pro" : 240
    "Expo Starter" : 228
    "Neon Launch" : 180
    "Apple Developer Program" : 99
    "Render instance" : 84
```

*Figure 10.2: Recommended launch-year cost by vendor, in USD, as of 2026-12-09. The minimal scenario is the Apple fee alone (99 USD).*

**What is not included:** production hosting for this project (still to be decided, D15), the original MarketPlace-C2C's own hosting (unchanged), a domain name, a Google Workspace subscription if a business mailbox is chosen, legal advice (DSA trader status, export compliance), design work and developer time.
