# Unified Codebase Integration, Migration & Single-Database Architecture

**Updated:** 2026-12-16 (`DEC-042`, superseding prior dual-port/separate-DB strategy)  
**Scope:** Single unified local Round 3 workspace (`D:\Reqwise-Round3` on `http://localhost:3000`) connected directly to permanent Supabase project `Reqwise` (`dtbgdgsjlynuqvofelzv`), retirement of temporary `fjafzenwowdlofkzqiiu`, safe DB testing policy, and future unified Vercel production release (`https://reqwise-analyser.vercel.app`).

---

## 1. Active Single-Application & Permanent Database Architecture

| Layer | Configuration | Status |
|---|---|---|
| **Active Local App** | `D:\Reqwise-Round3` (`round3-dev` @ `2035326` + Phase 12) on `http://localhost:3000` (`NEXT_PUBLIC_APP_URL=http://localhost:3000`) | Active single local app |
| **Permanent Database** | `Reqwise` (`dtbgdgsjlynuqvofelzv`, AWS `ap-south-1`, Free Tier) — contains Round 2 + Phase 11–12 schema (`202612160001`–`202612160005` applied) | Canonical shared DB |
| **Reference Workspace** | `D:\PuneEncoders` (`develop` @ `6c1cf48` + 11 preserved local edits) | Preserved offline reference (no dev server running) |
| **Retired Temporary DB** | `Reqwise-Round3-Dev` (`fjafzenwowdlofkzqiiu`, `0` users, `0` projects, zero code/env references) | Pending owner manual deletion in Supabase Dashboard |
| **Live / Future Production URL** | `https://reqwise-analyser.vercel.app` (Site URL, Gmail SMTP, email templates, and 6 redirect URLs untouched) | Compatible with upgraded `dtbgdgsjlynuqvofelzv` |

### Safe Permanent-Database Testing Policy
- **No Destructive Tests Against `dtbgdgsjlynuqvofelzv`:** Never run database resets, schema pushes, blanket `DELETE`/`TRUNCATE` cleanups, or test suites that mutate genuine user accounts/projects.
- Pre-migration offline logical backups (`D:\Reqwise-Backups\...`) + reverse rollback SQL must be verified before any future Phase 13–15 migration.
- Vitest uses mocked providers; Playwright destructive multi-user E2E specs (`phase11-clarification-links` auth test, `phase11-full-workflow`, `phase12-multi-message` auth test) auto-skip unless pointed at an isolated scratch project. Scoped live checks must target clearly labelled `[VERIFY-TEST]` rows and delete only those exact UUIDs.

---

## 2. Mandatory Final Production Architecture

- **Canonical Production Domain:** `https://reqwise-analyser.vercel.app`
- **Canonical Production Database:** `dtbgdgsjlynuqvofelzv`
- **Rule:** `Reqwise-Round3-Dev` (`fjafzenwowdlofkzqiiu`) is strictly temporary for local/dev Round 3 testing. It **never** replaces `dtbgdgsjlynuqvofelzv`.
- **Mandatory Preservation on `dtbgdgsjlynuqvofelzv`:**
  - All existing authentication accounts (`auth.users` IDs, emails, password hashes, confirmation timestamps).
  - All existing `profiles`, `projects`, `requirements`, `deliverables`, `clarification_questions`, and `api_rate_limits` rows.
  - Immutable `projects.original_request` and canonical `projects.original_analysis`.
  - Existing production Gmail Custom SMTP, prefetcher-resistant `/auth/confirm`, `/reset-password` recovery flow, Redirect URL allowlist (`https://reqwise-analyser.vercel.app/...`), and RLS policies.

---

## 3. Unified Codebase Integration Plan (Pre-Release Reference — Do Not Execute Early)

1. **Resolve Round 2's 6 Preserved Code Modifications + 5 Planning Modifications (`D:\PuneEncoders`):**
   - Preserve untouched during active Round 3 development:
     - `src/app/api/analyze/route.ts`
     - `src/app/api/export/excel/route.ts`
     - `src/lib/security/redirects.ts`
     - `src/lib/security/request-guards.ts`
     - `tests/unit/security-hardening.test.ts`
     - `vercel.json` (deletion of `vercel.json` in working tree)
     - `.planning/DECISIONS.md`, `REQUIREMENTS.md`, `ROADMAP.md`, `STATE.md`, `TESTING.md`
   - Current diff (`59 insertions, 91 deletions`) removes preview-origin logic from `redirects.ts` / `request-guards.ts` / `analyze` / `export/excel` / `security-hardening.test.ts` and deletes `vercel.json` relative to committed `6c1cf48` (which came from `1731881` and shipped cleanly at `9d5451f`).
   - Before merging `round3-dev` -> `develop` -> `main`, inspect each of those 6 code diffs explicitly with the owner (confirming whether Vercel preview origin support & `vercel.json` Mumbai region/Fluid Compute settings stay active for production) so no intentional security fix or deployment config is lost or overwritten silently.
