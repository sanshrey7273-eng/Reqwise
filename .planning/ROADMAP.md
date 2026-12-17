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
- [ ] **Phase 12: Multi-Message Client Thread Support** - Follow-up message intake (`client_messages`), per-message evidence offsets, cross-message extraction, and legacy single-message backward compatibility
- [ ] **Phase 13: Advanced Evidence & Contradiction Detection** - Contradictory deadline/feature/inclusion/numeric detection, multi-phrase source highlights, conflict-resolution questions & human approval
- [ ] **Phase 14: Explainable Project Readiness Score** - Transparent rule-based readiness calculation from Confirmed/Unclear/Missing ratios, blockers, conflict awareness & dynamic recalculation
- [ ] **Phase 15: Client-Ready Markdown & PDF Export** - One-click Markdown summary and downloadable client-ready PDF export (preserving existing ExcelJS `.xlsx` export)
- [ ] **Phase 16: Complete Functional Integration** - Unify multi-message threads, contradictions, interactive clarification approvals, readiness score & exports end-to-end across guest and persisted workspaces
- [ ] **Phase 17: Functional Testing, Accuracy, Security & Regression** - Full isolated unit, integration, security/token/RLS, and Playwright E2E regression across Round 2 + Round 3 features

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
| 9. Round 2 Submission PDF | Not started | - |

---

## Milestone 2: Reqwise Complete UI Redesign (Stitch Visual System)

**Visual Source of Truth:** `design.zip` (`stitch_reqwise_workspace_platform_redesign/reqwise_design_system.md` and screen prototypes).  
**Protected Boundaries:** Backend AI/verification (`src/lib/ai/**`, `src/lib/verification/**`), security/validation (`src/lib/security/**`, `src/lib/validation/**`), Supabase/API/Auth routes (`src/lib/supabase/**`, `src/app/api/**`, `src/app/auth/**`, `src/proxy.ts`, `supabase/migrations/**`), Excel exporter (`src/lib/export/excel-workbook.ts`), `next.config.ts`, and `package.json` remain untouched.

### Redesign Phases (R1–R7)

- [x] **Phase R1: Design Foundation**
  - **Objective:** Establish the Stitch design system foundation (`Manrope`, `Inter`, `JetBrains Mono`, semantic CSS/Tailwind v4 tokens, spacing & radii, reusable UI primitives `Button`, `Input`, `Card`, `Badge`, `Alert`, `Dialog`, `Tabs`, `Motion` primitives, updated `ReqwiseLogo`, and shared authenticated `AppShell`).
  - **Acceptance Criteria:** All R1 tokens and components compile cleanly with `tsc --noEmit`, `eslint`, and `vitest run` without breaking any existing page or altering backend/auth/package files.
- [x] **Phase R2: Public Pages**
  - **Objective:** Redesign `/`, `/how-to-use`, `/privacy`, `SiteHeader`, `SiteFooter`, `ProductPreview`, `FeatureBento`, and metadata titles using a cohesive dark obsidian & emerald design language (`#080909`, `#0E1010`, `#141616`, `#1B1E1C`, `#16D364`, `Manrope`/`Inter`/`JetBrains Mono`) while keeping all honest disclosures, CSP compliance (no external CDN images/fonts), and E2E selector contracts intact.
  - **Acceptance Criteria:** Public routes maintain consistent dark surfaces across all sections (no white/bright hero), pass `phase4-ui.spec.ts` assertions, zero CSP/console errors, and `<= 1px` horizontal overflow across `320px–1920px`.
- [ ] **Phase R3: Authentication**
  - **Objective:** Redesign `/login`, `/signup`, `/forgot-password`, `/reset-password` and `AuthFormShell` to match `reqwise_authentication/code.html` split composition while preserving 4 distinct Next.js routes, Supabase Auth calls, `window.location.assign`, password toggles, and `<header>` `"Continue as Guest"` link.
  - **Acceptance Criteria:** All 4 auth routes render with Stitch styling, preserve URL error/next handling, and pass `phase4-ui.spec.ts` and `phase5-security.spec.ts`.
- [ ] **Phase R4: Authenticated Application**
  - **Objective:** Unify `/dashboard` and `/settings` under the shared `AppShell` (`240px` sidebar + mobile drawer) matching `reqwise_dashboard/code.html` and `reqwise_account_settings_profile/code.html`, backed strictly by real Supabase data (no fake PRO/org/activity/delete-account placeholders).
  - **Acceptance Criteria:** Project search, status filtering, inline rename, inline delete, stats, profile updates, password updates, and logout work end-to-end with mobile nav parity.
