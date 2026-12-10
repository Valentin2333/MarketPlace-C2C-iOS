# MarketPlace for iPhone: technical documentation PDF

This folder has the source of the technical documentation PDF for the MarketPlace iPhone app (Expo SDK 58, React Native 0.88). It is written for clients, investors and other non-developers, with enough detail for developers.

**Status (2026-12-10).** The content is written: Markdown and Mermaid only. The build pipeline lives in `tooling/docs-pdf` (`@marketplace/docs-pdf`, TypeScript only) and writes `MarketPlace-iOS-Technical-Documentation.pdf` into this folder.

| Command (repo root) | What it does |
|---|---|
| `pnpm docs:pdf` | Checks the sources, renders the Mermaid diagrams (cached by content hash in `tooling/docs-pdf/.cache`), builds one HTML file and prints the PDF with Playwright Chromium. Needs `pnpm exec playwright install chromium` once. |
| `pnpm docs:pdf:check` | Structure only, no browser: front matter, links, citation IDs, a diagram and a summary in every chapter, a caption under every diagram, every source cited and source IDs without gaps, the timeline first. Runs in the CI lint job. |
| `pnpm docs:pdf:verify [pages…]` | Reads the PDF back with pdfjs (TOC, page footers, chapter pages, figure captions, sparse pages) and renders the given pages to PNG in `tooling/docs-pdf/.cache/verify`. |

The build fails with the file and line for any broken link, unknown citation or diagram that does not render. It also prints a note for diagrams that print below 60 % of their natural size; split those. Two layout aids change only how a diagram is laid out, never its content: a top-down flowchart or a timeline that would print below 75 % is rendered sideways (`LR` or `TD`) when that prints larger, and a diagram that would leave a large gap on the page before it is scaled down to fit that gap if it stays at 42 % or more.

**When to regenerate the PDF.** The PDF is committed, but regenerate and commit it only at milestones (a review, a release, a hand-over), not on every source edit: each rebuild adds about 8 MB to the repository history. Between milestones, `pnpm docs:pdf:check` in CI keeps the sources valid.

## 1. Chapters

The chapters are in `src/`. The build joins them in file-name order. There are 58 diagrams in total.

| File | Chapter | Diagrams |
|---|---|---|
| `00-cover.md` | Cover, how to read this document, chapter map | 1 |
| `01-timeline-and-summary.md` | 1. Timeline and executive summary (the document opens with the timeline) | 4 |
| `02-user-flows-and-screens.md` | 2. User flows and screens | 16 |
| `03-architecture.md` | 3. Architecture | 14 |
| `04-design-system.md` | 4. Design system | 3 |
| `05-ios-vs-android.md` | 5. iOS vs Android | 2 |
| `06-testing-strategy.md` | 6. Testing strategy | 2 |
| `07-deployment-procedure.md` | 7. Deployment procedure (App Store) | 3 |
| `08-release-and-maintenance.md` | 8. Release and maintenance | 5 |
| `09-engineering-standards.md` | 9. Senior developer responsibilities and engineering standards | 2 |
| `10-costs-and-accounts.md` | 10. Costs and accounts | 2 |
| `11-risks-and-open-questions.md` | 11. Risks and open questions | 2 |
| `90-glossary.md` | Glossary (about 168 terms) | 1 |
| `99-sources.md` | Sources S1 to S160 | 1 |

## 2. Pipeline notes

These are the rules the pipeline (T6) relies on.

### 2.1 Front matter

Every chapter starts with YAML front matter:

```yaml
---
title: "Architecture"
chapter: 3
summary: "One or two plain-language sentences."
---
```

| Field | Use |
|---|---|
| `title` | Chapter title, running header and table-of-contents entry |
| `chapter` | Sort key and chapter number. 0 is the cover, 90 is the glossary, 99 is the sources. Show numbers only for 1 to 11. |
| `summary` | Show it as a **summary box** (a shaded call-out) right under the chapter title. It is plain text, with no Markdown. |

Headings inside a chapter are already numbered (`## 3.4 Authentication`). The build must not number them again.

### 2.2 Citations

- In the text, a citation is a link to the sources chapter: `[S12](99-sources.md#s12)`.
- In `99-sources.md`, each ID cell starts with an anchor: `<a id="s12"></a>S12`.
- When the chapters are joined into one HTML file, rewrite `99-sources.md#` to `#` so the links stay inside the document. Today no chapter links to another chapter file. If one is added later, give it the same rewrite.
- Facts that can change (fees, review times, SDK rules, prices) say "as of 2026-12-09".

### 2.3 Mermaid

The diagrams were written for **mermaid-cli 12** and an **A4 portrait** page. `pnpm docs:pdf:check` checks each diagram's type and caption, and `pnpm docs:pdf` renders them all; the build switches a diagram's direction or shrinks it when it is too wide for the page.

| Rule | Why |
|---|---|
| `flowchart TB` by default, about 15 to 20 nodes at most | Fits the width of an A4 page |
| Every label is quoted: `A["Label"]` | Avoids parser errors from brackets and symbols |
| `<br>` for line breaks inside labels | Mermaid's supported line break |
| No node or subgraph called `end`, `start` or `and` | Reserved or ambiguous words |
| No semicolons in labels, no commas in gantt task names | They break the parser |
| Gantt charts use `excludes weekends` | Durations are working days |

Diagram types used: `flowchart`, `sequenceDiagram`, `stateDiagram-v2`, `gantt`, `timeline`, `quadrantChart` and `pie` (with `showData`). `timeline` and `quadrantChart` are the most fragile, so check them first.

### 2.4 Tables and page breaks

