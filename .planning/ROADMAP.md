# Roadmap: Reqwise

## Overview

Reqwise is built strictly phase-by-phase from foundation through verified AI analysis, functional guest workspace, authenticated Supabase persistence, premium black-and-green UI/UX, dedicated security hardening, full QA, Vercel production deployment, documentation with Draw.io diagrams, and final Round 2 submission PDF. Each phase requires explicit approval before proceeding to the next.

## Phases

- [x] **Phase 0: Project Initialization** - Scaffold Next.js + TS + Tailwind + ESLint, Git remote, `.gitignore`, `.env.example`, folder structure, GSD/Gravitas setup, initial build check
- [x] **Phase 1: AI and Backend Engine** - Implement `POST /api/analyze`, Gemini Flash structured JSON integration, and deterministic evidence verification engine + unit/integration tests
- [x] **Phase 2: Core Functional Workspace** - Build guest-ready `/workspace/new` with split-pane original request viewer, interactive evidence highlighting, 4 tabs, editable brief, deliverables checklist, client questions, and copy tools
- [x] **Phase 3: Supabase, Authentication and Persistence** - Create PostgreSQL migrations with RLS, Supabase SSR auth flows, `/dashboard`, `/workspace/[id]`, and `/settings`
- [x] **Phase 4: Premium UI/UX and How To Use** - Apply Pinterest black-and-green design direction with React Bits & Motion, complete `/`, `/how-to-use`, `/privacy`, and responsive checks
- [x] **Phase 4.1: Analysis Accuracy & Client Clarification Excel Export** - Refine Gemini prompt, domain missing detector, partial-preference brief preservation, consistency review, terminology, and 5-sheet `exceljs` export (`POST /api/export/excel`)
- [x] **Phase 4.2: Simple & Professional Excel Formatting** - Simplify 5-sheet client/engineer Excel experience, set `Client Clarifications` as active tab, hide protected metadata, enable OOXML protection & print formatting
- [x] **Phase 5: Security Hardening** - Complete: hardened redirects/bodies/origins/schemas, CSP/security headers, Supabase RLS & RPC isolation, `12 RPM / 400 RPD / 200k TPM / 4 concurrent` Gemini limits, live multi-instance Supabase distributed rate limiting, live Gemini & `.xlsx` verification, fail-closed `503`, and full automated gates
- [x] **Phase 6: Complete Testing and Quality Assurance** - Complete: improved atomic capability splitting, tax/refund & multi-question coverage, domain missing rules, deliverables consistency, Sheet 2 `Project Overview` export, and mobile overflow wrapping; ran 25-scenario benchmark + live 8-scenario Gemini eval + 3x coffee consistency + 7-viewport Playwright/Chromium production QA + `openpyxl` readback; Round 2 feature freeze applied
- [~] **Phase 7: Production Deployment & Authentication Verification** - Approved release merged via PR #8 (`develop` `1136f89` -> `main` `9d5451f`) and deployed (`dpl_HEYtiH29Bb6iTKF27GuRGDg79vKs`, `READY`, `bom1`) at `https://reqwise-analyser.vercel.app`; clean worktree gates (`63/63` Vitest, `10/10` E2E, `21` routes), Gmail SMTP signup/login (`Auth logs`), live prefetcher-resistant `/auth/confirm`, guest Gemini/Excel, save/reopen/rename/delete/logout, `0` React `#418`, cross-user RLS, distributed `429`, `375px` mobile, and `0` bundle secrets verified; awaiting owner 12-step live inbox password recovery round-trip to close `DEP-01`
- [ ] **Phase 8: Final Documentation** - Author `README.md`, API/architecture/security docs, and genuine editable Draw.io diagrams (`docs/*.drawio`)
- [ ] **Phase 9: Round 2 Submission PDF** - Verified Round 2 submission deliverables generated under `round2-deliverables/` (`Reqwise_Round2_Final_Submission.pdf` & `C:\Users\Sanshrey\Downloads\reqwise-Round-2.pdf`)
- [x] **Phase 10: Round 3 Baseline Audit, Requirements & Planning** - Audited codebase, DB schema/triggers/RLS, `reqwise-Round-2.pdf` Page 7 commitments, local env, and baseline quality gates (`lint`, `typecheck`, `62/62` unit, `21`-route build, `10/10` E2E); designed DB schema extensions & Phase 11–17 roadmap locally
- [x] **Phase 11: Interactive Client Clarification Engine** - Phases 11.1–11.7 complete on `fjafzenwowdlofkzqiiu`: tokenized link creation/revocation, public `/clarify/[token]` Q&A submission (`submit_clarification_answers`), Gemini reclassification with `<UNTRUSTED_CLIENT_ANSWER>` isolation + exact quote verification, human diff/batch approval inbox (`review_requirement_change_proposals_batch`), `"Clarified via Answer"` provenance badge, live Brief/Deliverables/Excel propagation, and full security/regression verification
- [x] **Phase 12: Multi-Message Client Thread Support** - Follow-up message intake (`client_messages`), per-message evidence offsets, cross-message extraction, and legacy single-message backward compatibility (Completed 2026-12-16 — Dev Verified)
- [x] **Phase 13: Advanced Evidence & Contradiction Detection** - Complete (**13.1–13.6 Verified**, 2026-12-16): additive `requirement_contradictions` & `contradiction_evidence` schema (`202612160006`) + atomic resolution/reanalysis reconciliation RPCs (`202612160007`), hybrid deterministic normalizers (`deadline`, `budget`, `numerical_constraint`, `platform`, `design`, `ownership`, `technical_constraint`, `inclusion_exclusion`, `feature`) + verified Gemini semantic candidates with role/stage/conditional/additive/currency/clarification guards, interactive Side A/B highlights & `Conflicts` tab + `Disputed` requirement badges, Before/After resolution diff dialog requiring human approval, conflict-aware Excel & plain-text exports, and 30-case evaluation benchmark (`DEC-045`). Team GitHub UI/UX updates remain deferred until post-functional integration (`DEC-044`).
- [x] **Phase 14: Explainable Project Readiness Score** - Complete (**14.1–14.7 Verified**, 2026-12-16): pure deterministic readiness policy (`READINESS_RULES_VERSION = "1.0"`), mutually exclusive `C/U/M/D` weighted formula + safety caps (`59`/`69`/`79`/`89`), special status overrides (`Insufficient Information`, `Analysis Incomplete`, `Review Required`), context-aware blocker detection without irrelevant static-site assumptions, category breakdown with `Not Applicable` exclusion, cap-aware recommendations, interactive `Readiness` tab + compact `RequirementSummary` widget + real-time recalculation, unified dashboard/workspace parity via `listUserProjects`, Copy All Output & server-recomputed Sheet 2 Excel export, honest disclaimer, and 30-scenario test suite (`DEC-047`, `DEC-048`)
- [x] **Phase 15: Client-Ready Markdown & PDF Export** - Complete (**15.1–15.14 Verified Locally**, 2026-12-17): unified `ExportDocument` normalization (`buildExportDocument`), A4 light-theme `pdfkit` PDF generator (`Noto Sans` + `Noto Sans Devanagari`, vector Reqwise mark, readiness gauge, 14 structured sections, repeating table headers, `Page X of Y`), UTF-8 GFM Markdown exporter, hardened `POST /api/export/pdf` & `POST /api/export/markdown` (`401`/`404` owner isolation, rate limits, `private, no-store`, `nosniff`, `no-referrer`), portal `Export` dropdown + CSP-safe `ExportPreviewModal`, `/how-to-use` sync, 30-scenario QA + Playwright E2E + PNG visual audit + 7 sample pairs (`D:\Reqwise-Exports\Phase15-Samples`) (`DEC-050`, `DEC-051`, `DEC-052`)
- [ ] **Phase 16: Complete Functional Integration** - Unify multi-message threads, contradictions, interactive clarification approvals, readiness score & exports end-to-end across guest and persisted workspaces, and verify all unified codebase integration, backward-compatible migration & judge readiness checks (`UNIFIED-PRODUCTION-RELEASE-PLAN.md`)
- [ ] **Phase 17: Functional Testing, Accuracy, Security & Regression** - Full isolated unit, integration, security/token/RLS, and Playwright E2E regression across Round 2 + Round 3 features, plus all 18 `REL-03` judge-demonstration acceptance criteria (`REL-01`..`REL-03`)

