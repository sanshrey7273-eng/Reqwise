# Testing & Verification Plan

## Verification Policy (Gravitas-Aligned)
No requirement or phase is marked complete without observed command output run after the final edit for that phase. Real external integrations (Gemini Flash, Supabase) are always reported separately from mocked unit tests.

## Phase Gates

| Phase | Required Verification | Tools |
|-------|-----------------------|-------|
| Phase 0 | `npm run lint`, `npm run typecheck`, `npm run build`, local `npm run dev` startup check | ESLint, `tsc`, Next.js CLI |
| Phase 1 | Schema validation, evidence matching/offsets, repeated phrases, unsupported claims, vague terms, exclusions, missing info + live Gemini integration check (if key provided) | Vitest, Node/Route Handler tests |
| Phase 2 | Guest workflow end-to-end: request input, live analysis, interactive evidence highlights, 4 tabs, editing, checklist, copy actions | Manual / Playwright / Vitest |
| Phase 3 | Supabase migrations, RLS cross-user denial check (2 accounts), auth flows, project save/reopen/delete, guest mode intact | Supabase + integration tests |
| Phase 4 | Visual verification at 375px, 768px, 1024px, 1440px, `/how-to-use` flow, reduced motion, no console errors | Browser inspection / Playwright |
| Phase 5 | Cross-user RLS verification, rate limiting persistence test, headers check, secret scan | Security test suite / headers check |
| Phase 6 | Full Vitest suite, real integration tests, Playwright E2E corpus (11+ scenarios), WCAG 2.2 AA inspection, production build | Vitest, Playwright, ESLint, `tsc` |
| Phase 7 | Incognito live URL E2E verification on Vercel | Production browser verification |

## Phase 0 Verification Log
- `npm run lint` (`eslint`): Passed (exit code 0, no warnings or errors).
- `npm run typecheck` (`tsc --noEmit`): Passed (exit code 0).
- `npm run build` (`next build` — Next.js 16.5.1 Turbopack): Passed (exit code 0; `/` and `/_not-found` prerendered).
- `npm run dev` (`next dev`): Passed (`✓ Ready in 2.5s` on `http://localhost:3000`), cleanly terminated after verification.

## Phase 1 Verification Log
- Unit & Baseline Dataset Suite (`vitest run`): 4 test files, 30 tests covering input validation, Zod schemas, evidence matching/offsets, repeated quotes, Unicode, fabricated evidence, ambiguity & exclusions, missing decisions, brief/checklist/question formatters, prompt injection warnings, and 10-case Round 2 baseline dataset (mocked deterministic provider for pipeline tests).
- Live Gemini Integration (`POST /api/analyze` against `http://localhost:3000/api/analyze` using `gemini-3.5-flash`):
  - Realistic request ("Build a modern website for my clothing business with login. No payment gateway. Need it ASAP."): HTTP 200, `ALL_EXACT` source offset verification, 3 confirmed (including `No Payment Gateway` exclusion), 2 unclear (`modern`, `ASAP`), 4 missing, 2 deliverables (no payment gateway deliverable), `"To be confirmed"` brief defaults, 6 prioritised questions.
  - Empty request: HTTP 400 (`VALIDATION_ERROR`).
  - Invalid JSON: HTTP 400 (`INVALID_JSON`).
  - Oversized request (8001 chars): HTTP 413 (`PAYLOAD_TOO_LARGE`).

## Phase 2 Verification Log
- Vitest (`npm run test`): 5 test files, 35 tests passed (including `workspace-helpers.test.ts` covering repeated phrases, Unicode/overlapping spans, invalid offset safety, copy formatting, and 6 sample requests).
- Playwright E2E (`npm run test:e2e`, mocked `/api/analyze`): 2/2 passed (full desktop interactive flow + 375px mobile zero-overflow check).
- Live Chromium Browser Verification (real Gemini 3.5 Flash via `/workspace/new`):
  - Test 1 (Explicit Exclusion): HTTP 200, 3 confirmed / 2 unclear / 5 missing, no payment gateway deliverable, `"To be confirmed"` timeline & content ownership, `mobileOverflow: false`, 0 console/page errors.
  - Test 2 (Detailed Request): HTTP 200, 4 confirmed (pages, content ownership, 20 December deadline) / 0 unclear / 5 missing, supplied details not flagged missing.
  - Test 3 (Ambiguous Mobile App): HTTP 200, 1 confirmed (`mobile app for booking appointments`) / 3 unclear (`simple`, `fast`, `easy to use`) / 7 missing (including target platforms & screens).
- Static & Build Gates (post-final-edit): `npm run lint` PASS, `npm run typecheck` PASS, `npm run build` PASS.

