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
**Current focus:** Phase 7 — Final Authentication Fix & Production Verification (`NEXT_PUBLIC_APP_URL` & localhost Redirect URLs fixed; UTC hydration & Resend Confirmation UX verified on `develop`; blocked on Supabase Custom SMTP + email template updates & live inbox verification)

## Current Position

Phase: 7 of 9 (Post-Deployment & Authentication Verification)
Status: Partially Complete — Production origin `NEXT_PUBLIC_APP_URL=https://reqwise-analyser.vercel.app` and Supabase URL Configuration (`Site URL` + 3 production + 3 narrow localhost redirect URLs) verified; confirmed root cause of `"Waiting for verification"` (`Enable custom SMTP = OFF` locks Confirm Sign Up & Reset Password templates to `{{ .ConfirmationURL }}` / `2 emails/h` cap, yielding `403 One-time token not found` in Auth logs); implemented deterministic UTC date hydration fix (`formatUtcDateLabel`) and anti-enumerating confirmation resend UX (`auth-errors.ts`) on `develop` (`61/61` Vitest, `9/9` Playwright, `0` console/hydration errors); **Action Required:** owner configures Custom SMTP, updates Confirm Sign Up & Reset Password templates to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=...`, merges/deploys `develop`, and verifies live inbox signup & password recovery.
Last activity: 2026-12-14 — Diagnosed Supabase Auth logs/templates (`dtbgdgsjlynuqvofelzv`), fixed Supabase localhost redirect allowlist, implemented UTC hydration + resend confirmation UX on `develop`, and verified all quality gates.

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
- Owner: configure Custom SMTP (e.g., Resend or Brevo) on Supabase project `dtbgdgsjlynuqvofelzv` so email templates unlock and public users beyond the team / `2 emails/h` limit receive auth emails.
- Owner: replace Confirm Sign Up and Reset Password HTML templates with the `/auth/confirm?token_hash={{ .TokenHash }}&type=...` SSR templates (backups saved in artifact scratch JSON).
- Owner: approve merging `develop` -> `main` (and redeploying Vercel) so the Resend Confirmation UX and UTC hydration fix go live on `https://reqwise-analyser.vercel.app`.
- Owner: verify real inbox signup confirmation, existing unverified account resend/sign-in, and password recovery end-to-end on production.
- Clarify whether local uncommitted reverts against commit `1731881` (6 files including `vercel.json` deletion) should be discarded or kept before merging/redeploying.
- Proceed to Phase 8 (Final Documentation) only upon explicit approval.

### Blockers/Concerns
- **Supabase Custom SMTP Disabled (`Enable custom SMTP = OFF`):** Locks Confirm Sign Up and Reset Password templates in Dashboard (`Source` & `Save changes` disabled) to `{{ .ConfirmationURL }}` (`noreply@mail.app.supabase.io`, `2 emails/h`), causing `403 One-time token not found` on email links (`2 × GET /verify -> 303` observed in Auth logs).
- **Hydration Warning Fixed Locally (`develop`):** Added `formatUtcDateLabel` (`timeZone: "UTC"`) across dashboard/settings/workspace; needs deploy from `develop` -> `main` for production `/dashboard` to clear `React #418`.
- **Residual Non-Blocking Items:** `exceljs` transitive npm advisories (8 total: 6 moderate, 2 high; write-only `writeBuffer()` path never calls `unzipper`), `develop` updates await owner-approved deploy to `main`, and desktop Excel GUI check remains manual.

## Session Continuity

Last session: 2026-12-14
Stopped at: Phase 7 authentication diagnosis, localhost URL allowlist update, resend confirmation UX, and UTC hydration fix verified on develop (awaiting owner Custom SMTP + template update, deploy approval, and live inbox verification before Phase 8)
Resume file: None
