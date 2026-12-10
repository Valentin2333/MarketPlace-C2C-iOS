---
title: "Timeline and executive summary"
chapter: 1
summary: "The MarketPlace web app was built between May and September 2026. On 2026-12-09 a plan to rebuild it as a native iPhone app was approved, as a separate project in its own repository. By 2026-12-10 every screen, including moderation, was built and running as a live web demo. The app has not run on a real iPhone yet and is not in the App Store: that needs a Mac and an Apple Developer account, which were deliberately not set up. This chapter covers the dates, what is built, the decisions behind it and what 'done' means."
---

# 1 Timeline and executive summary

## 1.1 The timeline at a glance

The first two pictures are the long view: where the product came from and the fixed outside dates that shape the next year. The third picture zooms into the delivery plan.

```mermaid
timeline
    title MarketPlace, from web app to iPhone app
    section Web app (live)
        29 May 2026 : Web app development starts
        10 Sep 2026 : Web app complete, 67 commits
    section iPhone project
        9 Dec 2026 : iOS plan written and approved
                   : Separate repository decided (D15)
                   : Foundation built (M1)
        10 Dec 2026 : All screens built (M2)
                    : Web demo live (M3)
                    : Moderation added
```

*Figure 1.1: Long-view timeline, part 1: from the web app to the iPhone project. Every date on this chart has happened.*

```mermaid
timeline
    title MarketPlace, from store launch to the 2027 dates
    section Store launch (not scheduled)
        12 Jan 2027 : Apple age-rating questions deadline
        When a Mac and an Apple account exist : Apple enrollment
                 : TestFlight and App Review
                 : App Store launch
                 : Release every two weeks
    section Outside dates in 2027
        Apr 2027 : iOS 27 SDK required for uploads
                 : iPhone Duo screenshots required
        Jun 2027 : WWDC, expected from the yearly pattern
        Sep 2027 : iOS 28, expected from the yearly pattern
```

*Figure 1.2: Long-view timeline, part 2: the store launch and the outside dates in 2027. The store launch has no date: it starts only when the owner sets up a Mac and an Apple Developer account.*

How to read the outside dates:

- **12 Jan 2027.** Every app must answer Apple's new age-rating questions by this date [S21](99-sources.md#s21), **as of 2026-12-09**.
- **April 2027.** New uploads must be built with the iOS 27 SDK [S7](99-sources.md#s7) [S8](99-sources.md#s8). Apps built with the iOS 27.1 SDK or later must also include iPhone Duo screenshots [S11](99-sources.md#s11) [S12](99-sources.md#s12). Apple has not published the exact day (**unconfirmed**).
- **June and September 2027.** WWDC (Apple's developer conference) and the next iOS release follow Apple's yearly pattern: WWDC26 ran 8–12 June 2026 [S66](99-sources.md#s66) and iOS 27.0 shipped on 14 Sep 2026 [S9](99-sources.md#s9). The 2027 dates are **not announced**.
- **Expo SDK 59.** Expo releases a new SDK three times a year [S82](99-sources.md#s82). The SDK 59 date is **unconfirmed**, so it is not on the chart.

```mermaid
gantt
    title Delivery (done on 9 and 10 Dec, then indicative working-day durations)
    dateFormat YYYY-MM-DD
    axisFormat %d %b
    excludes weekends
    section Done
    Plan approved (M0)                 :milestone, m0, 2026-12-09, 0d
    Phase 1 Foundation                 :done, p1, 2026-12-09, 1d
    Phase 2 Parallel build             :done, p2, 2026-12-10, 1d
    Phase 3 Web demo deploy            :done, p3, 2026-12-10, 1d
    M3 Demo live                       :milestone, m3, 2026-12-10, 0d
    section Needs a Mac
    Phase 4 device checks (not scheduled) :p4, after p3, 4d
    section Store launch (needs an Apple account)
    Apple enrollment and accounts      :s1, after p4, 7d
    Store build and TestFlight and App Review :s2, after s1, 10d
    App Store release                  :milestone, s3, after s2, 0d
    section Maintenance
    Release train cycle 1              :r1, after s2, 10d
    Release train cycle 2              :r2, after r1, 10d
```

*Figure 1.3: Delivery. Phases 1 to 3 were done on 9 and 10 December 2026. The bars after them have no start date: they show only how many working days each step is expected to take once a Mac and an Apple account exist.*

| Milestone | Date or status | Exit criteria (what must be true) |
|---|---|---|
| **M0 Plan approved** | Done, 2026-12-09 | The owner accepted decisions D1–D14, and decided the same day to move the work to a separate repository (D15) |
| **M1 Foundation** | Done, 2026-12-09 | One repository (monorepo) in the new MarketPlace-C2C-iOS project, with copies of the web app and API moved in and still green. The iPhone app type-checks. CI is green. Team standards are in place. |
| **M2 Features** | Done, 2026-12-10 | Every screen built with its loading, empty, error, offline and success states. Backend changes merged with tests. Design system done. All test layers pass. |
| **M3 Demo live** | Done, 2026-12-10 | The web demo is online at https://marketplace-c2c-ios-mobile.vercel.app and talks to the API on Render. The API uses the original website's database, so the app and the website show the same listings and accounts. The web-app copy is not deployed: it is not needed to show shared data. |
| **M4 Hardened** | Partly done | Done in the browser: automatic accessibility checks in the end-to-end tests, layouts checked at three phone widths (320, 375 and 430 points), screenshots captured. Offline states are covered by unit tests. Not done: performance and VoiceOver checks on a real iPhone, which need a Mac. |
| **M5 Delivered** | In progress | Work merged into this project's `main` through pull requests with green CI. This PDF rebuilt on 2026-12-10 and reviewed. |
| **Store launch** | Not scheduled | Apple account active, build approved by App Review and released (chapter 7). App Store, TestFlight and signing were deliberately not set up yet. |

The store launch depends on a Mac and the Apple Developer account. An organization account needs a D-U-N-S number first, which can take up to 5 business days from D&B plus up to 2 business days to reach Apple [S24](99-sources.md#s24), **as of 2026-12-09**. Apple does not publish how long its own enrollment review takes (**unconfirmed**).

## 1.2 What the app is and who it is for

MarketPlace is a **second-hand marketplace between people** (C2C, consumer to consumer). Sellers list things they no longer need, with photos, a price and a city. Buyers browse, save favourites and message the seller. The two meet and pay each other offline. The app never handles money.

| Who | What they want | What the app gives them |
|---|---|---|
| **Guest** ("Lina, just looking") | See what is for sale without signing up | Browse, search, filter, view listings and seller profiles |
| **Buyer** ("Georgi, hunting a bargain") | Find a good deal and contact the seller fast | Favourites, one-tap "Message seller", live chat |
| **Seller** ("Maria, decluttering the flat") | List an item in a minute and manage replies | Camera or photo library, a guided listing form, an inbox |
| **Moderator** ("Niki, keeps the place clean") | Act on reports quickly | A Moderation section, visible only to admins |

Buyer and seller are the same account. There is no mode switch. Chapter 2 describes every journey.

## 1.3 What is built

```mermaid
flowchart TB
    subgraph NEW["New in this project"]
        IOS["iPhone app<br>Expo SDK 58, React Native 0.88<br>not yet run on a device"]
        PREV["Web demo<br>the same app in a browser, on Vercel"]
        PKG["Shared code packages<br>data schemas and API client"]
    end
    subgraph COPY["Copied from the original, run by this project"]
        WEB["Web app copy<br>in the repository, not deployed"]
        API["Express API and realtime chat<br>on Render"]
        IMG[("Photo storage<br>Cloudflare R2")]
    end
    subgraph ORIG["Original MarketPlace-C2C, live and untouched"]
        OWEB["Website on Netlify<br>with its own API"]
        DB[("Postgres database on Neon<br>shared by both projects")]
    end
    IOS --> PKG
    PREV --> PKG
    PKG -- "HTTPS and WebSocket" --> API
    API --> DB
    API --> IMG
    OWEB --> DB
    OWEB -. "code copied once, 81024de" .-> WEB
```

*Figure 1.4: The iPhone app and the web demo talk to this project's own API. That API uses the original website's database, so the app and the website see the same listings, chats and accounts. The app never connects to the database directly, and the original website's code and hosting are not changed (decision D15).*

| Deliverable | Status | Where it runs |
|---|---|---|
| **iPhone app** | Built. A native app design with Apple's current look (Liquid Glass tab bar, large titles, sheets, haptics). Every feature of the copied web app has an iPhone equivalent, plus the safety features Apple requires (block, report a message, content filter). Sign in with Apple is built but switched off. It has never run on a real iPhone or simulator, because there is no Mac. | Not in the App Store (chapter 7) |
| **Web demo** | Live at https://marketplace-c2c-ios-mobile.vercel.app. The same code compiled for the browser; on a wide screen it stays phone-width in the middle. Anyone can try the app here before it is in the store. | Vercel (free Hobby plan) |
| **Separate repository** | Done. MarketPlace-C2C-iOS, a copy of the original MarketPlace-C2C at commit `81024de`, with its own web app and API (D15). The original's code is never changed. | GitHub |
| **Backend** | Live at https://marketplace-c2c-ios.onrender.com. This project's copy of the API. It uses the original website's Neon database, so it works with real accounts and listings. The free instance sleeps when idle, so the first request can take about 30 to 60 seconds. | Render (free), Neon, R2 |
| **Web-app copy** | In the repository, not deployed. The original website already shows the same data, because the database is shared. | Not deployed |
| **Backend changes** | Built. Additive changes to this project's copy of the API so a phone can use it safely (for example ban enforcement, user blocking, message reports). Their five database migrations (0010 to 0014) were reviewed by the owner and applied to the shared database. The original website keeps working unchanged. | This project's API |
| **Documentation** | Product, architecture and decision records in the repository, and this PDF | Repository |

**Not built, by decision:**

- **Out of scope (owner's decision):** seller reviews and ratings.
- **Not ported:** mark-as-sold with buyer confirmation, and the item condition field. The original website added both after this project copied it.
- **On the roadmap:** push notifications (D14), an Android app (chapter 5). In-app payments are not needed (chapter 7). Image moderation is an open question (chapter 11).

## 1.4 Where the project stands

| Phase | Status | What it produced |
|---|---|---|
| **Phase 0: Discovery and plan** | Done (2026-12-09) | A map of the existing web app and API; research on the tech stack and Apple's rules; personas, journeys, 42 screens, 29 flow diagrams; 15 architecture documents and 18 decision records; the migration plan |
| **Approval** | Done (2026-12-09) | All 14 decisions (D1–D14) approved as recommended |
| **Separate repository (D15)** | Done (2026-12-09) | The work moved to the new MarketPlace-C2C-iOS repository; the original stays untouched |
| **Phase 1: Foundation** | Done (2026-12-09) | Monorepo, shared packages, CI, team standards, the Expo app shell |
| **Phase 2: Parallel build** | Done (2026-12-10) | All screens, backend changes, design system, tests |
| **Moderation** | Done (2026-12-10) | Report a listing, a user or a message; block and unblock; blocked-users list; admin queue with dismiss, ban and unban; the suspended screen for banned users |
| **Phase 3: Demo deploy** | Done (2026-12-10) | Web demo on Vercel and the API on Render, using the shared database |
| **Phase 4: Hardening** | Partly done | Browser checks done (accessibility, three phone widths, screenshots). Device checks need a Mac. |
| **Store launch** | Not started, on purpose | Needs a Mac and an Apple Developer account (chapter 7) |

Nothing of the iPhone app is in the App Store. The web demo is live, and the original MarketPlace-C2C website is live and unchanged. Where a store build's production backend will run is still an owner decision.

## 1.5 Key decisions

All fourteen were approved on 2026-12-09, and the owner added D15 the same day. The technical reasoning is in chapter 3 (ADR summary).

| ID | Decision | In plain language |
|---|---|---|
| D1 | Styling with **Uniwind + Tailwind 4** | The library that turns design tokens into styles. Chosen because the requested option (NativeWind) is not yet stable on Expo SDK 58. NativeWind 4 stays as a fallback. |
| D2 | Demo API on **Render free**, new Neon database, separate R2 bucket | The free tier sleeps after 15 minutes idle, so the app shows a "Starting the server" banner. **Changed later by the owner:** the API uses the original website's Neon database instead of a new one. |
| D3 | **App Store safety features** built in Phase 2, behind switches | Block a user, report a message, a content filter (off in production until enabled) and Sign in with Apple. Apple requires them (chapter 7). **Today:** all built; Sign in with Apple stays off until there is an Apple Developer account. |
| D4 | **Three security fixes** in the API | Banned users can no longer post; an account-takeover gap in Google sign-in is closed; session renewal becomes atomic. |
| D5 | Web-preview tokens in memory and `sessionStorage` with a strict content policy | Safer than today's web app. The iPhone uses the Keychain. |
| D6 | **One repository** for web, API and iPhone (the new MarketPlace-C2C-iOS, see D15) | Shared code, one CI. The original's hosting is never touched, so there is no merge-day step. |
| D7 | The web app adopts the shared API client **later** | Keeps the web app's behaviour unchanged. |
| D8 | **Biome** for lint and format | Organisation standard, one fast tool. |
| D9 | **jest-expo** for app component tests | Expo's supported runner; vitest everywhere else. |
| D10 | **TypeScript 6** | TypeScript 7 lacks the compiler API that Expo and other tools need. |
| D11 | **Moderation on iPhone** for admins | Faster response to reports, which Apple expects. |
| D12 | Name "MarketPlace", bundle ID `com.marketplacec2c.app` (placeholder), link scheme `marketplace` | The bundle ID is hard to change after the first upload. |
| D13 | Demo email via the owner's **Gmail API** credentials | Verify-email and reset-password work end to end in the demo. |
| D14 | **Push notifications on the roadmap** | They need an Apple account to build and test. Chat updates live while the app is open. |
| D15 | **Separate repository and projects**: MarketPlace-C2C-iOS, a copy of MarketPlace-C2C at `81024de`, with its own API, web app and demo services | The original and its live site stay untouched. The copies will drift from the original, and the owner still has to decide where this project's production runs. The database is the exception: it is shared (see D2). |

## 1.6 What "done" means

| Level | Definition |
|---|---|
| **Feature done** | Built for the screen's five states (loading, empty, error, offline, success); works with VoiceOver and large text; has tests; passes lint, type-check and CI; reviewed. |
| **Project done (M5)** | Milestones M1–M4 met; pull request into this project's `main` open with green CI and a working web demo link; documentation and this PDF complete; every item that could not be checked without a Mac or an Apple account is listed as "verify on device". |
| **Store-ready** | Apple account active; legal pages complete (no placeholders); App Privacy answers, age rating, export compliance and EU trader status set; screenshots and review notes ready; a demo account that never expires (chapter 7 checklist). |
| **Launched** | Version 1.0 approved and released (phased over 7 days); crash-free sessions at or above 99.5 %; the release train running (chapter 8). |

## 1.7 Cost and risk in one paragraph

The cheapest workable launch year costs about **99 USD** (the Apple Developer Program [S23](99-sources.md#s23)), with every other service on a free tier. A more robust setup (paid build service, paid hosting, error monitoring) costs about **1,143 USD** in the first year (chapter 10), **as of 2026-12-09**. The biggest risks are an App Review rejection, the missing Mac and Apple account during development, and legal pages that still contain placeholders (chapter 11).