## Phase 3 Verification Log
- Vitest (`npm run test`): 6 test files, 40 tests passed (including `auth-and-project-schemas.test.ts` covering timeout coordination, open-redirect sanitization, route protection, and project/profile Zod schemas).
- Playwright E2E (`npm run test:e2e`, mocked `/api/analyze` regression): 2/2 passed.
- Live Supabase Migrations & Security Advisors: Applied `202612120001_initial_schema`, `202612120002_rls_and_save_rpc`, `202612120003_revoke_trigger_rpc`; `get_advisors(security)` reported 0 lints.
- Live Supabase RLS & Cross-User Authorization Verification (2 real accounts, publishable key only):
  - Anon SELECT returned 0 rows; anon RPC returned `permission denied for function save_project_analysis`.
  - Atomic rollback on invalid deliverable reference verified (`0` projects left).
  - Account B cross-user SELECT/UPDATE/DELETE/INSERT/RPC on Account A's project all denied; cross-project FK rejected (`fk_deliverables_same_project_req`); immutable `original_request` trigger verified; cascade delete verified (`0` leftover child rows).
- Live 23-Step Browser Verification (`next start` + real Gemini `gemini-3.5-flash-lite` + real Supabase Auth & Postgres):
  - Guest analysis & Guest Save Prompt verified; invalid login rejected; Account A login, live analysis, brief/checklist/question edits, atomic save, dashboard display, reopen (0 Gemini calls), rename + reload persistence, `/settings` profile update, logout redirect, Account B 404/denial, and project deletion all verified (`0` JS `pageErrors`, `mobileDashOverflow: false`).

## Phase 4 Verification Log
- Static & Build Gates (post-final-edit): `npm run lint` PASS (`eslint`, 0 errors / 0 warnings), `npm run typecheck` PASS (`tsc --noEmit`), `npm run build` PASS (`next build`, 19/19 routes).
- Vitest (`npm run test`): 6 test files, 41 tests passed (including `ILLUSTRATIVE_SAMPLE_ANALYSIS` source offset & exclusion invariant tests in `tests/unit/workspace-helpers.test.ts`).
- Playwright E2E (`npm run test:e2e`): 6/6 passed across `tests/e2e/workspace.spec.ts` and `tests/e2e/phase4-ui.spec.ts` (landing `/` navigation, `/how-to-use` zero-quota `Explore Sample Output` + `Try This Example` -> `/workspace/new?example=clothing`, `/privacy`, `/login`, `/signup`, `/forgot-password`, `/reset-password`, zero horizontal overflow across `375px`, `768px`, `1024px`, `1440px`, and `1920px`).
- Live Production Browser & Visual Verification (`next start` + `gemini-3.5-flash-lite` + Supabase Auth/Dashboard):
  - Real Gemini smoke test on `/workspace/new` (`"Build a modern website for my clothing business with login. No payment gateway. Need it ASAP."`): HTTP 200 (`3` confirmed, `2` unclear, `4` missing).
  - Post-fix production check across `/`, `/how-to-use`, `/privacy`, `/workspace/new`, `/login`, `/dashboard`, `/settings`, and logout: `FINAL_ERRORS: []` (`0` console errors, `0` page errors, `0` 404s).
  - Visual screenshot inspection verified across desktop (`1440x900`) and mobile (`375x812`).

## Phase 4.1 Verification Log
- Static & Build Gates (post-final-edit): `npm run lint` PASS (0 errors, 0 warnings), `npm run typecheck` PASS (`tsc --noEmit`), `npm run build` PASS (20/20 routes including `POST /api/export/excel`).
- Vitest (`npm run test`): 7 test files, 49 tests passed:
  - `tests/unit/baseline-dataset.test.ts` (15 labelled scenarios covering website, e-commerce coffee roastery regression, portfolio, mobile app, detailed spec, ASAP, relative date, exclusions, delivery/pickup, product variants, optional features, duplicates, irrelevant requests, prompt injection, Unicode/multiline, and whitespace input).
  - `tests/unit/verification-and-formatters.test.ts` (6 tests including partial preference preservation for `"sleek"` and `"launch next month"`, e-commerce domain missing rules, and `reviewAnalysisConsistency`).
  - `tests/unit/excel-export.test.ts` (2 tests parsing generated `.xlsx` OOXML bytes with `ExcelJS` to confirm 5 sheets, blank yellow editable cells, `Pending` Data Validation dropdowns, `HIGH -> MEDIUM -> LOW` sorting, edit/manual origin badges, formula injection prefix neutralization, safe filenames, and absence of secrets/prompts).
- Playwright E2E (`npm run test:e2e`): 6/6 passed (including real `Export Excel` button `.xlsx` download check in `tests/e2e/workspace.spec.ts`).
- Live Production Browser, Gemini & Excel Compatibility Verification (`next start` + `gemini-3.5-flash-lite`):
  - Live coffee roastery request (`"Build an online store for our specialty coffee roastery with a product catalog, roast filter, shopping cart, customer accounts, and Stripe checkout. Needs to feel sleek and launch next month."`): HTTP 200, `6` confirmed, `2` unclear (`"sleek"`, `"launch next month"`), `6` domain-relevant missing (`Store pages and structure`, `Product variations and inventory`, `Shipping and fulfillment options`, `Product data and content ownership`, `Tax handling and refund policy`, `Acceptance criteria / definition of done`), `6` deliverables, `8` plain-English prioritised questions, preserved partial brief fields marked `"to be confirmed"`, `0` console/page errors.
  - Real downloaded `Reqwise_Specialty_Coffee_Roastery_Client_Clarification.xlsx` (`15,532` bytes) verified programmatically by both `ExcelJS` and independent Python `openpyxl` (`['Instructions', 'Project Overview', 'Confirmed Requirements', 'Client Clarifications', 'Deliverables Checklist']`). Desktop Excel / LibreOffice CLI (`excel` / `soffice`) were not present on PATH.

