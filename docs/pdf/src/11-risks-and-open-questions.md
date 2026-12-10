---
title: "Risks and open questions"
chapter: 11
summary: "Fourteen risks were identified in the migration plan. The most serious are legal pages that still contain placeholders (certain, and blocking for the store), an App Review rejection, and developing without a Mac or an Apple account. Each has a mitigation. Several decisions still need the owner before the store launch, chiefly the Apple account type, the legal pages, the minimum age, the EU trader status and where this project's production runs."
---

# 11 Risks and open questions

This chapter combines the risk register (migration plan §9), the owner's open items (migration plan §12), the open questions in `docs/architecture/README.md` and new points found while writing this document.

## 11.1 Risk map

```mermaid
quadrantChart
    title Risk map, likelihood against impact
    x-axis Low likelihood --> High likelihood
    y-axis Low impact --> High impact
    quadrant-1 Act now
    quadrant-2 Plan and monitor
    quadrant-3 Accept and watch
    quadrant-4 Reduce or accept
    R1: [0.80, 0.56]
    R2: [0.56, 0.86]
    R3: [0.47, 0.53]
    R4: [0.80, 0.20]
    R5: [0.97, 0.47]
    R6: [0.40, 0.44]
    R7: [0.58, 0.42]
    R8: [0.20, 0.47]
    R9: [0.16, 0.60]
    R10: [0.95, 0.91]
    R11: [0.91, 0.60]
    R12: [0.47, 0.22]
    R13: [0.64, 0.47]
    R14: [0.89, 0.27]
```

*Figure 11.1: The fourteen plan risks placed by likelihood (left to right) and impact (bottom to top). Positions are the team's judgement, translated from the High / Medium / Low ratings below.*

## 11.2 Risk register

