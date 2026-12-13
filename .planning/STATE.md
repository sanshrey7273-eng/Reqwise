---
gsd_state_version: '1.0'
status: active
progress:
  total_phases: 10
  completed_phases: 6
  total_plans: 10
  completed_plans: 6
  percent: 65
---

# Project State

## Project Reference

See: `.planning/PROJECT.md` (updated 2026-12-12)

**Core value:** Separate explicitly Confirmed requirements from Unclear wording and Missing decisions with verified source evidence, never converting assumptions into facts.
**Current focus:** Phase 7 — Post-Deployment Verification (`https://reqwise-analyser.vercel.app` live functional/security/rate-limit/Excel QA passed; `NEXT_PUBLIC_APP_URL` env mismatch on Vercel `reqwise-ivory.vercel.app` vs `reqwise-analyser.vercel.app` flagged for owner update)

## Current Position

Phase: 7 of 9 (Post-Deployment Verification)
Status: Partially Complete — Live production deployment `dpl_93qBWL4Pih2bxJ4eeYSDwYTSmERA` (`main` @ `b3ea7cece23b5c4f6be937045e1a6763dd743e0a`) verified at `https://reqwise-analyser.vercel.app` for headers, guest Gemini analysis (`9,251ms`), Excel export (`2,399ms` + `openpyxl` readback), auth project persistence & RLS (`4,036ms` reopen, `0` `/api/analyze` calls), distributed rate limiting (`429 Retry-After: 3`), mobile responsiveness, and zero-secret client JS scan; **Action Required:** update Vercel `NEXT_PUBLIC_APP_URL` from `https://reqwise-ivory.vercel.app` to `https://reqwise-analyser.vercel.app` and align Supabase Site URL/Redirect URLs.
Last activity: 2026-12-14 — Ran Phase 7 post-deployment verification against `https://reqwise-analyser.vercel.app` and captured Round 2 PDF desktop/mobile screenshots.

## Accumulated Context

### Decisions
- Phase 0: Bootstrapped Next.js 16.5.1 App Router with TypeScript (`strict: true`), Tailwind CSS v4, and ESLint (`eslint-config-next`).
- Phase 0: Configured `origin` remote to `https://github.com/sanshrey7273-eng/Reqwise.git` without pushing before review.
- Phase 0: Both GSD (`~/.gemini/antigravity/gsd-core`) and Gravitas (`~/.gemini/config/plugins/gravitas-native`) are present and verified for workflow and quality discipline.
- Phase 1: Selected `gemini-3.5-flash` (configured via `GEMINI_MODEL`) after verifying `gemini-2.5-flash` returned 404 for this key and `gemini-3.5-flash` with `thinkingBudget: 0` returned structured JSON reliably (~3.9s–10s end-to-end).
- Phase 1: Split `GeminiWireSchema` (lightweight JSON schema for Gemini grammar) from `ModelAnalysisOutputSchema` (full strict Zod bounds enforced post-parse) and `AnalysisResultSchema` (backend invariant verification).
- Phase 3: Enabled RLS on all 5 tables (`profiles`, `projects`, `requirements`, `deliverables`, `clarification_questions`), added composite same-project FK constraints `(requirement_id, project_id)`, snapshot immutability trigger, and `SECURITY INVOKER` `save_project_analysis` RPC.
- Phase 3: Used Next.js 16 `src/proxy.ts` with `getClaims()` for session refresh/route protection, `await connection()` + `getUser()` in `getVerifiedServerUser()`, and `/api/projects` synchronization in `DashboardClient` for `<Activity>` cache consistency.
- Phase 3: Switched `.env.local` `GEMINI_MODEL` to `gemini-3.5-flash-lite` after `gemini-3.5-flash` exhausted its 20 RPD free-tier quota during repeated live QA runs.
- Phase 4: Adopted React Bits `BlurText` + `SpotlightCard` (`@react-bits` shadcn registry, MIT/Apache source components) plus `motion` (`<MotionConfig reducedMotion="user">`); removed WebGL2 `CursorGrid` in favour of lightweight CSS grid/glow backgrounds.
- Phase 4: Used `window.location.assign(...)` on Supabase Auth login/signup/reset/logout boundary transitions to prevent Next.js 16 `<Activity>` / `proxy.ts` RSC prefetch 404s and clear cached private trees on sign-out.
- Phase 4.1: Implemented server-side OOXML `.xlsx` generation (`POST /api/export/excel` using `exceljs@4.4.0` in-memory `writeBuffer()` with Zod validation, formula injection neutralization, and `Cache-Control: private, no-store`) to export live workspace edits for both guests and authenticated users without client bundle bloat or unzipper extraction paths.
- Phase 4.2: Simplified visible sheets (`Client Clarifications` 4-column active sheet, `Confirmed Requirements` 3 visible cols, `Deliverables Checklist` 3 visible cols), locked reference cells & hidden metadata via OOXML worksheet protection while leaving answer/status/notes cells unlocked with functional dropdowns and AutoFilter/sort support.
- Phase 5: Hardened APIs (`verifySameOriginRequest`, `verifyJsonContentType`, `readBoundedJsonBody`, `.strict()` schemas), isolated `SUPABASE_SECRET_KEY` strictly inside `src/lib/security/rate-limiter.ts` with HMAC-SHA256 pseudonymous guest keys, enforced fail-closed `503` when production rate-limit DB is unavailable, added CSP + production headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, conditional HSTS), and verified zero secrets in production client bundles.

### Pending Todos
- Owner: update `NEXT_PUBLIC_APP_URL` in Vercel Production env from `https://reqwise-ivory.vercel.app` to `https://reqwise-analyser.vercel.app` (and confirm Supabase Auth Site URL & Redirect URLs allow `https://reqwise-analyser.vercel.app/**`), then trigger a production redeploy when approved.
- Owner: manually verify live email inbox confirmation and password reset links once `NEXT_PUBLIC_APP_URL` matches `https://reqwise-analyser.vercel.app`.
- Clarify whether local uncommitted reverts against commit `1731881` (`vercel.json` deletion) should be discarded or kept before merging/redeploying.
- Proceed to Phase 8 (Final Documentation) only upon explicit approval.

### Blockers/Concerns
- **Auth Redirect Origin Mismatch:** Vercel env `NEXT_PUBLIC_APP_URL` currently equals `https://reqwise-ivory.vercel.app`, causing `GET https://reqwise-analyser.vercel.app/auth/callback` to redirect `307` to `https://reqwise-ivory.vercel.app/...`.
- **Minor Hydration Warning (`React #418`):** Authenticated `/dashboard` logged `React #418` text hydration mismatch when server UTC date differed from client IST local date (`Updated Dec 14, 2026`).
- **Residual Non-Blocking Items:** `exceljs` transitive npm advisories (8 total, write-only `writeBuffer()` path never calls `unzipper`), `develop` commit `1731881` (`bom1` region / `maxDuration`) is on Preview only (Production `main` runs `b3ea7ce` on `iad1`), and desktop Excel GUI check remains manual.

## Session Continuity

Last session: 2026-12-14
Stopped at: Phase 7 post-deployment verification complete on https://reqwise-analyser.vercel.app (awaiting owner fix for NEXT_PUBLIC_APP_URL + explicit approval before redeploy or Phase 8)
Resume file: None
