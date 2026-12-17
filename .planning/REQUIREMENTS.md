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
- [ ] **R3-02 (Phases 12–13)**: Multi-Message Threads & Advanced Evidence / Contradiction Detection — Multi-message client thread intake with per-message offsets, cross-message contradiction detection (deadlines, features, inclusions/exclusions, numeric constraints), clearer multi-phrase source highlights & human-approved resolution
- [ ] **R3-03 (Phases 14–15)**: Explainable Project Readiness Score & Client-Ready Export — Transparent rule-based Readiness Indicator from Confirmed/Unclear/Missing ratios, blockers & conflicts (never a guarantee of success), plus one-click Markdown and downloadable client-ready PDF export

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
| SUB-01 | Phase 9 | Pending |

---

## Milestone 2: Reqwise UI Redesign Requirements (Stitch Design System)

**Source of Truth:** `design.zip` (`stitch_reqwise_workspace_platform_redesign/reqwise_design_system.md` & page HTMLs).

- [x] **REDESIGN-01 (Phase R1):** Implement Stitch design tokens (`#080909`..`#1B1E1C`, `#16D364`, `#075C32`, `#12B956`, `#F5B942`, `#EF6464`, light editorial surfaces), typography (`Manrope`, `Inter`, `JetBrains Mono`), spacing/radii, reusable UI primitives (`Button`, `Input`, `Card`, `Badge`, `Alert`, `Dialog`, `Tabs`, `Motion`), updated `ReqwiseLogo`, and shared authenticated `AppShell`.
- [x] **REDESIGN-02 (Phase R2):** Redesign public pages (`/`, `/how-to-use`, `/privacy`) with a consistent dark obsidian & emerald editorial theme (`#080909`..`#1B1E1C`, `#16D364`) while keeping CSP compliance, honest disclosures, and E2E selectors intact.
- [ ] **REDESIGN-03 (Phase R3):** Redesign `/login`, `/signup`, `/forgot-password`, `/reset-password` via `AuthFormShell` while preserving 4 routes, Supabase Auth flows, `window.location.assign`, and `"Continue as Guest"`.
- [ ] **REDESIGN-04 (Phase R4):** Unify `/dashboard` and `/settings` under `AppShell` with real Supabase-derived metrics/activity and mobile drawer parity (zero fake controls).
- [ ] **REDESIGN-05 (Phase R5):** Redesign `/workspace/new` and `/workspace/[id]` split-pane evidence workspace while preserving exact character offsets, `AnalysisResult`/`SaveProjectRequest`/`ExcelExportPayload` contracts, and all ARIA/E2E attributes.
- [ ] **REDESIGN-06 (Phase R6):** Implement Motion timing system (`120ms`/`220ms`/`450ms`), `prefers-reduced-motion` compliance, `not-found.tsx`/`error.tsx`, and `320px–1920px` responsive polish.
- [ ] **REDESIGN-07 (Phase R7):** Complete full Gravitas regression verification (`typecheck`, `lint`, `test`, `build`, `test:e2e`, live browser & CSP verification).

### Redesign Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| REDESIGN-01 | Phase R1 | Complete |
| REDESIGN-02 | Phase R2 | Complete |
| REDESIGN-03 | Phase R3 | Pending |
| REDESIGN-04 | Phase R4 | Pending |
| REDESIGN-05 | Phase R5 | Pending |
| REDESIGN-06 | Phase R6 | Pending |
| REDESIGN-07 | Phase R7 | Complete |

---

## Milestone 3: Premium SaaS Transformation Requirements (E1–E6)

