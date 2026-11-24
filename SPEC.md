# SPEC.md — Country-First Market Intelligence & GTM Validation Engine

## 1. Product Goal & System Overview
Build a full-stack multi-tenant SaaS application that discovers **150–200 real, country-locked product problems** across **Web/SaaS, Android, and iOS**, filters and evaluates them using a deterministic **0–100 Opportunity Scoring & Kill-Switch Engine**, generates **Alex Cowan’s 4-Pillar pitch & discovery kits**, deploys hosted **Gate 2 validation landing pages with interactive calculators and Stripe deposits**, and outputs a complete **End-of-Report Transparency Summary** listing every query, discovery website, raw problem URL, and competitive intelligence source used.

---

## 2. Architecture & Hosting Constraints (Cloudflare-First)
- **Framework:** Next.js (App Router, TypeScript, Tailwind CSS, shadcn/ui, Lucide icons)
- **Cloudflare Adapter:** `@opennextjs/cloudflare` targeting Cloudflare Workers (`nodejs_compat` enabled, compatibility date `>= 2024-09-23`, NO `export const runtime = "edge"`).
- **Database:** Cloudflare D1 (SQLite) via Drizzle ORM (`drizzle-orm/d1`).
- **Storage:** Cloudflare R2 bucket (`EXPORTS_BUCKET`) for downloadable CSV/Markdown/PDF audit reports.
- **Async Background Execution:** Cloudflare Queues (`SCAN_QUEUE`) or non-blocking batch workers for harvesting 150–200 items and running Map-Reduce Gemini evaluations.
- **External APIs:**
  - `SERPER_API_KEY`: Geo-locked Google Search API (`gl` + `hl` parameters, `num: 20` per query).
  - `GEMINI_API_KEY`: `@google/genai` (`gemini-2.5-flash`) using strict `responseMimeType: "application/json"` and `responseSchema`.
  - `STRIPE_SECRET_KEY`: Stripe Checkout for SaaS plans (€49/mo Starter, €149/mo Pro, €299/mo Studio) and Gate 2 refundable €5–€25 validation deposits.

---

## 3. Core Functional Requirements

### 3.1 Country & Platform Selection (`/` & `/workspaces/new`)
- User selects a **Target Country** (`NL` Netherlands, `DE` Germany, `UK` United Kingdom, `US` United States, `AE` UAE — extensible via `country_packs` table) and target platforms (`Web / SaaS`, `Android`, `iOS`, or `All`).
- Each country pack pre-configures:
  1. Local complaint & SME forums (e.g., `klacht.nl`, `higherlevel.nl`, `radar.avrotros.nl`, `tweakers.net`).
  2. National tax, regulatory, and consumer watchdog domains (e.g., `belastingdienst.nl`, `rvo.nl`, `consument.acm.nl`, `eur-lex.europa.eu`).
  3. Open government statistics portals (e.g., `cbs.nl`, `data.overheid.nl`, `pdok.nl`, `eurostat`).
  4. Country App Store storefront code (`nl`, `de`, `gb`, `us`, `ae`) and top utility/finance app IDs.
  5. Competitor review & app intelligence domains (`g2.com`, `capterra.com`, `alternativeto.net`, `appfigures.com`, `sensortower.com`, `appfollow.io`, `similarweb.com`).

### 3.2 Real Data Harvester (150–200 Country-Locked Problems)
- Must collect **150–200 unique, deduplicated real URLs** per country scan across 4 parallel collectors:
  1. **Web & Forum Pain Collector (Class A, ~60–75 items):** `site:` queries on local complaint boards/SME forums + public Reddit `.json` searches (`r/SaaS`, `r/Entrepreneur`, and local country subreddits).
  2. **iOS & Android Review Collector (Class A, ~45–60 items):**
     - iOS: Apple unauthenticated storefront RSS feeds (`https://itunes.apple.com/{cc}/rss/customerreviews/page={1..2}/id={appId}/sortBy=mostRecent/json`) filtered strictly to `im:rating <= 2`.
     - Android: Geo-locked `site:play.google.com/store/apps` 1–2 star snippets + `r/androidapps` / XDA threads.
  3. **Regulatory & Stats Collector (Class B & C, ~25–35 items):** Official `.gov` / `.overheid.nl` / regulator enforcement deadlines, fines, and national statistical datasets.
  4. **Competitor & Solution Collector (Class D, ~20–30 items):** `G2`, `Capterra`, `AlternativeTo`, `Appfigures`, `Sensor Tower`, and `Similarweb` metadata showing pricing tiers, abandoned apps, and missing regional compliance features.
