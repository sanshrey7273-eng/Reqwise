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
