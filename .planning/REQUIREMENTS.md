# Requirements: Reqwise

**Defined:** 2026-12-12
**Core Value:** Separate explicitly Confirmed requirements from Unclear wording and Missing decisions with verified source evidence, never presenting assumptions as facts.

## Round 2 Requirements

### Foundation & Tooling (Phase 0)
- [x] **INIT-01**: Next.js App Router project initialized with strict TypeScript, Tailwind CSS, and ESLint
- [x] **INIT-02**: Maintainable directory structure (`src/app`, `src/components`, `src/lib`, `src/types`, `supabase/migrations`, `tests`, `docs`, `.planning`)
- [x] **INIT-03**: Git configured with `origin` pointing to `https://github.com/sanshrey7273-eng/Reqwise.git` and secrets/private files excluded via `.gitignore`
- [x] **INIT-04**: Minimal `.env.example` created with required placeholder keys only

### AI & Verification Engine (Phase 1)
- [x] **AI-01**: `POST /api/analyze` accepts untrusted client requests, validates with Zod, enforces size limits, and applies abuse protection
- [x] **AI-02**: Google Gemini Flash integration via `@google/genai` SDK with `GEMINI_MODEL` env configuration and structured JSON output
- [x] **AI-03**: Deterministic TypeScript evidence verification engine matches quotes against original text, calculates character offsets, handles repeated phrases, rejects fabricated evidence, flags unsupported interpretations, detects vague terms and explicit exclusions, identifies missing decisions, and deduplicates requirements
- [x] **AI-04**: Safe error handling for empty input, oversized input, Gemini API errors, quota exhaustion, invalid JSON, and network failures (never fabricating fallback outputs)

### Core Functional Workspace (Phase 2)
- [x] **WORK-01**: Guest-accessible `/workspace/new` with project title, request textarea, character counter, sample selector, clear, analyse button, loading and error states
- [x] **WORK-02**: Untouched original request viewer with confirmed/unclear highlights, legend, and interactive scroll-to-evidence
- [x] **WORK-03**: Requirement counts (Confirmed, Unclear, Missing) and 4 tabs: Requirements (filterable), Editable Project Brief (`"To be confirmed"` for unresolved fields, user edits distinguished), Deliverables Checklist (add/edit/delete/toggle without mutating requirement confirmation), and Client Questions (edit/copy)
- [x] **WORK-04**: One-click copy for Brief, Checklist, Questions, Copy All, and Original Request

### Persistence & Auth (Phase 3)
- [x] **DB-01**: Supabase PostgreSQL schema migrations (`profiles`, `projects`, `requirements`, `deliverables`, `clarification_questions`) with UUID PKs, FKs, constraints, indexes, atomic saves, and RLS enabled
- [x] **AUTH-01**: Supabase Auth (`/signup`, `/login`, `/forgot-password`, `/reset-password`, callback) using `@supabase/ssr` and server-side verification
- [x] **DASH-01**: Authenticated `/dashboard`, `/workspace/[id]`, `/settings` with real project search, rename, delete, reopen, actual stats, and guest mode preserved

### UI/UX & How To Use (Phase 4)
- [x] **UI-01**: Black-and-green SaaS design system (`#080909` background, `#16D364` primary green, `#F5B942` unclear, `#EF6464` missing) with Geist/Inter, shadcn/ui, React Bits, and Motion
- [x] **UI-02**: Complete landing page (`/`) with product preview, bento features, How It Works, target users, and footer
- [x] **UI-03**: Mandatory `/how-to-use` page with 5-step walkthrough, classification guide, sample output clearly labelled, and "Try This Example" populating real analysis input
- [x] **UI-04**: Responsive layout verified at 375px, 768px, 1024px, and 1440px with reduced-motion support