## Phase 4.2 Verification Log
- Static & Build Gates (post-final-edit): `npm run lint` PASS (0 errors, 0 warnings), `npm run typecheck` PASS (`tsc --noEmit`), `npm run build` PASS (`next build`, 20/20 routes).
- Vitest (`npm run test`): 7 test files, 49 tests passed (`tests/unit/excel-export.test.ts` verified 5 sheets, `activeTab: 3`, hidden gridlines, `fitToPage: true`, print areas, 4 visible + 5 hidden metadata columns on `Client Clarifications`, 3 visible cols on `Confirmed Requirements` & `Deliverables Checklist`, blank `#FEF9C3` unlocked answer cells, Data Validation dropdowns, worksheet protection, formula neutralization, and secret exclusion).
- Playwright E2E (`npm run test:e2e`): 6/6 passed (including real `.xlsx` download check).
- Live Server & Independent `openpyxl` Verification (`next start` -> `POST /api/export/excel` for `Artisan Coffee Store`, `14,551` bytes): Verified active sheet `Client Clarifications`, `Protected: True`, `Gridlines: False`, `AutoFilter: A2:I10`, exact column widths/visibility, row 3 cell locks `[True, True, False, False, True]`, pale-yellow blank `C3`, and Data Validation dropdowns. Desktop Excel / LibreOffice GUI remains unavailable in this environment.

## Phase 5 Verification Log
- Static & Build Gates (post-final-edit): `npm run lint` PASS (0 errors, 0 warnings), `npm run typecheck` PASS (`tsc --noEmit`), `npm run build` PASS (20/20 routes).
- Vitest (`npm run test`): 8 test files, 56 tests passed (including 7 tests in `tests/unit/security-hardening.test.ts` covering encoded/script redirects, trusted origin preference, multi-instance shared rate-limit enforcement, window expiry, HMAC pseudonymous guest keys, Excel & global Gemini budget caps, concurrency slots, fail-closed `503` store errors, CSRF/Origin `403`, Content-Type `415`, streaming `413` limits, `.strict()` schemas, and invalid requirement-reference `400` rejections).
- Playwright E2E (`npm run test:e2e`): 9/9 passed (including 3 tests in `tests/e2e/phase5-security.spec.ts` verifying CSP/security/no-store headers, inert rendering of `<script>`/`onerror`/`javascript:` XSS payloads with zero CSP errors, and unauthenticated protection of `/dashboard`, `/settings`, `/workspace/[id]`).
- Live Production (`next start`) Verification:
  - Client JS bundle scan (`.next/static/`): 0 leaked keys (`GEMINI_API_KEY`, `SUPABASE_SECRET_KEY`, `RATE_LIMIT_PEPPER`, `AIzaSy`).
  - Headers & CSP verified on `http://localhost:3007`: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Cache-Control: private, no-store, no-cache, must-revalidate` on `/dashboard` & `/api/projects`, `Content-Security-Policy` active with 0 CSP/console errors across all public & authenticated routes.
  - Fail-closed production limiter verified: `POST /api/analyze` returned `503 RATE_LIMITER_UNAVAILABLE` without `SUPABASE_SECRET_KEY`.
  - With `REQWISE_ALLOW_LOCAL_RATE_LIMIT=1` on `http://localhost:3008`: `POST /api/export/excel` allowed 5 requests and blocked the 6th with `429 Retry-After: 60`; live Gemini prompt-injection + XSS request returned `200`, treated text safely, emitted prompt-injection warning, and leaked 0 secrets.
  - Two-account live Supabase RLS isolation re-verified (`reqwise.test.a` vs `reqwise.test.b` + anon): anon `projects` = 0 rows; Account B `SELECT`/`UPDATE`/`DELETE`/`requirements`/`save_project_analysis` RPC all denied; Account A `original_request` mutation rejected (`original_request is immutable after project creation`); synthetic test project deleted cleanly.
  - Pending manual verification after owner setup: live execution of `202612130001_rate_limits.sql` + `SUPABASE_SECRET_KEY` multi-instance rate-limit check, and live inbox email delivery for signup confirmation / password recovery.

