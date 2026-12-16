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
| SUB-01 | Phase 9 | Reference Delivered |
| R3-01 (Planning -> Execution) | Phase 10 -> 11, 16, 17 | Phase 11 Complete (Integration & Regression in 16–17) |
| R3-02 (Planning -> Execution) | Phase 10 -> 12, 13, 16, 17 | Planned (Phase 10 Complete) |
| R3-03 (Planning -> Execution) | Phase 10 -> 14, 15, 16, 17 | Planned (Phase 10 Complete) |