### Security, QA, Deployment & Docs (Phases 5–9)
- [x] **SEC-01**: Dedicated security audit: server-only secrets, cross-user RLS verification with 2 accounts, persistent serverless-safe rate limiting (`supabase/migrations/202612130001_rate_limits.sql` + `SUPABASE_SECRET_KEY`), prompt-injection hardening, CSP/security headers, and `/privacy` disclosure
- [x] **QA-01**: Vitest unit tests (59 tests across 9 files incl. 25-scenario benchmark), real Gemini & Supabase integration verification (8 live scenarios + 3x Coffee consistency), Playwright E2E (9/9) + 7-viewport responsive/a11y/auth/Excel/`openpyxl` checks (real inbox & desktop Excel visual check delegated to manual owner checks; Firefox/WebKit binaries not installed)
- [~] **DEP-01**: Vercel production deployment (`main` @ `9d5451f`, `dpl_HEYtiH29Bb6iTKF27GuRGDg79vKs`, `bom1`) verified end-to-end in clean Chromium session (`https://reqwise-analyser.vercel.app` Gmail SMTP signup/login in Auth logs, prefetcher-resistant `/auth/confirm`, `0` React `#418` hydration errors, guest Gemini analysis, Excel export, save/reopen/rename/delete/logout, cross-user RLS, distributed rate limit, `375px` responsiveness, `0` bundle secrets); awaiting owner 12-step live inbox password recovery round-trip to close Phase 7
- [ ] **DOC-01**: Final `README.md` and genuine editable Draw.io files (`docs/reqwise-workflow.drawio`, `docs/reqwise-system-architecture.drawio`, `docs/reqwise-database-erd.drawio`)
- [ ] **SUB-01**: Round 2 submission PDF (separate explicit approval required)

## Round 3 Commitments (Source of Truth: `reqwise-Round-2.pdf` Page 7)
- [x] **R3-01 (Phase 11)**: Interactive Client Clarification Engine — Shareable tokenized client Q&A links, no-signup client answer submission, AI-proposed requirement reclassification & brief/deliverable diffs requiring human review & approval while preserving original text/evidence
- [x] **R3-02 (Phases 12–13)**: Multi-Message Threads & Advanced Evidence / Contradiction Detection — Multi-message client thread intake with per-message offsets, clearer multi-phrase source highlights **(Phase 12 Complete)**; additive contradiction DB foundation, hybrid deterministic + AI contradiction detection, Side A/B conflict highlighting UI, Before/After human conflict resolution, atomic DB persistence/reconciliation, conflict-aware `.xlsx`/text exports, and 30-case benchmark verification **(Phase 13.1–13.6 Complete)**
- [~] **R3-03 (Phases 14–15)**: Explainable Project Readiness Score & Client-Ready Export — Transparent rule-based Readiness Indicator from Confirmed/Unclear/Missing/Disputed ratios, safety caps, context-aware blockers, interactive action links, dashboard parity, Sheet 2 Excel & Copy Output integration, and honest disclaimer **(Phase 14 Complete)**; one-click Markdown and downloadable client-ready PDF exports remain pending **(Phase 15)**

### Release & Compatibility Acceptance Criteria (Mandatory Unified Production Gates)
- [ ] **REL-01**: Canonical production (`https://reqwise-analyser.vercel.app` + `dtbgdgsjlynuqvofelzv`) runs unified Round 2 + Round 3 via strictly additive backward-compatible migrations, preserving all existing accounts, password hashes, UUIDs, projects, requests, analyses, Custom SMTP, `/auth/confirm`, `/reset-password`, and RLS (zero dev DB replacement).
- [ ] **REL-02**: Safe codebase integration reconciles the 6 preserved `D:\PuneEncoders` working-tree diffs (`analyze/route.ts`, `export/excel/route.ts`, `redirects.ts`, `request-guards.ts`, `security-hardening.test.ts`, `vercel.json`) and reconciles `supabase_migrations.schema_migrations` version history before any production migration.
- [ ] **REL-03**: Judge demonstration readiness checklist (`UNIFIED-PRODUCTION-RELEASE-PLAN.md` §4 — 18 gates covering guest, multi-message, signup/login/recovery, save/reopen, cross-device `/clarify/[token]`, AI proposals/approvals, Phase 13 contradictions, Phase 14 readiness, Phase 15 Excel/Markdown/PDF exports, responsive desktop/mobile, demo account, zero dev URLs/secrets, zero console errors, quota sizing).

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| INIT-01 .. INIT-04 | Phase 0 | Complete |
| AI-01 .. AI-04 | Phase 1 | Complete |
| WORK-01 .. WORK-04 | Phase 2 | Complete |
| DB-01, AUTH-01, DASH-01 | Phase 3 | Complete |
| UI-01 .. UI-04 | Phase 4 | Complete |
| SEC-01 | Phase 5 | Complete |
| QA-01 | Phase 6 | Complete |
| DEP-01 | Phase 7 | Partial (Deployed `9d5451f`; Recovery Inbox Test Pending) |
| DOC-01 | Phase 8 | Pending |
| SUB-01 | Phase 9 | Reference Delivered (`reqwise-Round-2.pdf`) |
| R3-01 (Planning -> Execution) | Phase 10 -> 11, Integration | Phase 11 Complete (Integrated with Redesigned UI) |
| R3-02 (Planning -> Execution) | Phase 10 -> 12, 13, Integration | Phases 12 & 13 Complete (Integrated with Redesigned UI) |
| R3-03 (Planning -> Execution) | Phase 10 -> 14, 15, Integration | Complete (Phases 14 & 15 Verified Locally in `D:\Reqwise-Round3`) |
| REL-01 .. REL-03 (Unified Release) | Phases 13 -> Integration | Strategy Recorded (`UNIFIED-PRODUCTION-RELEASE-PLAN.md`) |