- Log **every single search query string, API endpoint, timestamp, and result count** into `query_execution_logs`.

### 3.3 3-Stage Map-Reduce Evaluation & Deterministic 0–100 Scorer
- **Stage 1 (Parallel Map — 4 batches of 50):** Call `gemini-2.5-flash` to scrub PII (names, usernames, emails for GDPR/AVG compliance), translate native excerpts into English, verify `isCountryRelevant === true`, assign a normalized `themeSlug`, and flag `hasHardForcingEvent`.
- **Stage 2 (Deterministic Grouping):** Cluster by `themeSlug`, discard isolated 1-off complaints (`count < 2`), verify triangulated evidence diversity, and select the top 10 clusters.
- **Stage 3 (Reduce & Deterministic Scoring):**
  - Synthesize **Alex Cowan’s 4 Pillars** (`persona` with screener rule, `problemScenario`, `currentAlternatives`, `valueProposition`), apply the **Anti-Feature Filter** (reject "vitamin" dashboards; isolate 1 core workflow), and generate a plain-English **"Why Choose This Problem"** breakdown (Forcing Event, Financial Stakes, Proven Spend, $0-CAC Channel).
  - Run deterministic TypeScript scoring (never let the LLM calculate totals):
    - `rawScore = (pain * 5) + (wtp * 4) + (frequency * 3) + (whitespace * 3) + (organic * 3) + (urgency * 2)`
    - **Kill-Switch 1:** If `organic === 1`, cap `finalScore` at `49` (`No-Go`).
    - **Kill-Switch 2:** If `triggersLegalLiability === true` (unauthorized legal/tax advice or GDPR violation), cap `finalScore` at `49` (`No-Go`).
    - **Verdict Tiers:** `> 70` = `Tier 1 Go` | `50–70` = `Tier 2 Hold` | `<= 49` = `No-Go`.
  - Slice and rank the **Top 5 Opportunities**.

### 3.4 Competitive Analysis per Top-5 Problem
- For each of the Top 5 problems, run a targeted Class D competitor audit identifying incumbent SaaS apps, mobile apps, or manual workarounds, their pricing models, verified 1–3 star weaknesses, direct competitor website URLs, and review/metadata URLs (`G2`, `Capterra`, `Appfigures`, `Sensor Tower`, `App Store`, `Google Play`).

### 3.5 Pitch Kit & Hosted Validation Landing Page (`/v/[slug]`)
- Clicking **"Validate & Pitch"** on any Top-5 problem generates:
  1. Investor/Partner Pitch Card + localized outreach DM + 15-minute past-behavior discovery interview script.
  2. A live, public hosted validation page at `/v/[slug]` featuring:
     - High-urgency H1 headline & subheadline
     - Interactive **5-Question Diagnostic / Audit-Readiness Calculator** with instant score output
     - 3-part Anti-Feature MVP scope blocks + mandatory non-legal-advice disclaimer
     - Email waitlist signup + **Stripe Checkout** for a refundable €5–€25 early-access deposit
  3. **Gate 1–3 Live Conversion Tracker** measuring interview pain confirmation (`>= 60%`), visitor-to-signup conversion (`>= 5%`), deposit conversion, and `LTV:CAC >= 4:1`.