- [ ] **Phase R5: Core Requirement Engineering Workspace**
  - **Objective:** Redesign `/workspace/new` and `/workspace/[id]` (`AnalysisWorkspace`, `RequestInput`, `OriginalRequestViewer`, `EvidenceHighlight`, `RequirementSummary`, `RequirementsPanel`, `BriefEditor`, `DeliverablesChecklist`, `ClientQuestions`, `WorkspaceActions`, `WorkspaceGuide`) matching `reqwise_requirement_workspace/code.html` while keeping exact `originalRequest` character offsets, `data-evidence-status`, `data-selected`, `role="tablist"`/`tab`/`dialog`, and save/export contracts intact.
  - **Acceptance Criteria:** `tests/e2e/workspace.spec.ts` and `tests/e2e/phase5-security.spec.ts` pass completely without modifying backend/API/verification code.
- [ ] **Phase R6: Motion and Polish**
  - **Objective:** Apply disciplined `motion` transitions (`120ms` micro-interactions, `220ms` tabs/highlights, `450ms` editorial reveals), `prefers-reduced-motion` compliance, `not-found.tsx`/`error.tsx` boundaries, and `320px–1920px` responsive refinements.
  - **Acceptance Criteria:** Smooth GPU-composited animations (`transform`/`opacity`), zero layout thrashing, zero horizontal overflow from `320px` to `1920px`.
- [ ] **Phase R7: Verification**
  - **Objective:** Run full static, unit, build, E2E, and live responsive/CSP/functional regression verification (`typecheck`, `lint`, `test`, `build`, `test:e2e`, Gravitas final verdict).
  - **Acceptance Criteria:** All automated suites pass after the final edit with zero console/CSP errors and verified regression parity.

| Redesign Phase | Status | Completed |
|----------------|--------|-----------|
| R1. Design Foundation | Complete | 2026-12-14 |
| R2. Public Pages | Complete (Dark-Theme Aligned) | 2026-12-14 |
| R3. Authentication | Not started | - |
| R4. Authenticated Application | Not started | - |
| R5. Core Workspace | Not started | - |
| R6. Motion and Polish | Not started | - |
| R7. Verification | Superseded by E1–E6 | - |

---

## Milestone 3: Premium SaaS Transformation (Phases E1–E6)

**Palette & Typography:** Midnight Obsidian (`#090B0A`), Deep Forest (`#10221A`), Electric Jade (`#36E6A0`), Graphite (`#202622`), Muted Champagne (`#D5C6A1`), Soft White (`#F1F5F2`), Secondary Grey (`#9AA69F`); `Space Grotesk` display + `Manrope` + `Inter` + `JetBrains Mono`.
**Signature Background:** 6-layer atmospheric depth anchored by `public/images/reqwise-background.jpg`.

### Elevation Phases (E1–E6)

- [x] **Phase E1: Brand Identity, Typography, Palette, Depth, Button & Motion Foundation**
  - **Objective:** Finalize `Space Grotesk` + `Manrope` + `Inter` + `JetBrains Mono`, Midnight Obsidian / Deep Forest / Electric Jade / Graphite / Muted Champagne tokens, 6-layer `GlobalBackground`, upgraded magnetic/animated `Button` system (`primary`, `secondary`, `outline`, `ghost`, `destructive`, `icon`, `compact`), animated `ReqwiseLogo`, and scroll parallax/stagger `motion-primitives`.
  - **Gate:** `npm run typecheck`, `npm run lint`, `npm run test`.
- [x] **Phase E2: Public Experience (`/`, `/how-to-use`, `/privacy`, `SiteHeader`, `SiteFooter`)**
  - **Objective:** Add scroll-reactive `SiteHeader`, expand `/` with rich genuine product sections (Problem/Solution, Core Modules, 3-State Classification Anatomy, Interactive Workspace Showcase, `.xlsx` Clarification Lifecycle, Role Scenarios, FAQ Accordion, Editorial CTA), upgrade `/how-to-use` walkthrough choreography, and refine `/privacy` editorial layout.
  - **Gate:** `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`, `npx playwright test tests/e2e/phase4-ui.spec.ts`.
- [x] **Phase E3: Authentication Suite (`/login`, `/signup`, `/forgot-password`, `/reset-password`)**
  - **Objective:** Upgrade `AuthFormShell` and all 4 auth forms with unified `Button`/`Input` primitives, animated architectural left panel, smooth entrance transitions, and preserved `"Continue as Guest"` / `window.location.assign` flows.
  - **Gate:** `npm run typecheck`, `npm run lint`, `npx playwright test tests/e2e/phase4-ui.spec.ts tests/e2e/phase5-security.spec.ts`.
