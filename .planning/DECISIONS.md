# Architectural & Engineering Decisions

## Phase 0 — Project Initialization

| ID | Decision | Rationale | Status |
|----|----------|-----------|--------|
| DEC-001 | Initialize unified Next.js App Router (`src/` dir, TypeScript `strict: true`, Tailwind CSS v4, ESLint) | Keeps frontend and backend Route Handlers in one type-safe codebase deployable to Vercel. | Active |
| DEC-002 | Use npm (`package-lock.json`) as the single package manager | Node v26.2.0 and npm 11.13.0 are available natively in the environment. | Active |
| DEC-003 | Enforce strict secret and private document exclusions in `.gitignore` (`!.env.example`, private PDFs, test artifacts) | Prevents accidental publication of API keys, `.env.local`, or private submission PDFs to the public GitHub repository. | Active |
| DEC-004 | Reserve `main` for verified production code and `develop` for active development (after initial commit & approval) | Matches Section 5 branch strategy while keeping initial clean history on `main`. | Active |
| DEC-005 | Enforce Gravitas engineering discipline (`Inspect -> Plan -> Implement -> Test -> Verify`) and GSD `.planning/` tracking | Ensures verifiable, evidence-backed progress across all 10 phases. | Active |
