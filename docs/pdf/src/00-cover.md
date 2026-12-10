---
title: "MarketPlace for iPhone: technical documentation"
chapter: 0
summary: "This document explains how the MarketPlace C2C second-hand marketplace was brought to the iPhone: what is built, how it works, what is still missing, what a store launch would take, what it costs and what could go wrong. It is written for clients, investors and other non-developers first, with enough detail for engineers to follow."
---

# MarketPlace for iPhone

## Technical documentation: plan, architecture, store launch and maintenance

| | |
|---|---|
| **Product** | MarketPlace: a second-hand marketplace where people sell to each other (C2C, consumer to consumer) |
| **This project** | A native iPhone app plus a web version of the same app, in its own repository, MarketPlace-C2C-iOS. The repository also holds copies of the original web app and backend. The app talks to this project's copy of the backend, which uses the original website's database. |
| **The original** | MarketPlace-C2C, the web app this project was copied from (commit `81024de`). It and its live site are not changed by this project. |
| **Document date** | 2026-12-10 |
| **Project status** | All screens are built, including moderation. The app runs as a live web demo at https://marketplace-c2c-ios-mobile.vercel.app. It has never run on a real iPhone or simulator (there is no Mac yet), and it is **not in the App Store**. |
| **Technology** | Expo SDK 58, React Native 0.88, TypeScript 6, one shared Express API and Postgres database |
| **Audience** | Clients, investors and stakeholders; developers joining the project |
| **Status of visuals** | Screenshots are real captures of the web version in an iPhone 15-sized browser window, taken with sample data on 2026-12-10 |

> **A note on tense.** "The app does X" means X is built and can be tried in the web demo. Work that is not built is marked **planned**, **not built** or **out of scope**. Anything that needs a Mac, a real iPhone or an Apple Developer account (store builds, TestFlight, App Store release) has not been done yet.

## How to read this document

```mermaid
flowchart TB
    WHO["Who are you?"]
    BIZ["Client or investor"]
    PM["Product or design"]
    DEV["Developer"]
    OPS["Release or support owner"]
    C1["1 Timeline and summary"]
    C10["10 Costs and accounts"]
    C11["11 Risks and open questions"]
    C2["2 User flows and screens"]
    C4["4 Design system"]
    C3["3 Architecture"]
    C6["6 Testing strategy"]
    C9["9 Engineering standards"]
    C7["7 Deployment procedure"]
    C8["8 Release and maintenance"]
    C5["5 iOS vs Android"]
    WHO --> BIZ
    WHO --> PM
    WHO --> DEV
    WHO --> OPS
    BIZ --> C1
    BIZ --> C10
    BIZ --> C11
    PM --> C2
    PM --> C4
    DEV --> C3
    DEV --> C6
    DEV --> C9
    OPS --> C7
    OPS --> C8
    OPS --> C5
```

*Figure 0.1: Suggested reading paths. Every chapter starts with a short summary box, so you can skim the rest.*

## Chapter map

| # | Chapter | What you get |
|---|---|---|
| 1 | Timeline and executive summary | When things happen, what the app is, what "done" means |
| 2 | User flows and screens | Who uses the app, the journeys they take, all 42 screens, permissions |
| 3 | Architecture | How the parts fit together, security, performance, the 19 recorded decisions |
| 4 | Design system | Colours, type, spacing, components, accessibility, how Apple's design rules were applied |
| 5 | iOS vs Android | What would change for an Android version and how long it would take |
| 6 | Testing strategy | The test pyramid, devices, beta testing, release checklist |
| 7 | Deployment procedure | Step by step from Apple account to App Store release |
| 8 | Release and maintenance | Release rhythm, versioning, over-the-air fixes, the yearly maintenance calendar |
| 9 | Engineering standards | What the senior developer owns and how quality is enforced |
| 10 | Costs and accounts | Every account needed and what it costs in the launch year |
| 11 | Risks and open questions | What could go wrong and what still needs a decision |
| 90 | Glossary | Every technical term in plain language |
| 99 | Sources | The official pages behind every fact about rules and prices |

## Conventions

| Convention | Meaning |
|---|---|
| [S12](99-sources.md#s12) | A citation. The number points to a row in chapter 99 (Sources). |
| **as of 2026-12-09** | A fact that changes often (a fee, a deadline, a review time). Check it again before you act on it. |
| **unconfirmed** | No official source settled the point. It is listed as an open item. |
| **planned** / **will** | Not built yet. |
| **Indicative** | A duration or date estimated by the team, not a commitment. |
| D1–D15, R1–R14, ADR 0001–0019 | IDs for the approved decisions, the risks and the architecture decision records. They match the project's planning documents. |