---

## Milestone 2 & 3: Reqwise UI Redesign & Elevation (from `origin/main`)

**Source of Truth:** Teammate UI/UX redesign (`origin/main` `005d545`).

- [x] **REDESIGN-01..07 & ELEV-01..06 (Integrated via `origin/main`):** Shared `AppShell`, `GlobalBackground`, `CustomDropdown`, `SourceSidebarInsights`, `/hackathon`, redesigned public & auth routes, and Round 3 workspace components integrated into a unified architecture.

---

## Milestone 5: Holst Navy, Slate, Sage & Beige Color System Migration (M1–M6)

**Single Source of Truth:** `.planning/DESIGN.md` & `.planning/UI-SPEC.md`

- [x] **HOLST-01 (Phase M1):** Replace global CSS tokens, Tailwind `@theme` variables, `GlobalBackground` (`LightRays`), `NavigationLoader`, `GlobalPageTransition`, `AppShell`, `ReqwiseLogo`, `icon.svg`, error/404/loading states, and shared UI primitives (`Button`, `Input`, `Card`, `Badge`, `Alert`, `Dialog`, `Tabs`) with the Deep Navy (`#0D1B2A`), Midnight Blue (`#1B263B`), Slate Blue (`#415A77`), Muted Sage (`#778D7A`), Warm Beige (`#D4C4A8`), and Ivory (`#F4F1DE`) system.
- [x] **HOLST-02 (Phase M2):** Migrate all public pages (`/`, `/how-to-use`, `/privacy`, `/hackathon`, `/clarify/[token]`) and their landing/portal components while keeping React Bits animations, motion, and E2E selectors intact.
- [x] **HOLST-03 (Phase M3):** Migrate the entire authentication suite (`/login`, `/signup`, `/forgot-password`, `/reset-password`, `/auth/confirm`, `AuthFormShell`) while preserving all Supabase Auth flows and `"Continue as Guest"` navigation.
- [x] **HOLST-04 (Phase M4):** Migrate authenticated `/dashboard` and `/settings` under the unified `AppShell` without modifying Supabase data queries or mutations.
- [x] **HOLST-05 (Phase M5):** Migrate `/workspace/new` and `/workspace/[id]` across all workspace panels (`AnalysisWorkspace`, `RequestInput`, `OriginalRequestViewer`, `EvidenceHighlight`, `RequirementsPanel`, `BriefEditor`, `DeliverablesChecklist`, `ClientQuestions`, `ClientClarificationsPanel`, `ClarificationSessionInbox`, `ConflictsPanel`, `ConflictResolutionDialog`, `ReadinessPanel`, `ExportMenu`, `ExportPreviewModal`, `WorkspaceActions`, `WorkspaceGuide`, `RequirementSummary`, `SourceSidebarInsights`, `CustomDropdown`) preserving offsets, verification attributes, and `.xlsx`/`.md`/`.pdf` exports.
- [x] **HOLST-06 (Phase M6):** Complete zero-emerald static audit across `src/`, run `typecheck`, `lint`, `test`, `build`, and verify multi-viewport responsiveness (`1920x1080`, `1440x900`, `1024x768`, `768x1024`, `375x812`).
