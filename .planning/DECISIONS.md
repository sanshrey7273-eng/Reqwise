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

## Milestone 3 — Premium SaaS Transformation (Elevation Phases E1–E6)

| ID | Decision | Rationale | Status |
|----|----------|-----------|--------|
| DEC-029 | Refine Reqwise palette to Midnight Obsidian (`#090B0A`), Deep Forest (`#10221A`), Electric Jade (`#36E6A0`), Graphite (`#202622`), Muted Champagne (`#D5C6A1`), Soft White (`#F1F5F2`), and Secondary Grey (`#9AA69F`) | Adds restrained luxury contrast and visual sophistication while keeping `#36E6A0` (Confirmed), `#F5B942` (Unclear), and `#EF6464` (Missing) clear and accessible instead of saturating every element in green. | Active |
| DEC-030 | Pair `Space Grotesk` display headings with `Manrope` interface titles, `Inter` body text, and `JetBrains Mono` IDs/offsets (`next/font/google` self-hosted) | Establishes distinctive editorial display authority alongside high-density workspace readability with zero external font CDNs under CSP. | Active |
| DEC-031 | Expand public and authenticated routes with dense, strictly factual product sections (no fabricated stats, logos, or testimonials) and upgrade every button & scroll interaction via shared `Button` + `motion-primitives.tsx` | Eliminates sparse empty sections across `/`, `/dashboard`, and `/settings`, enforces unified UI primitives across all 11 routes, and keeps all interactive features grounded in real backend data. | Active |

## Milestone 5 — Holst Navy, Slate, Sage & Beige Color Transformation

| ID | Decision | Rationale | Status |
|----|----------|-----------|--------|
| DEC-032 | Supersede the emerald/jade visual identity with the official Holst palette: Deep Navy (`#0D1B2A`), Midnight Blue (`#1B263B`), Slate Blue (`#415A77`), Muted Sage (`#778D7A`, restrained secondary accent only), Warm Beige (`#D4C4A8`, primary highlights/CTAs), and Ivory (`#F4F1DE`) — documented in `.planning/DESIGN.md` and `.planning/UI-SPEC.md` | Delivers a calm, refined, cohesive luxury SaaS aesthetic across every public, auth, workspace, clarification, and error/loading route while removing all bright/neon green accents. | Active |
| DEC-033 | Map verification semantics to restrained palette-aligned tokens: Confirmed (`#778D7A` Muted Sage), Unclear (`#D4B483` Warm Beige-Amber), Missing/Error (`#C97B7B` Muted Terracotta), and Clarified Provenance (`#415A77` Slate Blue) | Preserves clear 3-state visual differentiation and WCAG AA contrast without introducing fluorescent or off-palette colors. | Active |
| DEC-034 | Preserve all backend AI, verification, validation, database, auth, security, and export behavior untouched during the color-system migration | Guarantees zero functional regressions while migrating all 71+ styled frontend files and route surfaces. | Active |
