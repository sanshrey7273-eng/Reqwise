# Technology Stack (`STACK.md`)

**Framework & Runtime:**
- Next.js 16.5.1 (App Router, Turbopack, `cacheComponents`, `partialPrefetching`, `src/proxy.ts`)
- React 19.3.1 & TypeScript 5 (`strict: true`)

**Styling & Motion:**
- Tailwind CSS v4 (`@tailwindcss/turbopack`, `@import "tailwindcss";`, `@theme inline` tokens in `src/app/globals.css`)
- Self-hosted Google Fonts via `next/font/google`: `Changa One`, `Libre Baskerville`, `Inter`, `JetBrains Mono`
- `lucide-react` icons, `motion` (Framer Motion v12 with `<MotionConfig reducedMotion="user">`), `gsap`, and React Bits components (`LightRays`, `SpotlightCard`, `BlurText`, `GlareHover`, `CountUp`, `ScrollFloat`, `ScrollReveal`, `TrueFocus`, `FuzzyText`)

**Backend, AI, Validation & Export (Preserved Untouched During Visual Migration):**
- Google Gemini (`@google/genai`) structured extraction + deterministic TypeScript evidence verification (`src/lib/ai/`, `src/lib/verification/`)
- Zod v4 schemas (`src/lib/validation/`)
- Supabase Auth & PostgreSQL with RLS + SSR (`@supabase/supabase-js`, `@supabase/ssr`)
- ExcelJS (`exceljs@4.4.0`) server-side 5-sheet `.xlsx` generation (`src/lib/export/excel-workbook.ts`)

**Quality & Testing:**
- Vitest (`npm run test`), Playwright (`npm run test:e2e`), ESLint (`npm run lint`), TypeScript (`npm run typecheck`)
