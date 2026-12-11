# Reqwise

## What This Is

Reqwise ("Turn Vague Requests Into Clear Requirements." / "Not Just AI. Verified Requirements.") is an AI-powered project requirement analysis SaaS platform built by team **Deploy_or_Die** for CodersInPune Hackathon 2026 (BriefReady Problem Statement, Round 2 — The Build). It turns informal client chat or email requests into evidence-backed, editable project briefs, deliverables checklists, and prioritised clarification questions alongside the untouched original request.

## Core Value

Separate explicitly **Confirmed** requirements from **Unclear** wording and **Missing** decisions without converting assumptions into facts, backing every confirmed or unclear item with verified quotes from the original request.

## Requirements

### Validated

(None yet — Phase 0 initialization only)

### Active

- [ ] Phase 1: Google Gemini Flash structured analysis pipeline (`POST /api/analyze`) + deterministic TypeScript evidence verification engine
- [ ] Phase 2: Core functional guest workspace (`/workspace/new`) with original request viewer, evidence highlighting, 4 functional tabs, editable brief, deliverables checklist, client questions, and copy workflows
- [ ] Phase 3: Supabase PostgreSQL persistence, Row Level Security (RLS), Supabase Auth, and authenticated dashboard (`/dashboard`, `/workspace/[id]`, `/settings`)
- [ ] Phase 4: Premium black-and-green SaaS UI/UX (Pinterest reference direction, React Bits, Motion) and mandatory `/how-to-use` guide + `/privacy`
- [ ] Phase 5: Dedicated security hardening (server-side secrets, RLS verification across two accounts, persistent rate limiting, security headers, privacy safeguards)
- [ ] Phase 6: Comprehensive testing & QA (Vitest unit tests, Gemini/Supabase integration tests, Playwright E2E, WCAG 2.2 AA & responsive checks)
- [ ] Phase 7: Production deployment to Vercel with verified live URL and Supabase production redirects
- [ ] Phase 8: Final documentation (`README.md`, editable Draw.io diagrams, change log, test evidence, disclosures)
- [ ] Phase 9: Round 2 submission PDF (requires separate explicit approval)

### Out of Scope (Reserved for Round 3 / Post-Event)

- Interactive Client Clarification Engine (answering generated questions to update unresolved requirements) — reserved for Round 3 Commitment 1
- Advanced Evidence & Conflict Detection evaluated on 30+ labelled requests — reserved for Round 3 Commitment 2
- Explainable Project Readiness Report & downloadable client-ready report — reserved for Round 3 Commitment 3
- Multi-input formats (PDF/DOCX), reusable templates, RAG, vector databases, autonomous multi-agent loops, microservices — explicitly excluded

## Context

- **Primary Users:** Freelancers, independent developers, small development teams, project managers, software agencies.
- **Team Deploy_or_Die:**
  - Samyak Gedam — Backend, AI Pipeline & Verification Lead
  - Sanshrey Sanagar — Frontend UI, Editor & Output Experience Lead
  - Sanchita Sahare — Product Research & Requirements Analyst
  - Vaishnavi Sandbhor — UX Research & Quality Assurance Lead
- **Repository:** `https://github.com/sanshrey7273-eng/Reqwise` (`main`, `develop`, feature branches)

## Constraints

- **Execution Discipline:** Strictly phase-by-phase; each phase requires explicit user approval before starting the next.
- **Tech Stack:** Next.js App Router, React, TypeScript (strict), Tailwind CSS, shadcn/ui, Lucide React, React Bits, Motion, Zod, `@google/genai` (Gemini Flash), Supabase PostgreSQL & Auth (`@supabase/supabase-js`, `@supabase/ssr`), Vitest, Playwright, Vercel.
- **Honesty & Verification:** Never fabricate test counts, evidence quotes, or unverified claims; never convert assumptions into confirmed requirements; mark unresolved fields `"To be confirmed"`.
- **Security & Privacy:** Never commit secrets, `.env.local`, private reference PDFs, or participant contact details to the public repository.

## Key Decisions

See `.planning/DECISIONS.md` for full architectural and security decisions log.

---
*Last updated: 2026-12-12 after Phase 0 initialization*