## Phase 5 Final Verification Follow-Up (Quota Calibration & Live Verification)
- Static & Build Gates (post-final-edit): `npm run lint` PASS (0 errors, 0 warnings), `npm run typecheck` PASS (`tsc --noEmit`), `npm run build` PASS (`next build`, 20/20 routes).
- Vitest (`npm run test`): 8 test files, 56 tests passed (updated `tests/unit/security-hardening.test.ts` verifying `geminiGlobalRpm = 12`, `geminiGlobalRpd = 400`, `geminiGlobalTpm = 200_000`, `geminiMaxConcurrent = 4`, `estimateGeminiAttemptTokens` = `7,296` for 8k-char request, and 60s `consumeGeminiTokenBudget` blocking/reset).
- Playwright E2E (`npm run test:e2e`): 9/9 passed across Chromium.
- Production Dependency Audit (`npm audit --omit=dev`): 8 advisories (6 moderate, 2 high), all transitive under `exceljs` (`glob <=14.0.5`, `archiver-utils`/`archiver`/`zip-stream`/`rimraf`, `unzipper <=0.12.4`, `uuid <11.1.1`). Zero advisories in Next.js, React, Supabase, `@google/genai`, or Zod.
- Live Supabase & Dual-Instance Production Check (`next start` on ports `3011` and `3012`, `REQWISE_ALLOW_LOCAL_RATE_LIMIT` NOT present in `.env.local`):
  - Migration permission audit: `anon` and authenticated Account A both denied with PostgreSQL `42501 permission denied` on `api_rate_limits`, `consume_rate_limit`, and `cleanup_expired_rate_limits` (confirming `202612130001_rate_limits.sql` objects and `REVOKE ALL` are live in Supabase); `anon` RPC `save_project_analysis` also denied (`42501`).
  - Live `GEMINI_API_KEY` + `gemini-3.5-flash-lite` check: `generateContent` succeeded (`modelVersionReturned: gemini-3.5-flash-lite`, `textReceived: true`, `53` total tokens).
  - Unauthenticated private endpoints: `GET /api/projects` -> `401`, `GET /api/profile` -> `401` with `Cache-Control: private, no-store, no-cache, must-revalidate`.
  - Authenticated project persistence & RLS re-check: Account A `save_project_analysis` succeeded, Account A read own project, Account B cross-user `projects` SELECT / `requirements` SELECT / `UPDATE` / `DELETE` all returned `0` rows; Account A cleanup delete succeeded.
  - Security headers verified on live `:3011` & `:3012` responses (`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`).
  - Client bundle scan (`.next/static/`): `GEMINI_API_KEY` absent, `RATE_LIMIT_PEPPER` absent.
  - **Live Final Verification (2026-12-13 after valid `SUPABASE_SECRET_KEY` `sb_secret_*` provisioning):**
    - Env validation: `SUPABASE_SECRET_KEY` starts with `sb_secret_` and differs from `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_*`), `RATE_LIMIT_PEPPER` (64 chars) configured, `NEXT_PUBLIC_APP_URL=http://localhost:3000`, `REQWISE_ALLOW_LOCAL_RATE_LIMIT` absent.
    - DB connectivity & permissions: `service_role` read `api_rate_limits` and executed `consume_rate_limit` (`allowed: true -> true -> false (retry_after_seconds: 1)`) and `cleanup_expired_rate_limits` cleanly; `anon` & authenticated Account A denied (`42501`) on `api_rate_limits`, `consume_rate_limit`, and `cleanup_expired_rate_limits`.
    - Live dual-instance (`:3011` and `:3012`) distributed rate limiting:
      - `POST /api/analyze` across `:3011` -> `:3012` -> `:3011` -> `:3012`: `200`, `200`, `200`, `429 Retry-After: 48`; Supabase `gemini_global:rpm` incremented to `3` and `gemini_global:rpd` incremented to `3`.
      - `POST /api/export/excel` across `:3011` & `:3012`: 5 × `200` (14,459–14,460 byte valid 5-sheet protected OOXML `.xlsx`, active tab `Client Clarifications`) -> attempts 6 & 7 blocked across both instances (`429 RATE_LIMIT_EXCEEDED`, `Retry-After: 59`).
    - Authenticated save/reopen & RLS: `GET /api/projects` unauthenticated `401`; Account A `save_project_analysis` saved `14` requirements / `5` deliverables / `8` questions and reopened cleanly; Account B `SELECT`/`UPDATE`/`DELETE` across all tables returned `0` rows; Account A cleanup delete succeeded.
    - Fail-closed `:3013` check (`SUPABASE_SECRET_KEY=""`, `REQWISE_ALLOW_LOCAL_RATE_LIMIT` unset): `POST /api/analyze` returned `503 Retry-After: 30`.
    - Final post-verification gates: `npm run lint` PASS, `npm run typecheck` PASS, `npm run test` PASS (`8` files, `56` tests), `npm run build` PASS (`next build`, 20 routes), `npm run test:e2e` PASS (`9` Playwright tests), `npm audit --omit=dev` confirmed only the 8 `exceljs` transitive advisories, and `.next/static/` zero-secret bundle check passed.

## Phase 6 Quality Assurance & Accuracy Evaluation Log (2026-12-13)

