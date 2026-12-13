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
- [ ] **Phase 5: Security Hardening** - Blocked on `.env.local` `SUPABASE_SECRET_KEY`: security code, `12 RPM / 400 RPD / 200k TPM / 4 concurrent` quotas, migration permission verification, CSP/headers, RLS re-check, and all automated tests complete; `.env.local` `SUPABASE_SECRET_KEY` holds `sb_publishable_...`, blocking live distributed rate-limit HTTP tests
- [ ] **Phase 6: Complete Testing and Quality Assurance** - Run Vitest unit suite, real Gemini/Supabase integration tests, Playwright E2E, WCAG 2.2 AA and multi-viewport visual verification
- [ ] **Phase 7: Production Deployment** - Audit repo, deploy unified Next.js app to Vercel, configure production env vars & Supabase URLs, verify live site
- [ ] **Phase 8: Final Documentation** - Author `README.md`, API/architecture/security docs, and genuine editable Draw.io diagrams (`docs/*.drawio`)
- [ ] **Phase 9: Round 2 Submission PDF** - Compile verified 6–7 page Round 2 submission PDF upon separate explicit approval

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
| 5. Security Hardening | Blocked (`.env.local` `SUPABASE_SECRET_KEY` is `sb_publishable_...`) | - |
| 6. Complete Testing and Quality Assurance | Not started | - |
| 7. Production Deployment | Not started | - |
| 8. Final Documentation | Not started | - |
| 9. Round 2 Submission PDF | Not started | - |