Some tables are wide, for example the screen inventory in chapter 2, the risk register in chapter 11 and the glossary. Use a small table font (about 8.5 pt) and let long tables break across pages with the header row repeated. Start every chapter on a new page.

## 3. Screenshots

Screenshots are real captures of the web demo build. Each one is a Markdown image with a caption under it:

```markdown
![Browse — light](../../assets/screens/browse-light.png)

*Figure 2.16: Browse (BRW-01). Two-column grid, search at the top, the floating tab bar at the bottom.*
```

The paths are relative to `docs/pdf/src/`, so the files are in `docs/assets/screens/`. They come from the Playwright spec `e2e/tests/docs/screens.spec.ts`, which runs against the local end-to-end stack (embedded Postgres and the seeded test data, so no real users appear). It is skipped unless `DOCS_SCREENS` names the output folder. Light shots come from the `mobile-web-light` project and dark ones from `mobile-web-dark` (iPhone 15 viewport, 2× pixels). To refresh them, from `e2e/`:

```sh
DOCS_SCREENS="<absolute path to docs/assets/screens>" npx playwright test tests/docs/screens.spec.ts --project=mobile-web-light --project=mobile-web-dark
```

Two screens need a special state: **suspended** bans a throwaway user through the admin API first, and **update required** answers the app's `/config` request with a minimum supported version above the app's, which is what the API sends when `MIN_SUPPORTED_APP_VERSION` is set. The camera explainer (PRM-01) exists only on an iPhone, so it has no screenshot until the app runs on one; its figure was removed from chapter 2.

There are 20 files.

| File | Screen ID | Used in |
|---|---|---|
| `browse-light.png` | BRW-01 | Figure 2.16, Figure 4.3 |
| `browse-dark.png` | BRW-01 | Figure 4.4 |
| `filters-light.png` | BRW-02 | Figure 2.17 |
| `listing-detail-light.png` | BRW-03 | Figure 2.18, Figure 4.5 |
| `listing-detail-dark.png` | BRW-03 | Figure 4.6 |
| `favorites-light.png` | FAV-01 | Figure 2.19 |
| `sell-light.png` | SEL-01 | Figure 2.20 |
| `new-listing-light.png` | SEL-02 | Figure 2.21 |
| `inbox-light.png` | INB-01 | Figure 2.22 |
| `chat-light.png` | INB-02 | Figure 2.23, Figure 4.7 |
| `chat-dark.png` | INB-02 | Figure 4.8 |
| `profile-light.png` | PRO-01 | Figure 2.24 |
| `settings-light.png` | PRO-03 | Figure 2.25 |
| `delete-account-light.png` | PRO-06 | Figure 2.26 |
| `login-light.png` | AUT-01 | Figure 2.27, Figure 4.9 |
| `login-dark.png` | AUT-01 | Figure 4.10 |
| `report-light.png` | RPT-01 | Figure 2.28 |
| `moderation-light.png` | ADM-01 | Figure 2.29 |
| `suspended-light.png` | SYS-02 | Figure 2.30 |
| `update-required-light.png` | SYS-05 | Figure 2.31 |

If a screenshot file is missing, the build shows a grey box with the caption instead of failing.

## 4. Open "unconfirmed" items

These were researched on 2026-12-09 and no official source settled them. The text marks them **unconfirmed** and gives no citation. Chapter 11.5 has the same list for readers.

| Topic | What is unknown | Where it appears |
|---|---|---|
| iOS 27 SDK deadline | The exact day in April 2027. Apple says "Starting April 2027" (S7, S8), but it is not yet on the Upcoming Requirements page (S6). | Ch 1, 5, 7, 99 |
| Expo SDK 59 | Release date | Ch 1, 8 |
| Apple enrollment | How long Apple's own enrollment review takes (the D-U-N-S part is documented) | Ch 1, 7 |
| App name | Whether "MarketPlace" is free in App Store Connect | Ch 7 |
| App Privacy | Whether a typed city should be declared as "Coarse location" (owner's call) | Ch 7 |
| Encryption | Whether the year-end self-classification report applies (S58 says "might") | Ch 7, Q16 in ch 11 |
| Guideline 1.2 | Any number behind "timely responses" to reports | Ch 11 (Q6 proposes a 24-hour target) |
| Apple design tools | Whether SF Symbols 8 and Icon Composer 2 are out of beta | Ch 11 |
| Signing lifetimes | Exact validity of distribution certificates and App Store profiles (the technotes say "typically" one year) | Ch 7, 11 |
| Certificate limit | Apple allows one distribution certificate of each type per team, Expo's docs say up to three per account (S50 vs S79) | Ch 7, 11 (N5), 99 |
| Accessibility Nutrition Labels | When they become required (S34 gives no date) | Ch 6 |
| iPhone SE | Whether it runs iOS 27 | Ch 6 |
| Play target API | The next deadline after API 36 (none announced) | Ch 11 |
| Android 18 | Its API level | Ch 11 |
| Google OAuth | Price of Sign in with Google, whether `gmail.send` needs verification or a security assessment for this app, whether JavaScript origins accept wildcards | Ch 10, 11 |
| Google Workspace | Subscription price (not researched) | Ch 10 |
| Expo build images | How many older SDKs EAS Build still supports | Ch 8, 11 |
| Render | Whether a second workspace gets its own 750 free hours | Ch 10, 11 |
| Cloudflare R2 | Whether the free tier is per account or per bucket | Ch 11 |

## 5. Keeping it current

- Check prices, review times and Apple/Google rules again before each PDF release. Update the "as of" date and the source table.
- When a planned feature is built, change its status in chapter 1 (1.4) and in the screen inventory in chapter 2. Do not describe planned work as built.
- Add any new term to `90-glossary.md` in alphabetical order.