- [x] **Phase E4: Authenticated Dashboard & Settings (`/dashboard`, `/settings`)**
  - **Objective:** Unify `/dashboard` and `/settings` under `AppShell`, add real Supabase-derived Dashboard analytics (Scope Health Distribution, Recent Activity timestamps, Filter Chips, Quick Actions, Guided Empty State), staggered card animations, and complete Settings identity/security overview cards.
  - **Gate:** `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`, `npx playwright test tests/e2e/phase5-security.spec.ts`.
- [x] **Phase E5: Core Requirement Engineering Workspace (`/workspace/new`, `/workspace/[id]`)**
  - **Objective:** Synchronize Workspace chrome, typography, button system, animated tabs/requirements/deliverables/questions, evidence pulse highlights, save/export feedback, and copy micro-interactions while strictly preserving offsets and E2E selectors.
  - **Gate:** `npm run typecheck`, `npm run lint`, `npm run test`, `npx playwright test tests/e2e/workspace.spec.ts tests/e2e/phase5-security.spec.ts`.
- [x] **Phase E6: Final Polish, Error Boundaries & Full Cross-Viewport Verification**
  - **Objective:** Add/refine root `not-found.tsx` and `error.tsx` boundaries, audit `prefers-reduced-motion`, run full static/unit/build/E2E gates, inspect desktop (`1440px`, `1024px`) & mobile (`320px`, `375px`, `768px`) screenshots across routes, fix any visual polish issues, and confirm Gravitas final verdict.
  - **Gate:** `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`, `npm run test:e2e`, live multi-viewport inspection.

| Elevation Phase | Status | Completed |
|-----------------|--------|-----------|
| E1. Foundation, Palette, Buttons & Motion | Complete | 2026-12-14 |
| E2. Public Pages & Rich Content | Complete | 2026-12-14 |
| E3. Authentication Suite | Complete | 2026-12-14 |
| E4. Dashboard & Settings Shell | Complete | 2026-12-14 |
| E5. Core Requirement Workspace | Complete | 2026-12-14 |
| E6. Error Boundaries & Final QA | Complete | 2026-12-14 |

---

## Milestone 4: Full-Site Dark Emerald & Galaxy Visual Polish (Phases 1–4)

**Typography & Identity:** `Changa One` (H1), `Libre Baskerville` (H2/H3), `Inter` (UI/body), `JetBrains Mono` (technical metadata/evidence offsets); persistent WebGL2 `Galaxy` ambient backdrop, cursor-following `InteractiveSpotlightCard`, `ScrollFloat` / `ScrollReveal` / `TrueFocus` / `FuzzyText` / `GlareHover`, and shared `.reqwise-container` responsive layout system.

- [x] **Phase 1: Homepage Redesign & Global Horizontal Gutter Fix** — Redesigned `/`, `SiteHeader`, `EditorialMonolithArtwork` verification engine pipeline, `FeatureBento`, `ClarificationLifecycle`, `WorkspaceShowcase`, `ProductFaq`, and `SiteFooter`; eliminated cramped gutters across app routes via `.reqwise-container` / `.reqwise-container-app` and tightened Hero viewport fit.
- [x] **Phase 2: Application-Wide Design Alignment** — Aligned `/login`, `/signup`, `/forgot-password`, `/reset-password` (`AuthFormShell`), `/how-to-use`, `/privacy`, `/dashboard`, `/settings` (`AppShell`), and Workspace headers/cards cleanly with Obsidian translucent panels, top rim hairlines, and interactive spotlight cards.
- [x] **Phase 3: Workspace Editor & Project Analysis Experience** — Elevated `AnalysisWorkspace`, `WorkspaceGuide`, `RequestInput`, `OriginalRequestViewer`, `RequirementSummary`, `RequirementsPanel`, `BriefEditor` (11-section document index), `DeliverablesChecklist`, `ClientQuestions`, and `WorkspaceActions` (5-sheet `.xlsx` preview drawer).
- [x] **Phase 4: Final Product Polish & Production Readiness Audit** — Audited routes, fixed `ScrollReveal` initial-viewport trigger visibility, removed sluggish blur filters on operational headings, scanned `.next/static/` bundles cleanly for zero leaked server secrets, verified live `.xlsx` download, reduced-motion, `375px–1920px` responsiveness, and full TypeScript/ESLint/Vitest/Build/Playwright E2E gates.