## Progress

| Phase | Status | Completed |
|-------|--------|-----------|
| 0. Project Initialization | Complete | 2026-12-12 |
| 1. AI and Backend Engine | Complete | 2026-12-12 |
| 2. Core Functional Workspace | Complete | 2026-12-12 |
| 3. Supabase, Authentication and Persistence | Complete | 2026-12-12 |
| 4. Premium UI/UX and How To Use | Complete | 2026-12-12 |
| 4.1. Analysis Accuracy & Excel Export | Complete | 2026-12-12 |
| 4.2. Simple & Professional Excel Formatting | Complete | 2026-12-12 |
| 5. Security Hardening | Complete | 2026-12-13 |
| 6. Complete Testing and Quality Assurance | Complete (Release Candidate Frozen) | 2026-12-13 |
| 7. Production Deployment | Deployed Live (`9d5451f`, Recovery Inbox Pending) | 2026-12-14 |
| 8. Final Documentation | Not started | - |
| 9. Round 2 Submission PDF | Reference Delivered (`reqwise-Round-2.pdf`) | 2026-12-14 |
| 10. Round 3 Baseline Audit & Planning | Complete (Local) | 2026-12-15 |
| 11. Interactive Client Clarification Engine | Complete (11.1–11.7 Verified) | 2026-12-16 |
| 12. Multi-Message Client Thread Support | Complete | 2026-12-16 |
| 13. Advanced Evidence & Contradiction Detection | Complete (13.1–13.6 Verified) | 2026-12-16 |
| 14. Explainable Project Readiness Score | Complete (14.1–14.7 Verified) | 2026-12-16 |
| UI/UX + Round 3 Integration | Complete (`integration/round3-ui-functionality`) | 2026-12-17 |
| 15. Client-Ready Markdown & PDF Export | Complete (15.1–15.14 Verified Locally) | 2026-12-17 |
| 15.1. Comprehensive Accuracy, Consistency & Functional Correction | Complete (Verified Locally) | 2026-12-17 |
| 16. Complete Functional Integration | Completed inside UI/UX Integration | 2026-12-17 |
| 17. Testing, Accuracy, Security & Regression | Complete (Automated + 6-Viewport Live Check) | 2026-12-17 |