2. **Branch & Merge Conflict Strategy:**
   - Anticipated merge-conflict files when integrating `round3-dev` into `develop`: `.planning/*.md`, `src/app/api/analyze/route.ts`, `src/app/api/export/excel/route.ts` (if touched), `src/lib/security/redirects.ts`, `src/lib/security/request-guards.ts`, and `src/lib/export/excel-workbook.ts`.
   - Use a clean dedicated integration branch or pull request after Phases 13–17 pass, never force-pushing or resetting preserved local changes without explicit owner review.
3. **Database Migration Ordering & Version Reconciliation (`dtbgdgsjlynuqvofelzv`):**
   - Production already has Round 2 migrations: `202612120001_initial_schema.sql` through `202612130001_rate_limits.sql`.
   - Dev `fjafzenwowdlofkzqiiu` stamped MCP timestamps (`20261215182149`..`20261216081800`) rather than file prefixes (`202612160001`..`202612160005`).
   - Round 3 Phase 11–12 migrations (`202612160001`–`202612160005`, recorded as `20261216102737`–`20261216102956`) are now applied on `dtbgdgsjlynuqvofelzv`. Future Phase 13–15 migrations must stay strictly additive (`IF NOT EXISTS`, default values, zero destructive drops) and always be preceded by an offline backup in `D:\Reqwise-Backups\`.
4. **Legacy Project & Existing User Compatibility:**
   - Lazy Message #1 fallback reads `projects.original_request` cleanly for existing Round 2 saved projects that predate `client_messages`.
   - `save_project_analysis(..., p_messages DEFAULT NULL)` remains backward compatible with callers passing 8 arguments.
   - `scope_revision` defaults to `1`, `provenance_type` defaults to `'original_request'`, and existing user IDs/passwords continue working without re-registration.
5. **Production Environment Verification:**
   - Verify Vercel production env vars (`NEXT_PUBLIC_APP_URL=https://reqwise-analyser.vercel.app`, `NEXT_PUBLIC_SUPABASE_URL` -> `dtbgdgsjlynuqvofelzv`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `RATE_LIMIT_PEPPER`) without altering Gmail SMTP or production user rows.
6. **Backup, Rollback & Forward-Fix Strategy:**
   - Take a verified Supabase backup / logical `pg_dump` snapshot of `dtbgdgsjlynuqvofelzv` before applying additive migrations.
   - Code rollback: revert Vercel deployment to previous production alias / `git revert` on `main`.
   - Schema safety: keep all Round 3 DB changes strictly additive (`ADD COLUMN ... DEFAULT ...`, new tables, nullable params) so code rollback never breaks queries; resolve schema bugs via targeted additive forward-fix migrations rather than destructive drops.

---

## 4. Mandatory Judge Demonstration Readiness Checklist

Every item below is a hard release gate for the final unified Round 3 release (`dtbgdgsjlynuqvofelzv` + `https://reqwise-analyser.vercel.app`):

- [ ] Judges can open `https://reqwise-analyser.vercel.app` cleanly with zero console errors.
- [ ] Guest analysis works without registration (`/workspace/new`).
- [ ] Multi-message client thread intake & per-message evidence analysis work end-to-end.
- [ ] New user registration and prefetcher-resistant email confirmation (`/auth/confirm`) work.
- [ ] Existing Round 2 accounts can sign in immediately with preserved projects and without re-registering.
- [ ] Password recovery (`/forgot-password` -> `/auth/confirm` -> `/reset-password`) works end-to-end.
- [ ] Projects can be saved, reopened, renamed, and deleted (`scope_revision` & RLS preserved).
- [ ] Shareable client clarification links work across separate devices and networks (`NEXT_PUBLIC_APP_URL` = production origin).
- [ ] Unauthenticated clients can open `/clarify/[token]` and submit answers without logging in.
- [ ] AI reclassification proposals and human-in-the-loop developer approval controls work end-to-end.
- [ ] Contradiction detection and conflict resolution work (Phase 13, once implemented).
- [ ] Explainable readiness scoring works dynamically (Phase 14, once implemented).
- [ ] Excel (`.xlsx`), Markdown, and client-ready PDF exports work (Phase 15, once implemented).
- [ ] Responsive mobile (`375px`) and desktop (`1440px`) layouts work cleanly with zero horizontal overflow.
- [ ] Dedicated non-privileged judge demonstration account prepared securely (zero admin/bypass privileges, synthetic demo projects only).
- [ ] Production asset & response scan confirms zero `localhost`, dev ref (`fjafzenwowdlofkzqiiu`), or server secret exposure.
- [ ] Zero critical browser console or hydration errors across key user routes.
- [ ] Distributed rate limits (`429` + `Retry-After`) and Gemini free-tier quotas (`15 RPM`, `500 RPD`, `250k TPM` / app budget `12 RPM`, `400 RPD`) sized safely for live judge evaluation.
