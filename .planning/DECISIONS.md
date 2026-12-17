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

## Milestone 2 — Reqwise Complete UI Redesign (`design.zip`)

| ID | Decision | Rationale | Status |
|----|----------|-----------|--------|
| DEC-023 | Adopt `design.zip` (`reqwise_design_system.md`) as the visual source of truth (`Manrope` display, `Inter` UI, `JetBrains Mono` IDs/offsets; light-hero-to-dark landing + consistent dark authenticated surfaces) | Establishes cohesive editorial minimalism and strict evidence-grounding hierarchy across all routes without altering backend architecture. | Active |
| DEC-024 | Self-host `Manrope`, `Inter`, and `JetBrains Mono` via `next/font/google` and map Stitch icons to `lucide-react` + local SVG/CSS architectural graphics | Complies with `next.config.ts` strict CSP (`font-src 'self' data:`, `img-src 'self' blob: data:`) without adding dependencies or relaxing CSP. | Active |
| DEC-025 | Enforce protected backend & security boundary during Phases R1–R7 (`src/lib/{ai,verification,security,validation,supabase,export}/**`, `src/app/{api,auth}/**`, `src/proxy.ts`, `next.config.ts`, `supabase/migrations/**`, `package.json`) | Guarantees zero regressions to Gemini extraction, offset verification, RLS, rate limiting, and Excel exports while redesigning presentation layers. | Active |
| DEC-026 | Omit Stitch prototype placeholders lacking backend persistence (`PRO` plan badges, fake org/role fields, fake settings toggles, fake account-deletion/session-revoke buttons, hardcoded `"Elena Rostova"` / `"Northstar Digital"`) | Preserves product honesty and avoids non-functional UI controls while keeping real Supabase profile, password, project, and logout flows. | Active |
| DEC-027 | Enforce consistent dark obsidian & emerald theme (`#080909` / `#0E1010` / `#141616` / `#1B1E1C` + `#16D364`) across the entire Landing Page including navbar and hero, superseding the light-hero surface transition in DEC-023 | Eliminates abrupt light-to-dark theme discontinuity and aligns `/` visually with `/how-to-use`, `/privacy`, `/login`, `/dashboard`, `/settings`, and `/workspace/*`. | Active |
| DEC-028 | Integrate `public/images/reqwise-background.jpg` once in `RootLayout` via `GlobalBackground` with a dark emerald-tinted atmospheric overlay and synchronized translucent dark surfaces (`rgba(8,9,9,0.88)`, `rgba(14,16,16,0.84)`, `rgba(20,22,22,0.90)`, `rgba(255,255,255,0.08)` borders) | Establishes one cohesive visual atmosphere across all 11 routes under strict CSP without hurting workspace readability or modifying backend/auth logic. | Active |

## Milestone 3 — Premium SaaS Transformation & UI Elevation (Teammate `main` Branch)

| ID | Decision | Rationale | Status |
|----|----------|-----------|--------|
| DEC-UI-01 | Refine Reqwise palette to Midnight Obsidian (`#090B0A`), Deep Forest (`#10221A`), Electric Jade (`#36E6A0`), Graphite (`#202622`), Muted Champagne (`#D5C6A1`), Soft White (`#F1F5F2`), and Secondary Grey (`#9AA69F`) | Adds restrained luxury contrast and visual sophistication while keeping `#36E6A0` (Confirmed), `#F5B942` (Unclear), and `#EF6464` (Missing) clear and accessible instead of saturating every element in green. | Active |
| DEC-UI-02 | Pair `Changa One` display headings with `Libre Baskerville` editorial titles, `Inter` body text, and `JetBrains Mono` IDs/offsets (`next/font/google` self-hosted) | Establishes distinctive editorial display authority alongside high-density workspace readability with zero external font CDNs under CSP. | Active |
| DEC-UI-03 | Expand public and authenticated routes with shared `AppShell`, `GlobalBackground`, `CustomDropdown`, `SourceSidebarInsights`, `/hackathon`, and unified `Button`/`motion-primitives.tsx`/`gsap` interactions | Eliminates sparse empty sections across `/`, `/dashboard`, and `/settings`, enforces unified UI primitives across all routes, and keeps interactive features grounded in real backend data. | Active |

