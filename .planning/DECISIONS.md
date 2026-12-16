# Architectural & Engineering Decisions

## Phase 0 — Project Initialization

| ID | Decision | Rationale | Status |
|----|----------|-----------|--------|
| DEC-001 | Initialize unified Next.js App Router (`src/` dir, TypeScript `strict: true`, Tailwind CSS v4, ESLint) | Keeps frontend and backend Route Handlers in one type-safe codebase deployable to Vercel. | Active |
| DEC-002 | Use npm (`package-lock.json`) as the single package manager | Node v26.2.0 and npm 11.13.0 are available natively in the environment. | Active |
| DEC-003 | Enforce strict secret and private document exclusions in `.gitignore` (`!.env.example`, private PDFs, test artifacts) | Prevents accidental publication of API keys, `.env.local`, or private submission PDFs to the public GitHub repository. | Active |
| DEC-004 | Reserve `main` for verified production code and `develop` for active development (after initial commit & approval) | Matches Section 5 branch strategy while keeping initial clean history on `main`. | Active |
| DEC-005 | Enforce Gravitas engineering discipline (`Inspect -> Plan -> Implement -> Test -> Verify`) and GSD `.planning/` tracking | Ensures verifiable, evidence-backed progress across all 10 phases. | Active |

## Phase 3 — Supabase, Authentication and Persistence

| ID | Decision | Rationale | Status |
|----|----------|-----------|--------|
| DEC-006 | Coordinate `CLIENT_ANALYSIS_TIMEOUT_MS` (75s) > `BACKEND_MAX_WAIT_MS` (70.6s) in `src/lib/ai/timeouts.ts` | Prevents the client from aborting legitimate Gemini requests during a backend retry. | Active |
| DEC-007 | Use Next.js 16 `src/proxy.ts` with `getClaims()` for session refresh and `getVerifiedServerUser()` (`connection()` + `getUser()`) for server authorization | Complies with Next.js 16 `cacheComponents` and Supabase SSR security guidance without trusting unverified session cookies. | Active |
| DEC-008 | Enforce cross-project reference integrity with composite FK `(requirement_id, project_id)` and atomic writes via `SECURITY INVOKER` `save_project_analysis` RPC | Guarantees database-level isolation, full transaction rollback, and strict RLS enforcement without service-role bypasses. | Active |
| DEC-009 | Sync `DashboardClient` via `/api/projects` effect + `revalidatePath` | Prevents stale empty/old project lists when navigating back via Next.js 16 `<Activity>` route preservation. | Active |

## Phase 4 — Premium UI/UX and How To Use

| ID | Decision | Rationale | Status |
|----|----------|-----------|--------|
| DEC-010 | Use React Bits `BlurText` and `SpotlightCard` + CSS `.reqwise-grid-bg` instead of WebGL2 `CursorGrid` | Delivers reference-matched grid/emerald-glow aesthetics and `prefers-reduced-motion` safety without heavy WebGL overhead on mobile or software renderers. | Active |
| DEC-011 | Use `window.location.assign(...)` on Supabase auth transitions (`login`, `signup`, `reset-password`, `logout`) | Eliminates a Next.js 16 `/dashboard?_rsc=...` 404 across `proxy.ts` and clears cached React `<Activity>` private DOM on sign-out. | Active |

## Phase 4.1 — Analysis Accuracy & Client Clarification Excel Export

| ID | Decision | Rationale | Status |
|----|----------|-----------|--------|
| DEC-012 | Generate OOXML `.xlsx` workbooks server-side (`POST /api/export/excel` via `exceljs@4.4.0` in-memory `writeBuffer()`) | Supports both guest and authenticated live edits without inflating the client bundle or invoking `exceljs`'s `unzipper` extraction path (`GHSA-2756-j7rr-9464`). | Active |
| DEC-013 | Replace deterministic post-check contradictions with `reviewAnalysisConsistency()` instead of an extra LLM pass | Avoids doubling latency and Gemini free-tier quota consumption while catching duplicate missing items, exclusion leaks, and invalid links. | Active |

## Phase 4.2 — Simple and Professional Excel Formatting

| ID | Decision | Rationale | Status |
|----|----------|-----------|--------|
| DEC-014 | Place stable IDs/evidence on locked hidden columns inside the AutoFilter range (`A2:I...`, `A2:E...`, `A2:F...`) | Keeps visible client/engineer tables clean (4/3/3 cols) while keeping hidden metadata aligned when filtering or sorting rows. | Active |
| DEC-015 | Enable OOXML worksheet protection (`selectLockedCells`, `selectUnlockedCells`, `autoFilter`, `sort`, `formatRows`) with unlocked yellow editable/dropdown cells | Prevents accidental edits to questions, evidence, and IDs while keeping client answers, dropdowns, copying, and filtering functional. | Active |

## Phase 5 — Security Hardening and Production Readiness