| Polish Phase | Status | Completed |
|--------------|--------|-----------|
| Phase 1. Homepage & Container System | Complete | 2026-12-15 |
| Phase 2. Application-Wide Alignment | Complete | 2026-12-15 |
| Phase 3. Workspace Editor Experience | Complete | 2026-12-15 |
| Phase 4. Polish & Production Audit | Complete (Awaiting Final Approval) | 2026-12-15 |
| Phase 5. Hackathon Showcase & 600ms Global Loader | Complete | 2026-12-16 |

- [x] **Phase 5: Hackathon Showcase (`/hackathon`) & Global ~600ms Navigation Loader** — Added `Hackathon` navigation link in `SiteHeader` (desktop + mobile) and `SiteFooter`; built `/hackathon` showcase documenting The Problem, Round 1 Proposal (`reqwise-proposal-final.pdf`), Round 2 Implementation (`Reqwise_Round2_Official_Submission.pdf`), R1 vs R2 Diff, Round 3 Three Major Commitments (`PROMISE 01`–`03`), 8-layer Architecture & Stack, 9-Step Product Workflow, and Team `Deploy_or_Die` + official URLs; updated global `NavigationLoader` to guarantee an intentional ~600ms minimum transition duration across `<Link>`, programmatic `router.push`, auth redirects, and `popstate` navigation.

---

## Milestone 5: Website-Wide Holst Navy, Slate, Sage & Beige Design Migration (Phases M1–M6)

**Design System Source of Truth:** `.planning/DESIGN.md`, `.planning/UI-SPEC.md`, `.planning/STACK.md`  
**Core Palette:** Deep Navy (`#0D1B2A`), Midnight Blue (`#1B263B`), Slate Blue (`#415A77`), Muted Sage (`#778D7A` — restrained secondary accent only), Warm Beige (`#D4C4A8` — primary highlights/CTAs), Ivory (`#F4F1DE`).  
**Protected Backend Boundaries:** `src/lib/{ai,verification,security,validation,supabase,export}/**`, `src/app/api/**`, `src/app/auth/**`, `src/proxy.ts`, `supabase/migrations/**`, `next.config.ts`, `package.json`.

- [x] **Phase M1: Design Foundation, Loaders, Shell & Shared UI Primitives** — Migrate `globals.css`, `layout.tsx`, `icon.svg`, `loading.tsx`, `hackathon/loading.tsx`, `error.tsx`, `not-found.tsx`, `GlobalBackground`, `GlobalPageTransition`, `NavigationLoader`, `AppShell`, `ReqwiseLogo`, `ui/*`, and React Bits visual wrappers.
- [x] **Phase M2: Public Pages & Client Clarification Portal** — Migrate `/`, `/how-to-use`, `/privacy`, `/hackathon`, `/clarify/[token]`, `SiteHeader`, `SiteFooter`, and all landing/hackathon/clarify components.
- [x] **Phase M3: Authentication Suite** — Migrate `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/auth/confirm`, `AuthFormShell`, and all auth forms.
- [x] **Phase M4: Authenticated Dashboard & Settings** — Migrate `/dashboard` (`DashboardClient`) and `/settings` (`SettingsClient`).
- [x] **Phase M5: Core Requirement Workspace** — Migrate `/workspace/new`, `/workspace/[id]`, and all 15 workspace components (`AnalysisWorkspace`, `RequirementsPanel`, `BriefEditor`, `DeliverablesChecklist`, `ClientQuestions`, `ClientClarificationsPanel`, `ClarificationSessionInbox`, `OriginalRequestViewer`, `WorkspaceActions`, etc.).
- [x] **Phase M6: Static Color Audit, Build/Test Gates & Multi-Viewport Inspection** — Confirmed 0 unexpected hexes and 0 Tailwind named emerald/green/sky utilities across `src/`, passed `typecheck`, `lint` (`0` errors), `86/86` Vitest unit tests, `28`-route `next build`, `11/11` Playwright E2E (`phase4-ui`, `workspace`, `phase5-security`), and `55/55` route/viewport checks (`1920x1080`, `1440x900`, `1024x768`, `768x1024`, `375x812`) with `0` overflows and `0` runtime errors.

| Migration Phase | Status | Completed |
|-----------------|--------|-----------|
| M1. Design Foundation & Primitives | Complete | 2026-12-17 |
| M2. Public Pages & Clarify Portal | Complete | 2026-12-17 |
| M3. Authentication Suite | Complete | 2026-12-17 |
| M4. Dashboard & Settings | Complete | 2026-12-17 |
| M5. Requirement Workspace | Complete | 2026-12-17 |
| M6. Audit, Gates & Responsive QA | Complete | 2026-12-17 |