## Round 3 Architecture & Phases 10–14 (`round3-dev` + Integration)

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
| DEC-037 | Execute sub-phases continuously within each major Round 3 phase with lightweight `tsc`/`eslint` checks and run the full unit/E2E/live verification gate once at major-phase completion | Cuts repeated build/E2E overhead and preserves free-tier Gemini quota while enforcing full end-to-end verification before approving the next major phase. | Revoked Post-Phase 12 (See DEC-040) |
| DEC-038 | Model multi-message client threads with dedicated `client_messages` + `requirement_evidence` tables, treating `projects.original_request` as canonical Message #1 (lazy fallback for legacy rows) and storing exact per-message relative UTF-16 offsets | Avoids duplicating `original_request`, preserves Round 2 immutability triggers (`protect_project_immutables`), supports multi-phrase cross-message highlights without offset drift, and leaves clean join keys for Phase 13 contradiction detection. | Active |
| DEC-039 | Separate immutable message intake (`POST /api/projects/[id]/messages`) from thread re-analysis (`POST /api/projects/[id]/messages/analyze`), using `append_project_client_message` (`FOR UPDATE` row lock) and `apply_thread_reanalysis` (`reqwise.trusted_mutation`, preserving `clarification_answer` and `human_edit` requirements plus manual Brief/Deliverables/Questions edits) | Guarantees persisted follow-up messages survive transient Gemini `429`/`503` outages with a `pending_analysis` retry state, prevents concurrent sequence collisions, and prevents losing prior human edits or clarification approvals. | Active |
| DEC-040 | Restore strict **one sub-phase at a time** execution & full verification gates (`unit`, `integration`, `DB`, `security`, `E2E`, `lint`, `typecheck`, `build`, GSD updates, completion report, explicit owner approval STOP) starting with Phase 13 | Revokes `DEC-037` major-phase-end-only testing per owner instruction so every Phase 13+ sub-phase is independently verified, defect-free, and explicitly approved before moving forward. | Active |
| DEC-041 | Run Round 2 (`D:\PuneEncoders`, `develop`, `http://localhost:3000`, `dtbgdgsjlynuqvofelzv`) and Round 3 (`D:\Reqwise-Round3`, `round3-dev`, `http://localhost:3001`, `NEXT_PUBLIC_APP_URL=http://localhost:3001`, `fjafzenwowdlofkzqiiu`) simultaneously with strict DB isolation and `UNIFIED-PRODUCTION-RELEASE-PLAN.md` governing final release into canonical production `dtbgdgsjlynuqvofelzv` (`https://reqwise-analyser.vercel.app`) | Allows live side-by-side Round 2 vs Round 3 development without cross-origin or session interference, preserves all Round 2 user accounts/hashes/projects/SMTP on `dtbgdgsjlynuqvofelzv`, and enforces additive backward-compatible migrations & judge readiness gates for final release. | Superseded (See DEC-042) |
| DEC-042 | Discontinue `fjafzenwowdlofkzqiiu` and dual-port local setup; run a single unified local application from `D:\Reqwise-Round3` (`round3-dev`) on `http://localhost:3000` (`NEXT_PUBLIC_APP_URL=http://localhost:3000`) connected directly to permanent `dtbgdgsjlynuqvofelzv` after backing up pre-Round-3 state offline and applying additive backward-compatible Round 3 migrations (`202612160001`–`202612160005`), while preserving `D:\PuneEncoders` untouched as reference | Eliminates account fragmentation and re-signup friction for owner & judges, preserves all existing accounts/projects/SMTP/Vercel production compatibility on `dtbgdgsjlynuqvofelzv`, and pairs safe single-DB development with mocked/isolated E2E fixtures, pre-migration logical backups, and `DEC-040` per-subphase verification. | Active |
| DEC-043 | Implement Phase 13.1 contradiction storage additively (`requirement_contradictions`, `contradiction_evidence`, `SELECT`-only owner RLS, `stage_requirement_contradictions` & `resolve_requirement_contradiction` RPCs, UTF-16 quote matching via `position()`, `ON DELETE CASCADE` on message/answer composite FKs, and `ON DELETE SET NULL` requirement preservation trigger) without mutating `requirements` or `original_analysis`, and keep `fjafzenwowdlofkzqiiu` isolated strictly for pre-migration rehearsal until clean decommission | Ensures contradictions are persisted with verbatim multi-source evidence and terminal lifecycle guarantees (`open` -> `resolved`/`dismissed`/`superseded`), eliminates `NO ACTION` FK cascade bugs on project deletion and UTF-16 emoji offset bugs, allows zero-risk migration/rollback rehearsal before touching `dtbgdgsjlynuqvofelzv`, and strictly enforces human approval in later sub-phases. | Active |
| DEC-044 | Defer integrating team member's GitHub-pushed UI/UX improvements until the dedicated post-functional UI/UX integration phase (with zero `git pull`, merge, or UI redesign during Phase 13+) | Prevents merge conflicts, layout churn, and regressions while completing functional Round 3 sub-phases (`13`–`15`) under strict Git freeze (`round3-dev`), ensuring functional correctness and test stability before unifying visual refinements. | Completed (`origin/main` merged via `integration/round3-ui-functionality`) |
| DEC-045 | Detect contradictions with a hybrid deterministic + verified-Gemini pipeline (`contradiction-normalizers.ts` + `contradiction-detector.ts`), bind every conflict resolution to human Before/After diff confirmation + transactional `resolve_project_contradiction_atomic` / `link_contradiction_clarification_question` RPCs (`202612160007`), and preserve resolved/dismissed conflict history immutably across `sync_project_contradictions_after_reanalysis` | Guarantees non-hallucinated UTF-16 source spans on both conflicting statements, prevents false positives across user roles/stages/conditionals/additives/ranges/currencies, avoids automatic scope mutation via Ask Client or AI proposals, eliminates split-brain workspace vs contradiction state on reload, and preserves full audit history when follow-up messages trigger re-analysis. | Active |
| DEC-046 | Apply cross-category semantic deduplication + punctuation/word-digit normalization with `"supporting"` span merging, sequential multi-message chaining excluding human-rejected spans, compatible numeric/budget/milestone AI candidate filtering, and direct `accept_revised` clarification binding (`Use Approved Client Answer` + contradiction warning + linked question cleanup) without forcing breaking `exceljs` major downgrades | Reduces Scenario 1 (`6 -> 4`) and Scenario 4 (`9 -> 5` open, `0` spurious `superseded`) to strictly independent genuine conflicts while keeping all verified mentions, prevents re-raising resolved/dismissed conflicts, removes manual retyping of approved client answers, warns on contradictory choices, and preserves `exceljs@4.4.0` OOXML capabilities cleanly under server-only `writeBuffer()` isolation (`DEC-015`/`DEC-016`). | Active |