| ID | Decision | Rationale | Status |
|----|----------|-----------|--------|
| DEC-016 | Isolate privileged `SUPABASE_SECRET_KEY` strictly inside `src/lib/security/rate-limiter.ts` for `consume_rate_limit` RPC | Prevents external/anon clients from manipulating or resetting shared rate-limit buckets while keeping user project CRUD strictly under publishable-key RLS. | Active |
| DEC-017 | Fail closed (`503 RATE_LIMITER_UNAVAILABLE`) when `NODE_ENV=production` lacks a distributed store | Prevents unlimited AI/Excel abuse on misconfigured serverless deployments (`REQWISE_ALLOW_LOCAL_RATE_LIMIT=1` reserved strictly for local testing). | Active |
| DEC-018 | Enforce CSP without `'unsafe-eval'` in production via `next.config.ts` headers + conditional HSTS/upgrade-insecure-requests on `VERCEL=1` | Preserves Next.js 16 `cacheComponents`/`partialPrefetching` compatibility (since nonces disable PPR) while preventing script eval and keeping local HTTP QA functional. | Active |
| DEC-019 | Retain `exceljs@4.4.0` with write-only in-memory `writeBuffer()` mitigation instead of downgrading to `exceljs@1.7.0` or SheetJS CE | `unzipper <=0.12.4` Zip Slip extraction path is not invoked on write-only exports, whereas `exceljs@1.7.0` breaks workbook support and SheetJS CE has unresolved high prototype-pollution advisories. | Active |
| DEC-020 | Set Free-tier `gemini-3.5-flash-lite` app caps to `12 RPM / 400 RPD / 200,000 TPM / 4 concurrent` using Postgres attempt counts + per-instance TPM window | Keeps PostgreSQL `consume_rate_limit` schema compatible (`1` per attempt for RPM/RPD across instances), enforces per-instance TPM checks, and bounds global worst-case TPM mathematically below `90k` via `12 RPM`. | Active |

## Phase 6 — Quality Assurance, AI Accuracy & Feature Freeze

| ID | Decision | Rationale | Status |
|----|----------|-----------|--------|
| DEC-021 | Add deterministic conservative `expandCompoundFeatureIfSafe()` + `expandCompoundQuestion()` and allow multiple questions per `requirementId` | Guarantees atomic extraction on compound requests (e.g., `"register and reset their passwords"`) while keeping cohesive payments (`"Stripe with credit cards"`) intact and ensuring compound missing rules (tax vs refund vs acceptance) receive independent client questions without an extra LLM call. | Active |
| DEC-022 | Freeze Round 2 feature set, DB schema, 5-sheet Excel layout, and Phase 5 security controls after Phase 6 verification | Prevents scope creep ahead of Phase 7 Vercel deployment; Round 3 commitments remain strictly unimplemented. | Active |

## Phase 7 — Production Deployment & Authentication Verification

| ID | Decision | Rationale | Status |
|----|----------|-----------|--------|
| DEC-023 | Normalize server/client date formatting with `formatUtcDateLabel` (`timeZone: "UTC"`) and explicit `"en-US"` number formatting | Eliminates React `#418` hydration mismatches between UTC Vercel/Node SSR and non-UTC client browsers (e.g., IST) without suppressing hydration warnings. | Active |
| DEC-024 | Add anti-enumerating `auth-errors.ts` mappers + `supabase.auth.resend({ type: "signup" })` UX without bypassing email confirmation | Gives unverified users a recovery path once Custom SMTP + `{{ .TokenHash }}` templates are configured while preventing account-existence leaks (`email_not_confirmed`, rate limits). | Active |
| DEC-025 | Replace immediate `GET /auth/confirm` `verifyOtp()` with a two-step confirmation screen (`src/app/auth/confirm/page.tsx`) + explicit same-origin `POST /auth/confirm/verify` Route Handler | Prevents email security scanners and link prefetchers (`GET`/`HEAD`) from consuming single-use `token_hash` values before human click, preserves `no-store` caching via `src/proxy.ts`, and verifies origin/method (`403` cross-origin / `405` `GET`). | Active |

## Phase 10 — Round 3 Baseline Audit & Architecture Planning

| ID | Decision | Rationale | Status |
|----|----------|-----------|--------|
| DEC-026 | Anchor Round 3 scope strictly to Page 7 of submitted `reqwise-Round-2.pdf` (`R3-01` Clarification Engine, `R3-02` Multi-Message Contradiction Detection, `R3-03` Explainable Readiness + Markdown/PDF Client Export) | Ensures alignment with official Round 2 judge commitments while keeping non-committed `.xlsx` import and unrelated features out of scope. | Active |
| DEC-027 | Preserve immutable `projects.original_request` / `original_analysis` trigger (`protect_project_immutables`) and introduce additive `client_messages` + `requirement_evidence_refs` + `provenance_type` | Guarantees zero mutation of initial client text while cleanly supporting multi-message evidence offsets and clarification-answer requirement promotions without breaking Round 2 projects. | Active |
| DEC-028 | Snapshot question text & `stable_question_id` inside `clarification_session_questions` rather than relying solely on transient `clarification_questions.id` UUIDs | Current `save_project_analysis` deletes/re-inserts `clarification_questions` on update; snapshotting prevents brief/deliverable edits from invalidating active shareable client Q&A links. | Active |
| DEC-029 | Use SHA-256 hashed 256-bit share tokens + strict least-privilege server Route Handlers (via `SUPABASE_SECRET_KEY` scoped strictly to minimal Q&A projections) for anonymous client links | Avoids exposing full project workspaces, `original_analysis`, brief drafts, or owner identity to anonymous token holders, while enforcing expiry, revocation, and duplicate submission protection. | Active |

