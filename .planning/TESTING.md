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