- [x] **ELEV-01 (Phase E1):** Establish `Space Grotesk` + `Manrope` + `Inter` + `JetBrains Mono` typography and Midnight Obsidian / Deep Forest / Electric Jade / Graphite / Muted Champagne palette across [globals.css](file:///Users/samyakvikasgedam/My%20Files/COLLEGE/Hackathon%20Dev/Code%20Encoders/Reqwise/src/app/globals.css), 6-layer `GlobalBackground`, animated `ReqwiseLogo`, upgraded `Button` system (`compact`/`outline`/`magnetic` desktop support), and scroll-parallax `motion-primitives`.
- [x] **ELEV-02 (Phase E2):** Expand `/` with high-density product-grounded modules (Classification Anatomy, `.xlsx` Clarification Loop, Role Scenarios, FAQ), scroll-reactive `SiteHeader`, and animated walkthrough choreography on `/how-to-use` & `/privacy`.
- [x] **ELEV-03 (Phase E3):** Synchronize `/login`, `/signup`, `/forgot-password`, `/reset-password` via `AuthFormShell`, unified UI primitives, and entrance motion.
- [x] **ELEV-04 (Phase E4):** Migrate `/dashboard` and `/settings` onto unified `AppShell`, add real-data Scope Distribution, Recent Activity feed, Status filters, Quick Actions, and Account Security Overview.
- [x] **ELEV-05 (Phase E5):** Upgrade `/workspace/new` and `/workspace/[id]` with unified buttons, animated requirement/deliverable/tab/highlight interactions, and intact evidence offset invariants.
- [x] **ELEV-06 (Phase E6):** Add `not-found.tsx` / `error.tsx`, validate `prefers-reduced-motion` and `320px–1920px` responsiveness, and pass all automated + live browser visual verification gates.

---

## Milestone 5: Holst Navy, Slate, Sage & Beige Color System Migration (M1–M6)

**Single Source of Truth:** `.planning/DESIGN.md` & `.planning/UI-SPEC.md`

- [x] **HOLST-01 (Phase M1):** Replace global CSS tokens, Tailwind `@theme` variables, `GlobalBackground` (`LightRays`), `NavigationLoader`, `GlobalPageTransition`, `AppShell`, `ReqwiseLogo`, `icon.svg`, error/404/loading states, and shared UI primitives (`Button`, `Input`, `Card`, `Badge`, `Alert`, `Dialog`, `Tabs`) with the Deep Navy (`#0D1B2A`), Midnight Blue (`#1B263B`), Slate Blue (`#415A77`), Muted Sage (`#778D7A`), Warm Beige (`#D4C4A8`), and Ivory (`#F4F1DE`) system.
- [x] **HOLST-02 (Phase M2):** Migrate all public pages (`/`, `/how-to-use`, `/privacy`, `/hackathon`, `/clarify/[token]`) and their landing/portal components while keeping React Bits animations, motion, and E2E selectors intact.
- [x] **HOLST-03 (Phase M3):** Migrate the entire authentication suite (`/login`, `/signup`, `/forgot-password`, `/reset-password`, `/auth/confirm`, `AuthFormShell`) while preserving all Supabase Auth flows and `"Continue as Guest"` navigation.
- [x] **HOLST-04 (Phase M4):** Migrate authenticated `/dashboard` and `/settings` under the unified `AppShell` without modifying Supabase data queries or mutations.
- [x] **HOLST-05 (Phase M5):** Migrate `/workspace/new` and `/workspace/[id]` across all 15 workspace panels (`AnalysisWorkspace`, `RequestInput`, `OriginalRequestViewer`, `EvidenceHighlight`, `RequirementsPanel`, `BriefEditor`, `DeliverablesChecklist`, `ClientQuestions`, `ClientClarificationsPanel`, `ClarificationSessionInbox`, `WorkspaceActions`, `WorkspaceGuide`, `RequirementSummary`, `SourceSidebarInsights`, `CustomDropdown`) preserving offsets, verification attributes, and `.xlsx` export.
- [x] **HOLST-06 (Phase M6):** Complete zero-emerald static audit across `src/`, run `typecheck`, `lint`, `test`, `build`, and verify multi-viewport responsiveness (`1920x1080`, `1440x900`, `1024x768`, `768x1024`, `375x812`).