### 3.6 Mandatory End-of-Report Transparency Summary (`/results/[scanId]`)
Every scan report UI and downloadable Markdown/CSV export MUST end with a complete **Transparency & Audit Summary** containing:
1. **Platforms & Data Breakdown:** Exact counts and percentages of `Class A`, `Class B`, `Class C`, and `Class D` items across `Web / SaaS`, `Android`, and `iOS`.
2. **Searchable 150–200 Problem Register:** All discovered problems with `Evidence ID`, `Platform`, `Class`, `English Summary`, `Native Excerpt`, and clickable `Source URL`.
3. **Exact Searches & Endpoints Executed:** Every search query (`q`, `gl`, `hl`) and RSS/JSON API URL called during the run.
4. **All Problem Discovery Websites Used:** Grouped directory of every website/domain scraped with clickable sample URLs.
5. **Competitive Analysis & Competitor URLs Used:** Complete table of incumbent competitors found, their pricing, weaknesses, and all competitor/review URLs checked (`G2`, `Capterra`, `AlternativeTo`, `Appfigures`, `Sensor Tower`, `AppFollow`, `Similarweb`, and direct pricing URLs).

---

## 4. Database Schema (`src/db/schema.ts` — Drizzle D1 SQLite)
Create tables for:
1. `scans`: `id`, `userId`, `countryCode`, `countryName`, `platformsJson`, `status` (`running` | `completed` | `failed`), `totalCollected`, `createdAt`.
2. `evidenceItems`: `id`, `scanId`, `evidenceCode` (`EVD-001`..`EVD-200`), `platform`, `evidenceClass` (`A`..`D`), `themeSlug`, `sourceUrl`, `domainHost`, `publishedDate`, `nativeExcerpt`, `englishTranslation`, `hasHardForcingEvent`.
3. `queryLogs`: `id`, `scanId`, `platform`, `evidenceClass`, `queryOrEndpoint`, `targetDomain`, `resultsCount`, `executedAt`.
4. `top5Candidates`: `id`, `scanId`, `rank` (`1`..`5`), `themeSlug`, `problemTitle`, `platformsJson`, `persona`, `problemScenario`, `currentAlternatives`, `valueProposition`, `painScore`, `wtpScore`, `frequencyScore`, `whitespaceScore`, `organicScore`, `urgencyScore`, `finalScore`, `verdict`, `killSwitchesJson`, `whyChooseJson`, `citedUrlsJson`.
5. `competitorAudits`: `id`, `candidateId`, `incumbentName`, `platform`, `pricingModel`, `verifiedWeakness`, `competitorUrl`, `reviewSourceUrl`.
6. `validationPages`: `id`, `candidateId`, `slug` (unique), `locale`, `outreachDm`, `interviewScriptJson`, `landingCopyJson`, `calculatorQuestionsJson`, `depositCents`, `visitorsCount`, `signupsCount`, `depositsCount`, `interviewsTotal`, `interviewsConfirmed`.

---

## 5. Implementation & Verification Plan for Agent Execution
1. **Scaffold & Bindings:** Ensure `wrangler.jsonc` configures `nodejs_compat`, D1 (`DB`), R2 (`EXPORTS_BUCKET`), and Queues (`SCAN_QUEUE`). Add `"cf-typegen": "wrangler types"` and run `npm run preview` to verify local Workers runtime compatibility.
2. **Seed Country Packs:** Pre-populate `NL`, `DE`, `UK`, `US`, and `AE` source registries.
3. **Build Backend Pipeline:** Implement `countryHarvester.ts`, `competitorHarvester.ts`, `evaluateBatch.ts`, and `auditReportBuilder.ts`.
4. **Build Frontend Views:**
   - `/` — Country & Platform Scan Launcher + Recent Scans list
   - `/results/[scanId]` — Top 5 Ranked Opportunities, Pitch/Script Drawer, Searchable 150–200 Problem Table, and the 5-Part End-of-Report Transparency Summary + CSV/Markdown Export button
   - `/v/[slug]` — Public Hosted Validation Landing Page + Interactive 5-Question Calculator + Stripe Deposit Checkout
5. **QA Verification:** Run a full test scan for `Netherlands (NL)` in the local Workers preview server, verify `150–200` real URLs are saved, verify Top 5 deterministic scoring and Kill-Switches, test `/v/[slug]` calculator interaction, and confirm zero build/type errors via `npm run build`.