### 1. Defect Register
| ID | Sev | Description | Root Cause | Fix & Regression Test | Status |
|----|-----|-------------|------------|------------------------|--------|
| P6-DEF-01 | P1 | Long `.xlsx` export success filename (`Downloaded Reqwise_...xlsx`) overflowed `375px` mobile container (`workspaceMobileOverflow: true`). | Missing `min-w-0` and `break-all` wrapping on status banner in `src/components/workspace/workspace-actions.tsx`. | Added `min-w-0` + `break-all`/`break-words`; verified `workspaceMobileOverflow: false` across `320px–1920px`. | Closed |
| P6-DEF-02 | P1 | Edits made to `Project Overview` field in `BriefEditor` were missing from Sheet 2 (`Project Overview`) in exported Excel workbooks. | `BRIEF_SECTIONS` in `src/lib/export/excel-workbook.ts` omitted `{ key: "projectOverview", label: "Project Overview" }`. | Added `projectOverview` to `BRIEF_SECTIONS`, verified via `excel-export.test.ts` + live browser download + `openpyxl`. | Closed |
| P6-DEF-03 | P1 | `"Delivery and hosting responsibilities"` (`missing-responsibilities`) was falsely suppressed whenever `"Content and Product Data Ownership"` existed; event `"Schedule agenda"` falsely suppressed `Exact delivery deadline`; `"size guide"` falsely suppressed `"Product variations"`; `"Storefront"` missed e-commerce shipping checks. | Overly broad regex tokens (`\bownership\b`, `\bschedule\b`, `\bsizes?\b`) and missing `storefront` in `src/lib/verification/missing-detector.ts`. | Scoped regexes cleanly + added `storefront`, `missing-booking-rules`, `missing-user-roles`, split `missing-tax-handling` / `missing-refund-policy`, and skipped non-software `"other"` missing rules; tested across 25 scenarios. | Closed |
| P6-DEF-04 | P1 | Compound clarification decisions (tax vs refund vs acceptance) collapsed into 1 question and secondary questions referencing the same `requirementId` were dropped. | 1-question-per-`requirementId` filter in `question-prioritizer.ts` & `consistency-reviewer.ts` + combined `missing-tax-refund-policies`. | Split tax/refund rules, implemented `expandCompoundQuestion()`, replaced ID lock with signature deduplication; regression tested in `verification-and-formatters.test.ts`. | Closed |
| P6-DEF-05 | P2 | Compound model feature groupings could bundle two independent capabilities or drop deliverables on `objective`/`scope`/`constraints`. | No deterministic splitter for safe compound clauses; `checklist-generator.ts` fallback skipped `scope`/`design`/`constraints`/`objective`. | Added `expandCompoundFeatureIfSafe()` in `requirement-validator.ts` + actionable deliverable coverage in `checklist-generator.ts`; regression tested. | Closed |
| P6-DEF-06 | P2 | Mobile booking prompt (`Case 12`) had `missing-mobile-notifications` suppressed by `missing-booking-rules`. | `"confirmation alerts"` text inside `missing-booking-rules` triggered `missing-mobile-notifications`'s `\balert\b` check. | Focused `missing-booking-rules` description strictly on hours, slots, and cancellation; verified `Case 12` pass. | Closed |

### 2. Evaluation & Final Gate Results
- **Deterministic Benchmark (`tests/unit/accuracy-evaluation.test.ts`, 25 scenarios):** `Precision >= 0.95`, `Recall >= 0.95`, `F1 >= 0.95`, `Evidence Match = 100%`, `Unsupported Confirmed = 0`, `Duplicates = 0`, `Deliverable Coverage >= 0.95`.
- **Live Gemini 3.5 Flash Lite Evaluation (`8` diverse scenarios + `3` total Coffee Store runs on `next start`):**
  - `confirmedPrecision: 1.000` (`25/25`), `confirmedRecall: 1.000` (`25/25`), `confirmedF1: 1.000`, `evidenceExactMatchRate: 1.000`, `unsupportedConfirmedCount: 0`, `exclusionsLeakedToDeliverables: 0`, `deliverableCoverageRate: 1.000`, strict keyword question check `0.696` (`16/23`), human-reviewed semantic clarification coverage **`23/23` (`100%`)**.
  - Coffee Roastery latency across 3 runs: `5,177ms`, `6,187ms`, `6,775ms`; all `3` runs produced `6` atomic deliverables, separated tax & refund questions, and surfaced `missing-responsibilities`.