| ID | Risk | Likelihood / impact | Mitigation | Owner |
|---|---|---|---|---|
| **R1** | No Mac and no Apple account: native-only behaviour (Keychain, WebSocket origin header, haptics, Liquid Glass, Google iOS sign-in) cannot be checked on a device yet | High / Medium | Platform code behind `.native` / `.web` boundaries with unit tests; EAS simulator builds need no Apple account [S81](99-sources.md#s81); Maestro flows written now, run later; every item listed as "verify on device" | Senior developer |
| **R2** | App Review rejection under 1.2 (user content), 4.8 (login), 4.2 (minimum functionality) or 2.5.19 (hidden features) | Medium / High | D3 compliance features; native UI; all switches on for review; demo account with seeded data (chapter 7) | Senior developer |
| **R3** | Styling library maturity: Uniwind is young; NativeWind 4 leaks memory on SDK 58 | Medium / Medium | Phase 1 spike with an exit test; NativeWind 4.2.7 fallback; components wrap the library (chapter 4) | Senior developer |
| **R4** | Render free cold start (about one minute after 15 minutes idle [S132](99-sources.md#s132)) makes the demo feel broken | High / Low | Built: a banner, "Starting the server, this can take up to a minute…", and a 60 s timeout. Or a $7/month instance [S131](99-sources.md#s131) | Owner |
| **R5** | The copied API and web app drift from MarketPlace-C2C (fixes on either side don't flow across) | Certain / Medium | The copy point is fixed at `81024de`. Backend changes are listed in `backend-changes.md`, so they can be ported upstream if the owner ever chooses to. ADR 0019 covers the porting path. | Owner, senior developer |
| **R6** | Google Sign-In on iOS: token audience behaviour unconfirmed; needs a development build | Medium / Medium | Server accepts several audiences; on the web demo it works once the Google client lists the Vercel origin; native sign-in needs an iOS client ID and a device | Senior developer |
| **R7** | Turnstile through a WebView on native: user experience and hostname allowlist | Medium / Medium | Small hosted page; exact hostnames [S138](99-sources.md#s138); test keys in the demo [S139](99-sources.md#s139) | Senior developer |
| **R8** | Web-preview token storage is weaker than the Keychain | Low / Medium | Memory plus `sessionStorage` and a strict Content Security Policy (D5); cookie-proxy upgrade path documented | Senior developer |
| **R9** | Realtime runs on a single API instance with in-memory state | Low now / Medium at scale | Documented; a Redis adapter is the scale-out path | Senior developer |
| **R10** | Legal pages contain placeholders; a privacy policy URL is required for submission [S61](99-sources.md#s61) | Certain / High | Flagged to the owner; the app links to the real pages once complete | **Owner** |
| **R11** | Apple's 2027 changes: iOS 27 SDK required and iPhone Duo screenshots from April 2027 [S7](99-sources.md#s7) [S11](99-sources.md#s11) | Certain / Medium | Build with Xcode 27 on EAS; layouts follow size classes; Duo screenshots in the checklist | Senior developer, designer |
| **R12** | pnpm 12 strictness (blocked build scripts, 24-hour release delay) and Expo autolinking with isolated installs [S155](99-sources.md#s155) | Medium / Low | `allowBuilds` list; a hoisted-linker fallback scoped to the repository | Senior developer |
| **R13** | Scope: compliance features add migrations and endpoints | Medium / Medium | Behind switches; separate commits so each can be reverted alone | Senior developer |
| **R14** | Expo SDK cadence: three releases a year [S82](99-sources.md#s82); SDK 59 already published as a canary | Certain / Low | Pin SDK 58 for this project; upgrade procedure in chapter 8 | Senior developer |

### New points found while writing this document

| ID | Issue | Why it matters | Proposed action |
|---|---|---|---|
| N1 | Google OAuth apps left in "Testing" get refresh tokens that expire after 7 days [S145](99-sources.md#s145) | The Gmail sender token used for verify and reset emails would stop working weekly | Publish the OAuth app to production status; check whether `gmail.send` (a sensitive scope [S144](99-sources.md#s144)) triggers verification |
| N2 | App Review needs a live backend [S27](99-sources.md#s27); the free demo server sleeps after 15 minutes | A one-minute wake-up during review risks a 2.1 rejection | Use a non-sleeping instance during review |
| N3 | Sign in with Apple has no Expo module on Android [S86](99-sources.md#s86) | Apple-created accounts (possibly with a hidden relay email) could not log in on a future Android app | Plan a web-based Apple sign-in or an email fallback before Android |
| N4 | R2 storage price rises on 15 Mar 2027 for existing subscriptions [S135](99-sources.md#s135) | Small cost change | None needed at launch volume |
| N5 | Apple allows one distribution certificate of each type per team [S50](99-sources.md#s50); Expo says up to three [S79](99-sources.md#s79) | Confusing if a certificate must be replaced | Follow Apple's rule; let EAS manage the single certificate |
| N6 | This project's API writes to the original website's live database (an owner decision made after the plan) | A bug or a bad migration here also affects the website's users; the demo seed and reset scripts would overwrite real data | The owner reviews every migration before it is applied, as with 0010–0014; never run the demo scripts against this database; take a database backup before each migration |

## 11.3 What blocks the store launch

```mermaid
flowchart TB
    LCH["App Store launch"]
    T1["Account type decided<br>individual or organization"]
    T2["D-U-N-S number<br>organization only"]
    T3["Apple Developer Program active"]
    L1["Minimum age decided"]
    L2["Legal pages complete<br>no placeholders"]
    L3["EU trader status declared"]
    S1["Support mailbox monitored<br>report response target"]
    F1["Sign in with Apple<br>switched on"]
    B1["Review backend that<br>does not sleep"]
    P1["Production hosting for<br>this project decided (D15)"]
    T1 --> T2
    T2 --> T3
    T1 --> T3
    L1 --> L2
    T3 --> LCH
    L2 --> LCH
    L3 --> LCH
    S1 --> LCH
    F1 --> LCH
    B1 --> LCH
    P1 --> LCH
```

*Figure 11.2: Store-launch dependencies. Blocking, message reports and the content filter are built; Sign in with Apple is built but switched off until the Apple Developer account exists. The rest are owner decisions.*

## 11.4 Open questions for the owner

| # | Question | Why it matters | Needed by |
|---|---|---|---|
| Q1 | Enroll in the Apple Developer Program as an **individual or an organization**? | Organization needs a D-U-N-S number (up to about 7 business days [S24](99-sources.md#s24)); an individual's name is shown as the seller [S23](99-sources.md#s23) | Before store launch |
| Q2 | Confirm the bundle ID `com.marketplacec2c.app` | Hard to change after the first upload | Before the first store build |
| Q3 | Fill in the legal placeholders (`[Company Name]`, address, contact) in Terms and Privacy | Required privacy policy; "placeholder content" is a common rejection [S27](99-sources.md#s27) | Before submission |
| Q4 | Minimum age: keep 18+ from the Terms and set the App Store rating to 18+? | Terms and rating must match; new age-rating answers are due by 12 Jan 2027 [S21](99-sources.md#s21) | Before submission |
| Q5 | Is the EU **trader** status yes or no? | Traders' contact details are published in the EU [S17](99-sources.md#s17) | Before submission |
| Q6 | Is `support@marketplace.bg` real and monitored? Agree a 24-hour target for reports | Guideline 1.2 needs published contact information and timely responses [S1](99-sources.md#s1) | Before submission |
| Q7 | Accept **no image moderation** in v1 (text filter, reports and admin review only)? | Apple requires "a method for filtering objectionable material"; the method is our choice [S1](99-sources.md#s1) | Before submission |
| Q8 | Put the demo API in a **separate Render workspace**? | Free hours are shared per workspace [S132](99-sources.md#s132), and the original MarketPlace-C2C production API is on Render free too | Phase 3, now done; confirm whether settled |
| Q9 | Which **Vercel** account or team hosts the preview? Hobby or Pro? | Hobby is non-commercial [S130](99-sources.md#s130) | **Answered:** a Vercel Hobby project. Revisit before commercial use. |
| Q10 | Create **new** Google OAuth clients for this project: a web client with the web demo origin now, an iOS client later; publish the OAuth app. The original's client stays unchanged | Google sign-in on the web demo works once the client lists the Vercel origin; native sign-in needs the iOS client ID; weekly token expiry otherwise (N1) | **Open:** web origin to add; iOS client before the first store build |
| Q11 | Provide Gmail credentials for the demo API (D13) | Verify and reset emails in the demo | Phase 3, now done; confirm whether settled |
| Q12 | Confirm details of the approved backend changes: content-filter extra terms, retention of reported message text | Privacy policy and moderation | Before the store launch |
| Q13 | Production category list for the seed script | Realistic categories in the demo and production | **No longer needed for the demo:** the shared database already holds the website's categories |
| Q14 | Answer "No" to the age-rating **social media** question? | "Yes" means at least 13+ and a different category [S20](99-sources.md#s20) [S22](99-sources.md#s22) | Before submission |
| Q15 | Declare the typed city as "coarse location" in App Privacy? | A judgement call; answers can change without an update [S15](99-sources.md#s15) | Before submission |
| Q16 | Does the year-end encryption self-classification report apply? | Apple says some apps with exempt encryption "might" need it [S58](99-sources.md#s58) | Legal check, before the first year-end |
| Q17 | Where does this project's **production** run (web domain, API, database, storage)? Or should the backend changes be ported to the original MarketPlace-C2C instead? | A store build needs a production backend. Today the demo API on Render already uses the original website's database (owner decision); where a store build's backend runs is still open (D15, ADR 0019) | Before the first store build |

## 11.5 Facts we could not confirm

These were researched on 2026-12-09 and could not be settled from an official source. They are marked **unconfirmed** wherever they appear.

| Topic | What is unknown |
|---|---|
| iOS 27 SDK deadline | The exact day in April 2027; it is not yet on Apple's Upcoming Requirements page |
| Apple enrollment | How long Apple's own enrollment review takes |
| App name | Whether "MarketPlace" is free in App Store Connect |
| App Privacy | Whether a typed city should be declared as "Coarse location" (the owner's call) |
| Encryption | Whether the year-end self-classification report applies (Apple's page says "might") |
| Certificate limit | Apple allows one distribution certificate of each type per team; Expo's docs say up to three per account |
| Guideline 1.2 | Any numeric meaning of "timely responses" to reports |
| Apple design tools | Whether SF Symbols 8 and Icon Composer 2 have left beta |
| Signing lifetimes | Exact validity of distribution certificates and App Store profiles on a current Apple help page (technotes say "typically" one year) |
| Play target API | The next Play target-API deadline (none announced) |
| Android 18 | Its API level |
| Google OAuth | Pricing for Sign in with Google; whether `gmail.send` requires verification or an assessment for this app; whether JavaScript origins allow wildcards |
| Expo | How many older SDKs EAS Build still supports; the SDK 59 release date |
| Google Workspace | Subscription price (not researched) |
| Render | Whether a second workspace gets its own 750 free hours |
| R2 | Whether the free tier is per account or per bucket |
| Devices | Whether the iPhone SE runs iOS 27 |
| Accessibility labels | When Apple's Accessibility Nutrition Labels become mandatory [S34](99-sources.md#s34) |