---

## Milestone 2–4: Teammate UI Redesign, Elevation & Dark Emerald Polish (`origin/main`)

| Visual Milestone | Status | Completed |
|------------------|--------|-----------|
| Milestone 2 (Stitch Foundation R1–R2) | Complete | 2026-12-14 |
| Milestone 3 (Elevation Phases E1–E6) | Complete | 2026-12-14 |
| Milestone 4 (UI Elevation, Workspace Editor, `/hackathon` Showcase & 600ms Navigation Loader) | Complete (`origin/main` @ `005d545`) | 2026-12-16 |

---

## Milestone 5: Website-Wide Holst Navy, Slate, Sage & Beige Design Migration (Phases M1–M6)

**Design System Source of Truth:** `.planning/DESIGN.md`, `.planning/UI-SPEC.md`, `.planning/STACK.md`  
**Core Palette:** Deep Navy (`#0D1B2A`), Midnight Blue (`#1B263B`), Slate Blue (`#415A77`), Muted Sage (`#778D7A` — restrained secondary accent only), Warm Beige (`#D4C4A8` — primary highlights/CTAs), Ivory (`#F4F1DE`).  
**Protected Backend Boundaries:** `src/lib/{ai,verification,security,validation,supabase,export}/**`, `src/app/api/**`, `src/app/auth/**`, `src/proxy.ts`, `supabase/migrations/**`, `next.config.ts`, `package.json`.

- [x] **Phase M1: Design Foundation, Loaders, Shell & Shared UI Primitives** — Migrate `globals.css`, `layout.tsx`, `icon.svg`, `loading.tsx`, `hackathon/loading.tsx`, `error.tsx`, `not-found.tsx`, `GlobalBackground`, `GlobalPageTransition`, `NavigationLoader`, `AppShell`, `ReqwiseLogo`, `ui/*`, and React Bits visual wrappers.
- [x] **Phase M2: Public Pages & Client Clarification Portal** — Migrate `/`, `/how-to-use`, `/privacy`, `/hackathon`, `/clarify/[token]`, `SiteHeader`, `SiteFooter`, and all landing/hackathon/clarify components.
- [x] **Phase M3: Authentication Suite** — Migrate `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/auth/confirm`, `AuthFormShell`, and all auth forms.
- [x] **Phase M4: Authenticated Dashboard & Settings** — Migrate `/dashboard` (`DashboardClient`) and `/settings` (`SettingsClient`).
- [x] **Phase M5: Core Requirement Workspace** — Migrate `/workspace/new`, `/workspace/[id]`, and all workspace panels (`AnalysisWorkspace`, `RequirementsPanel`, `BriefEditor`, `DeliverablesChecklist`, `ClientQuestions`, `ClientClarificationsPanel`, `ClarificationSessionInbox`, `ConflictsPanel`, `ConflictResolutionDialog`, `ReadinessPanel`, `ExportMenu`, `ExportPreviewModal`, `OriginalRequestViewer`, `WorkspaceActions`, etc.).
- [x] **Phase M6: Static Color Audit, Build/Test Gates & Multi-Viewport Inspection** — Verify zero unexpected emerald/sky remnants, `typecheck`, `lint`, `test`, and `next build`.

| Migration Phase | Status | Completed |
|-----------------|--------|-----------|
| M1. Design Foundation & Primitives | Complete | 2026-12-17 |
| M2. Public Pages & Clarify Portal | Complete | 2026-12-17 |
| M3. Authentication Suite | Complete | 2026-12-17 |
| M4. Dashboard & Settings | Complete | 2026-12-17 |
| M5. Requirement Workspace | Complete | 2026-12-17 |
| M6. Audit, Gates & Post-Merge Verification | Complete | 2026-12-17 |