## Phase 11.1 — Clarification Engine Database Foundation

| ID | Decision | Rationale | Status |
|----|----------|-----------|--------|
| DEC-030 | Enforce `SELECT`-only owner RLS (zero direct `INSERT`/`UPDATE`/`DELETE` policies for `authenticated`, zero privileges for `anon`) on clarification tables + route mutations through `SECURITY DEFINER` RPCs (`auth.uid()` ownership checks, `submit_clarification_answers` restricted to `service_role` only) | Prevents authenticated project owners from bypassing token expiry/revocation, rewriting submitted answers, forging submissions, or auto-approving proposals via direct `/rest/v1/` writes while tolerating Postgres advisor lint `0029` intentionally with `SET search_path = public`. | Active |
| DEC-031 | Use `fk_requirements_source_answer_project` (`ON DELETE NO ACTION DEFERRABLE INITIALLY DEFERRED`) and nullable `ON DELETE SET NULL (source_question_id)` trigger-safe immutability | Allows `DELETE FROM projects` to cascade cleanly across answer-derived requirements and submitted answers without constraint deadlocks while still rejecting standalone answer deletion or snapshot tampering. | Active |

## Phase 11.2 — Secure Clarification Link Generation

| ID | Decision | Rationale | Status |
|----|----------|-----------|--------|
| DEC-032 | Guard `projects.scope_revision` and `requirements` provenance/`approved_at`/`status` via trigger check requiring `set_config('reqwise.trusted_mutation', '1', true)` inside transactional RPCs | Prevents authenticated owners from manipulating `scope_revision` or forging `clarification_answer` provenance via direct PostgREST REST writes while preserving `renameUserProject` (`UPDATE title`) and `SECURITY INVOKER` `save_project_analysis`. | Active |
| DEC-033 | Override `Referrer-Policy: no-referrer` + `Cache-Control: private, no-store` in `next.config.ts` for `/api/projects/:id/clarifications/*`, `/workspace/*`, and `/clarify/*` | Next.js `headers()` config overwrote per-route `Referrer-Policy` headers; route-scoped edge headers prevent token leakage via `Referer` while keeping `strict-origin-when-cross-origin` on marketing/public routes. | Active |

## Phase 11.3 — Public Client Clarification Q&A Portal

| ID | Decision | Rationale | Status |
|----|----------|-----------|--------|
| DEC-034 | Restrict `GET`/`HEAD /api/clarify/[token]` to a dedicated `service_role` lookup scoped exclusively by SHA-256 `token_hash` returning an allowlisted DTO (`projectTitle`, `clientLabel`, `expiresAt`, snapshotted `questions` on `active` only; `404 INVALID_CLARIFICATION_LINK` identically for malformed/unknown tokens) | Keeps `anon` completely blocked from direct DB access (`0` RLS policies), prevents token/status enumeration, hides private project internals/reasons/answers on error or non-active states, and leaves `GET`/`HEAD` strictly read-only against email/chat link scanners. | Active |
| DEC-035 | Enforce `2,000`-char client response bound and explicit `questionnaireReady` vs `submissionReady: false` boundary in Phase 11.3 | Prevents premature or fake answer persistence before Phase 11.4 `POST /api/clarify/[token]` submission RPC wiring, avoids `localStorage` leaks, and validates inputs verbatim without modifying client wording. | Superseded in 11.4 (`submissionReady: true`) |

## Phase 11.4–11.7 — Answer Submission, AI Reclassification, Batch Review & Major-Phase Verification

| ID | Decision | Rationale | Status |
|----|----------|-----------|--------|
| DEC-036 | Stage answer-derived changes strictly as `pending` rows via `create_requirement_change_proposals` (requiring exact `position(evidenceQuote in answer_text) > 0` + semantic check + `<UNTRUSTED_CLIENT_ANSWER>` prompt isolation) and apply approved batches via `review_requirement_change_proposals_batch` (`reqwise.allow_proposal_rebase` re-basing only non-conflicting sibling pending proposals on the same baseline revision) | Guarantees human-in-the-loop approval before scope mutation, keeps `Needs Discussion`/`Not Applicable` & exclusion conflicts conservative, avoids spurious invalidation of independent proposals in the same session, and blocks stale/conflicting concurrent writes (`409 STALE_PROPOSAL` / `CONFLICTING_PROPOSALS`). | Active |
| DEC-037 | Execute sub-phases continuously within each major Round 3 phase with lightweight `tsc`/`eslint` checks and run the full unit/E2E/live verification gate once at major-phase completion | Cuts repeated build/E2E overhead and preserves free-tier Gemini quota while enforcing full end-to-end verification before approving the next major phase. | Active |