- **Final Automated Gates (post-final-edit):** `npm run lint` PASS, `npm run typecheck` PASS, `npm run test` PASS (`9` files, `59` tests), `npm run build` PASS (`20` routes), `npm run test:e2e` PASS (`9/9` Chromium tests).
- **Production Browser QA (`next start -p 3011`):**
  - `0` console errors, `0` page errors, zero horizontal overflow across `320`, `375`, `390`, `768`, `1024`, `1440`, `1920` viewports on public routes, settings, and analyzed workspace (`375px`).
  - Performance (`/`): `TTFB 89ms`, `DCL 268ms`, `Load 268ms`, `284KB` JS transfer; `/how-to-use`: `TTFB 4ms`, `DCL 36ms`; `/workspace/new`: `TTFB 4ms`, `DCL 82ms`, `56KB` JS; Excel export `1,210ms`; saved reopen `2,041ms` (`0` `/api/analyze` calls).
  - Independent `openpyxl` readback confirmed 5 sheets, `Client Clarifications` active, protection `True`, gridlines `False`, AutoFilter `A2:I13`, blank editable yellow cells, `[Manual Task]`, and edited `Project Overview` text present.
  - Known remaining environment gaps: `firefox` and `webkit` Playwright binaries not installed (Chromium verified only), desktop Excel GUI / real SMTP inbox email checks remain manual owner verification items, and `npm audit --omit=dev` retains the 8 `exceljs` transitive advisories (write-only `writeBuffer()` path never calls `unzipper`).

