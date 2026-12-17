---
gsd_state_version: '1.0'
status: active
progress:
  total_phases: 17
  completed_phases: 15
  total_plans: 20
  completed_plans: 17
  percent: 88
---

# Project State

## Project Reference

See: `.planning/PROJECT.md` (updated 2026-12-12)

**Core value:** Separate explicitly Confirmed requirements from Unclear wording and Missing decisions with verified source evidence, never converting assumptions into facts.
**Current focus:** **Phase 15.1 Closed** locally on `round3-dev` (`dtbgdgsjlynuqvofelzv`), pending owner authorization for commits/pushes or `Phase 16+`.

## Current Position

Phase: 15.1 of 17 Closed (Phases 0–7, 10–15.1 Complete)
Status: Closed Phase 15.1 after targeted fixes for Copy All reconciled functional requirements, zero false manual-edit attribution on empty/placeholder array sections, and inclusive `"within N"` performance boundary preservation (`"within 3 seconds"` never rewritten to `"under 3 seconds"`).
Last activity: 2026-12-18 — Closed Phase 15.1 (`eslint` pass, `typecheck` pass, 8/8 affected Vitest files / 72/72 tests pass after final edit; full 30/30 Vitest & 25/25 Playwright build run completed prior to the 3 targeted closure fixes).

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
- Phase 11.1: Enforced `SELECT`-only owner RLS on clarification tables (`clarification_sessions`, `clarification_session_questions`, `clarification_answers`, `requirement_change_proposals`), routed mutations through `auth.uid()`/`service_role` RPCs, preserved stable question IDs via `stable_question_id`, added `scope_revision` stale detection, and validated exact quote provenance on answer-derived requirements.

- Phase 11.2: Implemented server-only `crypto.randomBytes(32)` `base64url` token generation + SHA-256 hashing (`src/lib/security/clarification-tokens.ts`), `NEXT_PUBLIC_APP_URL`-only share URL construction (`localhost` warning flag), `no-referrer` + `private, no-store` edge overrides in `next.config.ts`, owner-scoped session APIs (`GET`/`POST`/`PATCH`), and trigger-based `reqwise.trusted_mutation` protection on `projects.scope_revision` & `requirements` provenance (`202612160003`).