## Phase 14 — Explainable Project Readiness Score

| ID | Decision | Rationale | Status |
|----|----------|-----------|--------|
| DEC-047 | Implement readiness strictly as a pure deterministic module (`src/lib/readiness/*`, `READINESS_RULES_VERSION = "1.0"`) with zero LLM/Gemini calls, zero DB schema changes, and single-batch `listUserProjects` / `getSavedProjectById` parity | Eliminates AI non-determinism and quota consumption, avoids database migration risk on `dtbgdgsjlynuqvofelzv` while deriving readiness exclusively from current canonical state (open conflicts, requirements, pending client responses, stale follow-ups), and guarantees identical scores across `/dashboard`, `/workspace/[id]`, `/api/projects`, and Copy Output. | Active |
| DEC-048 | Never trust client-submitted readiness numbers on `POST /api/export/excel`; recompute readiness server-side inside `buildClarificationWorkbook` from validated `ExcelExportPayload` fields (`requirements`, `contradictions`, `questions`, `brief`, `conflictDetectionStatus`, `analysisWarnings`, `pendingSubmittedSessionsCount`, `isThreadStale`) | Prevents forged readiness scores or status tampering in exported client workbooks while keeping Sheet 2 `Project Overview` synchronized with workspace and dashboard calculations. | Active |
| DEC-049 | Integrate `origin/main` teammate UI redesign (Midnight Obsidian/Deep Forest/Electric Jade/`AppShell`/`CustomDropdown`/`SourceSidebarInsights`/`/hackathon`) with Round 3 (`round3-dev`) Phases 11–14 on `integration/round3-ui-functionality` | Preserves both complete visual elevation and all Round 2 + Round 3 engineering capabilities without sacrificing security, accessibility, or data accuracy. | Active |