## Phase 7 Post-Deployment Verification Log (`https://reqwise-analyser.vercel.app`, 2026-12-14)
- **Vercel Deployment & Git State:**
  - Production Deployment ID: `dpl_93qBWL4Pih2bxJ4eeYSDwYTSmERA` (`READY`, `target: "production"`, `regions: ["iad1"]`) serving Git branch `main` commit `b3ea7cece23b5c4f6be937045e1a6763dd743e0a`.
  - Latest `develop` Preview Deployment ID: `dpl_3VPbAAp5hHD1MvXCm6RrKvjfsEpB` (`1731881`). Note local working tree holds uncommitted reverts against `1731881` (`vercel.json` removal); untouched per Phase 7 freeze.
  - All 11 Vercel env keys present in `production` (`NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `SUPABASE_SECRET_KEY`, `RATE_LIMIT_PEPPER`, `REQWISE_GEMINI_GLOBAL_RPM`, `REQWISE_GEMINI_GLOBAL_RPD`, `REQWISE_GEMINI_GLOBAL_TPM`, `REQWISE_GEMINI_MAX_CONCURRENT`); `REQWISE_ALLOW_LOCAL_RATE_LIMIT` absent.
  - **Config Finding:** `NEXT_PUBLIC_APP_URL` in Vercel is set to `https://reqwise-ivory.vercel.app` instead of `https://reqwise-analyser.vercel.app`; probing `GET https://reqwise-analyser.vercel.app/auth/callback?code=invalid-probe` returned `307 Location: https://reqwise-ivory.vercel.app/login?error=auth_exchange_failed`.
- **Live Functional, Auth, Rate-Limit, Headers & Excel Verification (Clean Chromium Context):**
  - Security headers verified (`200` on `/`, `/how-to-use`, `/privacy`, `/workspace/new`, `/login`): `Strict-Transport-Security: max-age=31536000; includeSubDomains`, `Content-Security-Policy` with `upgrade-insecure-requests`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
  - Unauthenticated protection: `/dashboard` redirected to `/login`; `GET /api/projects` returned `401` with `Cache-Control: private, no-store`.
  - Live Guest Gemini Analysis (`Artisan Coffee Roastery`): HTTP `200` in `9,251ms`, `6` confirmed / `2` unclear / `9` missing (`17` total); clicking confirmed evidence quote highlighted `[data-selected="true"]` span in Original Client Request; brief edit + manual deliverable + `Export Excel` (`2,399ms`) verified by `ExcelJS` and `openpyxl` (5 sheets, `Client Clarifications` active, protected, `13` rows, edited `Project Overview` + `[Manual Task]` present).
  - Auth persistence & RLS: Account A logged in, saved `"Prod QA Saved Dental Site"`, captured dashboard screenshot, reopened `/workspace/[id]` in `4,036ms` with `0` `/api/analyze` calls, Account B Supabase REST `SELECT` returned `0` rows, Account A deleted synthetic project (`200`).
  - Live Production Distributed Rate Limiting (`POST /api/export/excel`): `4 × 200` followed by `429 Retry-After: 3` on attempts 5 and 6 (combined with earlier browser export = `5 × 200 -> 429`).
  - Performance (`1440×900`): `/` (`TTFB 43ms`, `DCL 968ms`, `Load 1,042ms`, `292KB` JS); `/how-to-use` (`TTFB 42ms`, `Load 391ms`); `/workspace/new` (`TTFB 35ms`, `Load 341ms`, `59KB` JS); `/login` (`TTFB 43ms`, `Load 174ms`).
  - Responsive (`375×812`): `0` horizontal overflow on `/`, `/how-to-use`, `/privacy`, `/workspace/new`, `/login`, and analyzed workspace.
  - Client JS bundle scan (`18` fetched `/_next/static/**/*.js` bundles): `0` literal secret keys or secret var names (`sb_secret_` matched only Supabase SDK's own `.startsWith("sb_secret_")` validator check).
  - Browser console/page errors: `0` console errors; `1` `React #418` hydration warning observed on `/dashboard` due to SSR UTC vs browser IST date formatting (`Updated Dec 14, 2026`). Public routes had `[]` page errors.
  - Captured 9 Round 2 submission screenshots (`pdf-*.png`) in artifact scratch directory (untracked from Git).
- **Phase 7 Final Authentication Fix & Local/Live Verification (2026-12-14):**
  - **Supabase Dashboard & Auth Logs (`dtbgdgsjlynuqvofelzv`, 24h window `2026-12-12T19:44Z–2026-12-13T19:44Z`):**
    - Confirmed `Site URL = https://reqwise-analyser.vercel.app`; added narrow `http://localhost:3000/auth/callback`, `http://localhost:3000/auth/confirm`, and `http://localhost:3000/reset-password` redirect URLs (6 total, zero wildcards).
    - Confirmed `Enable custom SMTP = OFF` (`noreply@mail.app.supabase.io`, `2 emails/h` limit), locking Confirm Sign Up & Reset Password templates to `{{ .ConfirmationURL }}` (`Source` tab and `Save changes` disabled). Backed up both default templates to untracked scratch JSON.
    - Auth Logs confirmed `2 × GET /verify -> 303` (`"403: Email link is invalid or has expired"`, `error: "One-time token not found"`) and `3 × POST /token` (`email_not_confirmed`), with `3` total users (`1` unverified user, `emailConfirmed: false`).
  - **Implemented Fixes (`develop`) & Local Quality Gates:**
    - `npm run lint`: PASS (0 errors).
    - `npm run typecheck`: PASS (0 errors).
    - `npm run test`: PASS (`9` files, `61` Vitest tests passed, including `+2` UTC hydration & auth error mapper regression tests).
    - `npm run build`: PASS (`next build`, Next.js `16.5.1` Turbopack, `20` routes).
    - `npm run test:e2e`: PASS (`9/9` Playwright Chromium tests).
    - `npm audit --omit=dev`: `8 vulnerabilities (6 moderate, 2 high)` — all transitive under `exceljs` (`glob`, `unzipper`, `uuid` via `archiver`).
    - Local `next start -p 3014`: `0` console errors, `0` page errors, `0` React `#418` hydration warnings across `/login`, `/dashboard`, and `/settings`; `hasResendInputOnError: true`; `settingsHasUtcDate: true`.
    - `.next/static` fresh bundle secret scan: `0` private secrets (`freshBuildStaticZeroSecrets: true`).
  - **Live Production Verification (`https://reqwise-analyser.vercel.app`, `dpl_DAXTSEfqeYNece6x3aP85XrqMTmd`, `main @ b3ea7ce`):**
    - Public & auth routes (`/`, `/how-to-use`, `/privacy`, `/workspace/new`, `/login`, `/signup`, `/forgot-password`): `200` + `strict-transport-security`.
    - `/auth/confirm?token_hash=invalid&type=email` -> `307 https://reqwise-analyser.vercel.app/login?error=verification_failed`.
    - `/auth/confirm?token_hash=invalid&type=recovery` -> `307 https://reqwise-analyser.vercel.app/login?error=verification_failed`.
    - `/auth/callback?code=invalid` -> `307 https://reqwise-analyser.vercel.app/login?error=auth_exchange_failed`.
    - `/api/projects` (unauthenticated) -> `401` (`Cache-Control: private, no-store`).
    - Live email inbox verification (signup confirmation, existing user resend, password recovery) remains **blocked/unverified** pending owner Custom SMTP + template update + deployment of `develop` fixes.
- **Phase 7 Final Closure Verification (2026-12-14):**
  - **Deployed Production (`https://reqwise-analyser.vercel.app`, `dpl_7XZRV78qtuExkug334k24C42xw1N`, `main` @ `abce971` — PR #7 merged `b43f68b`):**
    - Supabase Dashboard (`dtbgdgsjlynuqvofelzv`): Gmail Custom SMTP (`smtp.gmail.com:587`, sender `Reqwise`) **enabled**; Confirm Sign Up & Reset Password templates saved with `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=...`.
    - Supabase Auth Logs: Custom SMTP `POST /signup` & `POST /resend` (`200`), `POST /verify` (`200`, `20:47:48Z`, `user_signedup`), and password `POST /token` (`200`, `20:49:13Z`, `login`) verified end-to-end (`429 over_email_send_rate_limit` cooldown also active). `0` `5XX` errors; **`0` `/recover` events** (`recoverySent: false` across all 4 accounts -> real inbox password recovery remains unexecuted).
    - Live Production Automated Verification (`verify-prod-closure.mjs`):
      - Public & auth routes (`/`, `/how-to-use`, `/privacy`, `/workspace/new`, `/login`, `/signup`, `/forgot-password`, `/reset-password`): all HTTP `200`; HSTS, CSP, `nosniff`, `DENY`, `strict-origin-when-cross-origin` verified.
      - Live client bundle secret scan (`15` `/_next/static/**/*.js` bundles): `0` secret markers.
      - Live Guest Gemini Analysis: `200` (`9,023ms`, `6` confirmed / `2` unclear / `9` missing), `0` console/page errors.
      - Live Excel Export: `200` (`14,817` bytes, `PK` magic bytes; `openpyxl` verified 5 sheets, active `Client Clarifications`, `13` rows).
      - Authenticated flow (disposable QA accounts cleaned in `finally`): save (`201`), `/dashboard` project card + **`0` React `#418` / hydration errors**, reopen `/workspace/[id]` (`0` `/api/analyze` calls), rename (`200`), UI `Sign Out` -> post-logout `/dashboard` redirect to `/login` + `/api/projects` `401`.
      - Cross-user RLS isolation (QA User B): `0` rows on `SELECT`/`UPDATE`/`DELETE`; `/api/projects/[id]` -> `404`.
      - Live Distributed Rate Limit (`POST /api/export/excel`, `5 RPM`): `[200, 200, 200, 429, 429, 429]` with `Retry-After: 12`.
  - **Prefetcher-Resistant `/auth/confirm` Fix & Local Gates (`develop`):**
    - Replaced immediate `GET /auth/confirm` OTP consumption with `GET /auth/confirm` UI (`src/app/auth/confirm/page.tsx`) + explicit `POST /auth/confirm/verify` (`verifySameOriginRequest` + `303`), plus `no-store` header on `/auth/*` in `src/proxy.ts`.
    - `npm run lint`: PASS (`0` errors).
    - `npm run typecheck`: PASS (`0` errors).
    - `npm run test`: PASS (`9` files, `62/62` Vitest tests passed, incl. `parseConfirmLinkParams`).
    - `npm run build`: PASS (`21` routes built cleanly under Next.js 16.5.1 Turbopack `cacheComponents`).
    - `npm run test:e2e`: PASS (`10/10` Playwright Chromium tests passed, incl. `GET`/`HEAD` prefetcher non-consumption, `405` on `GET /auth/confirm/verify`, `403` cross-origin `POST`, `/auth/confirm?type=recovery` render, and `/reset-password` session guard).
    - `npm audit --omit=dev`: `8` transitive advisories under `exceljs` (`6` moderate, `2` high via `glob`, `unzipper`, `uuid`; unreached by write-only `writeBuffer()`).
- **Phase 7 Final Production Release Verification (2026-12-14):**
  - **Clean Release Worktree (`1136f89`, zero local unstaged modifications):** `npm ci` (`541` packages), `npx next typegen`, `npm run lint` (`0` errors), `npm run typecheck` (`0` errors), `npm run test` (`9` files, `63/63` Vitest passed), `npm run build` (`21` routes), `npm run test:e2e` (`10/10` Chromium passed with public Supabase placeholder config), `npm audit --omit=dev` (`8` transitive `exceljs` advisories).
  - **PR #8 Merged & Vercel Production Ready:** `develop` (`1136f89`) merged cleanly into `main` (`9d5451f00379da3f543968a2861434e7c0e11a2e`); Vercel deployment `dpl_HEYtiH29Bb6iTKF27GuRGDg79vKs` (`READY`, region `bom1`, alias `https://reqwise-analyser.vercel.app`).
  - **Live Production Regression on `9d5451f` (`verify-final-release.mjs`):**
    - Prefetch protection: `GET /auth/confirm?token_hash=...&type=email` (`200`, `no-store`, explicit POST form), `HEAD /auth/confirm?...` (`200`, `no-store`), `GET /auth/confirm?type=recovery` (`200`), `GET /auth/confirm/verify` (`405`), cross-origin `POST /auth/confirm/verify` (`403`), invalid email/recovery `POST` (`303 -> /login?error=verification_failed`, `no-store`), browser stays on `/auth/confirm` until explicit button click.
    - Routes & headers: `/`, `/how-to-use`, `/privacy`, `/workspace/new`, `/login`, `/signup`, `/forgot-password`, `/reset-password` all `200`; HSTS, CSP, `nosniff`, `DENY`, `strict-origin-when-cross-origin` verified.
    - Guest Gemini analysis (`8,386ms`, `6` confirmed / `2` unclear / `9` missing), Brief/Deliverables/Questions UI tabs, Excel export (`14,892` bytes, `PK` magic bytes, `openpyxl` verified 5 sheets with active `Client Clarifications`), `0` console/page errors.
    - Auth CRUD & hydration: save (`201`), dashboard card (`0` React `#418` / hydration errors), reopen (`0` `/api/analyze` calls), rename (`200`), delete (`200`, removed from dashboard), logout -> `/login` + `/api/projects` (`401`); cross-user RLS (`0` rows `SELECT`/`UPDATE`/`DELETE`, `/api/projects/[id]` `404`).
    - Distributed rate limit (`POST /api/export/excel`): `[200, 200, 200, 429, 429, 429]` with `Retry-After: 37`; mobile `375×812` `0` overflow across 5 key routes; `17` live JS chunks scanned with `0` leaked secrets.
    - Password recovery inbox round-trip (`12` steps) remains pending owner Gmail inbox execution.