- Phase 11.3: Implemented unauthenticated `GET`/`HEAD /api/clarify/[token]` with isolated `SUPABASE_SECRET_KEY` `token_hash` lookup, strict DTO field allowlisting, consistent generic `404` on malformed/unknown tokens, non-leaking `410`/`409` status states, `30 RPM / 120 RPH` rate limiting, `X-Robots-Tag: noindex, nofollow, noarchive` + `Referrer-Policy: no-referrer` + `private, no-store` headers, and `/clarify/[token]` client Q&A portal (`Answered` / `Needs Discussion` / `Not Applicable`, `2,000`-char limit, submission disabled pending Phase 11.4).
- Phase 11.4–11.7: Implemented continuous major-phase delivery (compile-checked during build, one comprehensive testing gate at phase end) for `POST /api/clarify/[token]/submit`, `GET .../sessions/[sessionId]`, `POST .../proposals`, `POST .../proposals/review`, `202612160004_phase11_batch_review_and_proposal_guards.sql` (`create_requirement_change_proposals` + `review_requirement_change_proposals_batch` with `reqwise.allow_proposal_rebase` non-conflicting sibling rebase), `ClarificationSessionInbox`, and workspace provenance/brief/deliverables sync without mutating `original_request` or `original_analysis`.
- Phase 12 (12.1–12.7): Implemented `202612160005_phase12_client_messages_and_evidence.sql`, `client_messages` + `requirement_evidence` multi-source schema, `POST /api/projects/[id]/messages` & `POST /api/projects/[id]/messages/analyze`, `<<<REQWISE_MSG ...>>>` untrusted prompt fencing + per-message UTF-16 quote verification, `RequestInput` multi-message composer, expandable `OriginalRequestViewer` thread viewer with scroll-to-highlight, saved-project follow-up append + `pending_analysis` retry UI, `"From Follow-Up"` provenance badge, and Excel thread evidence attribution.
- Post-Phase 12 Unified Architecture Migration:
  - Discontinued temporary `fjafzenwowdlofkzqiiu` and dual-port local servers (`DEC-042`, superseding `DEC-041`).
  - Established offline pre-migration backup (`D:\Reqwise-Backups\dtbgdgsjlynuqvofelzv-pre-round3-20261216\`) and applied `202612160001`–`202612160005` additively to permanent `dtbgdgsjlynuqvofelzv` (`auth.users=4`, `profiles=4`, `projects=3`, `client_messages=3`, `requirement_evidence=18` preserved).
  - Configured `D:\Reqwise-Round3` as single local app on `http://localhost:3000` (`dtbgdgsjlynuqvofelzv`, `NEXT_PUBLIC_APP_URL=http://localhost:3000`), preserving `D:\PuneEncoders` untouched as local reference and leaving production `https://reqwise-analyser.vercel.app` Site URL, Gmail SMTP, and templates intact.

### Phase 13.1 Update (2026-12-16)
- Created offline logical backup (`D:\Reqwise-Backups\dtbgdgsjlynuqvofelzv-pre-phase13-1-20261216\`), rehearsed rollback + `202612160006` + 13-point DB security/integrity test on isolated `fjafzenwowdlofkzqiiu`, and applied `202612160006_phase13_contradiction_foundation` (`20261216113351`) additively to `dtbgdgsjlynuqvofelzv` (`DEC-043`).
- Fixed saved-project `projectSummary` staleness in `src/lib/supabase/projects.ts` (`getSavedProjectById` recomputes `projectSummary` via `buildVerifiedProjectSummary` without touching `projects.original_analysis`).
- Deferred team member's GitHub UI/UX improvements until the dedicated post-functional UI/UX integration phase (`DEC-044`).

### Phase 13 Complete & Accuracy-Reviewed (13.1–13.6, 2026-12-16)
- Implemented full Phase 13.1–13.6 pipeline plus Final Accuracy & Quality Review fixes: cross-category semantic deduplication + punctuation/word-digit normalization + supporting span preservation, sequential multi-message chaining + repeated-statement suppression + rejected-span / settled-history guards on re-analysis, compatible numeric-range/budget/milestone AI false-positive filtering, unique question/deliverable ID allocation, direct `Use Approved Client Answer` (`accept_revised`) resolution without manual retyping + contradictory decision warnings (`ConflictResolutionDialog`), and live 30/30 Gemini benchmark verification (`DEC-045`, `DEC-046`).

### Phase 14 Complete (14.1–14.7 — Explainable Project Readiness Score, 2026-12-16)
- Implemented `src/types/readiness.ts`, `src/lib/validation/readiness-schema.ts`, and pure deterministic `src/lib/readiness/` modules (`readiness-rules.ts`, `blocker-detector.ts`, `category-breakdown.ts`, `recommendations.ts`, `readiness-explanation.ts`, `readiness-calculator.ts`) with `READINESS_RULES_VERSION = "1.0"`, zero LLM calls, and zero DB schema migrations (`DEC-047`, `DEC-048`).
- Mounted compact readiness card (`RequirementSummary`), full `ReadinessPanel` tab (`Readiness (score%)`) with `"Why This Score"`, action links (`View Requirement`, `Review Conflict`, `View Evidence`, `View Related Question`, `Ask Client`, `Open Brief`, `Review Client Response`, `Re-analyze Thread`), dashboard badges (`DashboardClient` + single-batch `listUserProjects` / `getSavedProjectById`), Copy All Output text, and server-recomputed Sheet 2 `.xlsx` export (`isThreadStale` parity included).

### Phase 15 Complete (15.1–15.14 — Client-Ready PDF & Markdown Export, 2026-12-17)
- Implemented unified canonical export normalization (`src/types/export-document.ts`, `src/lib/export/export-document-schema.ts`, `src/lib/export/export-file-name.ts`, `src/lib/export/export-privacy.ts`, `src/lib/export/build-export-document.ts`), UTF-8 GFM Markdown exporter (`src/lib/export/markdown-exporter.ts`), and server-only A4 light-theme `pdfkit` engine (`src/lib/export/pdf-theme.ts`, `pdf-fonts.ts`, `pdf-layout.ts`, `pdf-exporter.ts`) with Noto Sans + Noto Sans Devanagari (`DEC-050`, `DEC-051`).
- Implemented server-authoritative `POST /api/export/pdf` and `POST /api/export/markdown` (`src/lib/export/resolve-export-payload.ts`), shared `ExportMenu` portal (`z-[70]`), CSP-safe `ExportPreviewModal` (`DEC-052`), and updated `/how-to-use` guide (`0` stale disabled notices).
- Generated all 7 `.pdf` & `.md` samples in `D:\Reqwise-Exports\Phase15-Samples`, visually inspected Playwright+`pdfjs-dist` PNG page renders and UI screenshots across viewports (`375px`..`1440px`), and closed all defects (`spaceWidth` trim bug, `ExportMenu` stacking context, `Dialog` mobile `[overflow-wrap:anywhere]`, static font paths removing Turbopack whole-project NFT tracing warning).

### Phase 15.1 Complete (Comprehensive Accuracy, Consistency & Functional Correction, 2026-12-17)
- Implemented canonical `reconcileProjectState` (`src/lib/workspace/project-state-reconciler.ts`) and `computeEvidenceCoverage` (`src/lib/workspace/evidence-coverage.ts`) across AI analysis (`analyze.ts`), clarification sync (`clarification-sync.ts`), conflict resolution (`conflict-resolution.ts`), readiness, Copy All Output (`export-text.ts`), saved-project hydration (`projects.ts`), and PDF/Markdown/Excel exports (`build-export-document.ts`, `excel-workbook.ts`).
- Fixed requirement extraction/prompts (visual styling vs `"user-friendly"` usability split, tautological objective prevention, removal of `(separated into an atomic requirement from "...")` artifacts, domain-appropriate consulting questions), `clarify-reclassify.ts` `acceptanceCriteria` keyword/target alignment, contradiction engine milestone taxonomy (`content_delivery` / `design_draft` / `testing_uat` / `launch` / `support_maintenance`), coordinated negation (`"No login or online payment..."`) splitting into independent `accounts` + `payments` findings, multi-topic `computeSemanticSubjectSignature` disambiguation, `"Android-only"` & `"Never use WordPress"` normalizers, untruncated `1000`-char conflict resolution with targeted scope updates + `acceptanceCriteria` reconciliation, Excel `activeTab` switching (`3 -> 1`), conditional authenticated privacy notice in `RequestInput`, Approved Clarification Evidence card in `OriginalRequestViewer`, and dialog focus in `ConflictResolutionDialog`.
- Verified final Phase 15.1 polish with `30` cross-domain benchmark cases (per-scenario `TP=9, TN=21, FP=0, FN=0, total=30`; per-conflict `TP=12, FP=0, FN=0`), `30/30` existing contradiction benchmark cases, `30/30` Vitest files (`205/205` tests), `npm run build` (`33` routes), full production-build Playwright (`npm run start -- --port 3000`: `25 passed, 3 env-gated skips in 57.8s`), exact 6-answer + follow-up 5-stage `.pdf`/`.md`/`.xlsx` exports (`D:\Reqwise-Exports\Phase15.1-Consulting-Samples`, zero duplicate requirement sentences or Design Preferences, non-truncated source labels, partial page-count acceptance criteria pending wording, full years `2026`/`2027` preserved), and live `dtbgdgsjlynuqvofelzv` Postgres + HTTP export round-trip with `PRE_COUNTS === POST_COUNTS`.

### Pending Todos
- Owner review of uncommitted Phase 15.1 fixes before Git commit, push, or `Phase 16` authorization.

### Blockers/Concerns
- **Permanent Unified DB (`dtbgdgsjlynuqvofelzv`, AWS `ap-south-1`, Free Tier):** Contains all Round 2 (`202612120001`..`202612120003` + `api_rate_limits`) + Round 3 (`202612160001`..`202612160007`) schema. Zero Phase 15 DB schema migrations required.
- **Safe DB Testing Policy:** E2E suites requiring destructive `createUser`/`deleteUser` (`phase11-clarification-links` auth test, `phase11-full-workflow`, `phase12-multi-message` auth test) auto-skip (`3 skipped`) against `dtbgdgsjlynuqvofelzv`.
- **Pre-Existing Dependency Advisories:** `npm audit --omit=dev` retains only the `8` pre-existing transitive `exceljs@4.4.0` advisories (`DEC-019`); new `pdfkit@^0.21.0` and `@expo-google-fonts/*` dependencies added `0` advisories.

## Session Continuity

Last session: 2026-12-17
Stopped at: Phase 15.1 completed and verified locally (`round3-dev`, `http://localhost:3000` active; zero commits/pushes/deploys performed; `Phase 16+` not started).
Resume file: None
