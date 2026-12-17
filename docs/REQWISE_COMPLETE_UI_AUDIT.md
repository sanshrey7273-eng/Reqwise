# Reqwise — Complete Read-Only UI, Architecture & Integration Audit

> **Audit Scope:** Strictly read-only inspection of the existing Reqwise codebase (`package.json`, `src/`, `supabase/migrations/`, and configuration files). No application code, styles, schemas, or environment configurations were altered.

---

## 1. Project Overview

**Reqwise** (`reqwise@0.1.0`) is a Next.js App Router web application that converts informal, unstructured client project messages (chats, emails, rough briefs) into structured, evidence-verified project specifications.

Its core product guarantee is **evidence grounding**:
1. Google Gemini (`@google/genai`) extracts requirements, deliverables, and clarification questions as constrained JSON.
2. A deterministic TypeScript verification pipeline validates every `confirmed` and `unclear` requirement against exact character offsets (`evidenceStart` / `evidenceEnd`) in the untouched `originalRequest`, detects vague wording and domain-specific missing decisions, and prevents unstated assumptions from entering the project brief or deliverables checklist (leaving unresolved fields marked `"To be confirmed"`).
3. Users can inspect source-highlighted quotes, edit the 11-section Project Brief, manage the Deliverables Checklist, customize Client Clarification Questions, copy formatted text, or export a protected 5-sheet `.xlsx` clarification workbook (`POST /api/export/excel`).
4. Guests can run analyses ephemerally in browser React state on `/workspace/new`; authenticated users (via Supabase Auth) can persist projects to PostgreSQL with Row Level Security (RLS) and manage them from `/dashboard` and `/workspace/[id]`.

---

## 2. Complete Page & Route Inventory

Verified directly from `src/app/` (`11` page routes, `2` auth route handlers, `5` API route files / `9` HTTP handlers).  
**Special App Router UI files:** No `loading.tsx`, `error.tsx`, `global-error.tsx`, or `not-found.tsx` files exist in `src/app/`. Loading states are handled inline via React `<Suspense>` fallbacks in page Server Components and component-level spinner states.

### 2.1 Application Pages (`11` Pages)

| # | Page Name | Route / URL | File Path | Main Purpose | Major Sections | Components Used | Access | Implementation Status |
|---|---|---|---|---|---|---|---|---|
| 1 | **Landing Page** | `/` | `src/app/page.tsx` | Marketing & product overview | Sticky Header, Hero + `ProductPreview`, Principle Strip, `FeatureBento`, Problem & Solution comparison, 5-Step Workflow, Target Users (4 cards), Emerald CTA, Footer | `SiteHeader`, `BlurText`, `ProductPreview`, `FeatureBento`, `MotionReveal`, `SiteFooter`, `ReqwiseLogo` | Public (auth-aware header) | **Fully Implemented** |
| 2 | **How to Use Guide** | `/how-to-use` | `src/app/how-to-use/page.tsx` | Onboarding guide & zero-quota interactive sample demo | Header, Intro, Action Bar, 6-Step Walkthrough, Classification Reference, Illustrative Example, Toggleable Sample Explorer, AI Limitations, Footer | `SiteHeader`, `HowToUseClient`, `OriginalRequestViewer`, `RequirementsPanel`, `BriefEditor`, `DeliverablesChecklist`, `ClientQuestions`, `SiteFooter` | Public (auth-aware header) | **Fully Implemented** *(note: sample explorer mutation/copy callbacks are static no-ops)* |
| 3 | **Privacy & Data Handling** | `/privacy` | `src/app/privacy/page.tsx` | Transparent disclosure of AI processing, guest memory, storage, Excel export, and rate limiting | Header, Intro, Sensitive Data Warning Banner, 6 Disclosure Cards (2-col grid), Footer | `SiteHeader`, `SiteFooter` | Public (auth-aware header) | **Fully Implemented** |
| 4 | **Sign In** | `/login` | `src/app/login/page.tsx` | Email/password login with `?next=` redirect support and `?error=` banner | `AuthFormShell` (left showcase + mobile header + centered form card), `LoginForm` | `AuthFormShell`, `LoginForm` (`Suspense`), `ReqwiseLogo` | Public (authenticated users redirected by `src/proxy.ts`) | **Fully Implemented** |
| 5 | **Sign Up** | `/signup` | `src/app/signup/page.tsx` | New account registration with email verification notice | `AuthFormShell`, `SignupForm` | `AuthFormShell`, `SignupForm`, `ReqwiseLogo` | Public (authenticated users redirected by `src/proxy.ts`) | **Fully Implemented** |
| 6 | **Forgot Password** | `/forgot-password` | `src/app/forgot-password/page.tsx` | Request Supabase password recovery email | `AuthFormShell`, `ForgotPasswordForm` | `AuthFormShell`, `ForgotPasswordForm`, `ReqwiseLogo` | Public | **Fully Implemented** |
| 7 | **Reset Password** | `/reset-password` | `src/app/reset-password/page.tsx` | Set new password after recovery link verification | `AuthFormShell`, `ResetPasswordForm` (verifies active client session via `supabase.auth.getUser()`) | `AuthFormShell`, `ResetPasswordForm`, `ReqwiseLogo` | Public route; requires active recovery session in browser | **Fully Implemented** |
| 8 | **Dashboard** | `/dashboard` | `src/app/dashboard/page.tsx` | Saved project management, search, rename, delete, and stats | Persistent Sidebar (`lg+`) / Mobile Header + Drawer, Welcome Header, 3 Summary Stat Cards, Search Bar, Project Cards Grid / Empty States | `DashboardClient`, `ReqwiseLogo`, `LogoutButton` | **Authenticated** (enforced by `src/proxy.ts` + server `getVerifiedServerUser()`) | **Fully Implemented** |
| 9 | **Account Settings** | `/settings` | `src/app/settings/page.tsx` | Edit profile full name and update account password | Sticky Top Header, Page Heading, Profile Details Card, Update Password Card | `SettingsClient`, `ReqwiseLogo`, `LogoutButton` | **Authenticated** (enforced by `src/proxy.ts` + server `getVerifiedServerUser()`) | **Fully Implemented** |
| 10 | **New Analysis Workspace** | `/workspace/new` *(supports `?example=clothing`)* | `src/app/workspace/new/page.tsx` | Primary guest & authenticated workspace to paste/select a request, run Gemini analysis, inspect evidence, edit outputs, export Excel, or save | Workspace Header, `WorkspaceActions` bar (+ Guest Save / Clipboard modals), `WorkspaceGuide`, `RequestInput` (collapsible post-analysis), Split-Pane Results (`OriginalRequestViewer` + `RequirementSummary` + 4 Tabs) | `AnalysisWorkspace`, `ReqwiseLogo`, `LogoutButton`, `WorkspaceActions`, `WorkspaceGuide`, `RequestInput`, `OriginalRequestViewer`, `EvidenceHighlight`, `RequirementSummary`, `RequirementsPanel`, `BriefEditor`, `DeliverablesChecklist`, `ClientQuestions` | Public (guest mode supported; auth-aware header & Save action) | **Fully Implemented** |
| 11 | **Saved Project Workspace** | `/workspace/[id]` | `src/app/workspace/[id]/page.tsx` | Reopen, edit, export, and re-save a persisted project from Supabase without re-running Gemini | Same as `/workspace/new` in `mode="saved"`, replacing `RequestInput` with an editable `Saved Project Title` bar; also includes inline `Project Not Found` / `Access Denied` fallback views | `AnalysisWorkspace` (`mode="saved"`) and its workspace child components | **Authenticated + Owner RLS** (enforced by `src/proxy.ts`, server `getVerifiedServerUser()`, UUID check, and Supabase RLS) | **Fully Implemented** |

### 2.2 Auth Callback Route Handlers (`2` Route Handlers)

| Route | File Path | Method | Purpose |
|---|---|---|---|
| `/auth/callback` | `src/app/auth/callback/route.ts` | `GET` | Exchanges Supabase PKCE `code` via `supabase.auth.exchangeCodeForSession(code)` and redirects to sanitized `?next=` (default `/dashboard`) or `/login?error=...` |
| `/auth/confirm` | `src/app/auth/confirm/route.ts` | `GET` | Verifies Supabase email OTP `token_hash` + `type` (`signup`, `recovery`, `invite`, `email_change`, `email`) via `supabase.auth.verifyOtp()` and redirects to sanitized `?next=` (default `/reset-password` for `recovery`, else `/dashboard`) |

### 2.3 API Route Handlers (`5` Endpoints / `9` Method Handlers)

| Endpoint | File Path | Methods | Auth Requirement |
|---|---|---|---|
| `/api/analyze` | `src/app/api/analyze/route.ts` | `POST` | Public (guest HMAC IP key) or authenticated user |
| `/api/export/excel` | `src/app/api/export/excel/route.ts` | `POST` | Public (guest HMAC IP key) or authenticated user |
| `/api/projects` | `src/app/api/projects/route.ts` | `GET`, `POST` | Authenticated (`getVerifiedServerUser()`) |
| `/api/projects/[id]` | `src/app/api/projects/[id]/route.ts` | `GET`, `PATCH`, `DELETE` | Authenticated + RLS owner |
| `/api/profile` | `src/app/api/profile/route.ts` | `GET`, `PATCH` | Authenticated (`getVerifiedServerUser()`) |

---

## 3. Website Navigation & Page Connections

### 3.1 Navigation Surfaces

1. **Public Marketing Header (`SiteHeader` — `src/components/landing/site-header.tsx`):**
   - Used on `/`, `/how-to-use`, `/privacy`.
   - Links: Brand logo (`/`), `Home` (`/`), `Features` (`/#features`), `How to Use` (`/how-to-use`), conditional `Dashboard` (`/dashboard` when authenticated) or `Sign In` (`/login` when guest), CTA `Try Reqwise` (`/workspace/new`).
   - Mobile (`< md`): Hamburger toggle opens animated collapse drawer with the same links.
2. **Public Footer (`SiteFooter` — `src/components/landing/site-footer.tsx`):**
   - Used on `/`, `/how-to-use`, `/privacy`.
   - Links: Brand logo (`/`), `Features` (`/#features`), `How to Use` (`/how-to-use`), `Analyse a Request` (`/workspace/new`), `Privacy` (`/privacy`), external `GitHub Repository` (`https://github.com/sanshrey7273-eng/Reqwise`).
3. **Auth Shell Header & Footer (`AuthFormShell` — `src/components/auth/auth-form-shell.tsx`):**
   - Used on `/login`, `/signup`, `/forgot-password`, `/reset-password`.
   - Desktop left panel (`lg+`): `ReqwiseLogo` (`/`), `How to Use` (`/how-to-use`), `Privacy & AI Processing` (`/privacy`).
   - Top-right header: `How to Use` (mobile `< lg`), `Continue as Guest` (`/workspace/new`), plus mobile logo (`/`) and bottom guest link (`/workspace/new`).
4. **Dashboard Sidebar & Mobile Header (`DashboardClient` — `src/components/dashboard/dashboard-client.tsx`):**
   - Desktop (`lg+`): Sticky `248px` left sidebar with `ReqwiseLogo` (`/dashboard`), `New Analysis` CTA (`/workspace/new`), nav links (`Dashboard`, `How to Use`, `Settings`, `Privacy`), user summary card, and `LogoutButton` (`/login` via `window.location.assign`).
   - Mobile (`< lg`): Top bar with logo, `New Analysis` pill (`/workspace/new`), and menu toggle revealing `How to Use`, `Settings`, and `LogoutButton` *(note: `Dashboard` and `Privacy` are omitted in the mobile drawer)*.
5. **Settings Header (`SettingsClient` — `src/components/settings/settings-client.tsx`):**
   - Top bar with `ReqwiseLogo` (`/dashboard`), `How to Use` (`/how-to-use`), `Back to Dashboard` (`/dashboard`), `LogoutButton` (`/login`), plus inline `email password recovery` link (`/forgot-password`).
6. **Workspace Header (`AnalysisWorkspace` — `src/components/workspace/analysis-workspace.tsx`):**
   - Top bar with `ReqwiseLogo` (`/dashboard` if authenticated else `/`), `How to Use` (`/how-to-use`), and either:
     - Authenticated: `Dashboard` (`/dashboard`), `New Analysis` (`/workspace/new`, shown only in `mode="saved"`), `Settings` (`/settings`), `LogoutButton` (`/login`).
     - Guest: `Sign In` (`/login`), `Sign Up` (`/signup`).

### 3.2 Redirects & Middleware (`src/proxy.ts` & Route Handlers)

- **Proxy Protection (`src/proxy.ts`):**
  - Unauthenticated access to `/dashboard*`, `/settings*`, or `/workspace/[id]` (anything `/workspace/*` except `/workspace/new`) → `307` redirect to `/login?next=<encoded path+search>`.
  - Authenticated access to `/login` or `/signup` → `307` redirect to sanitized `?next=` (default `/dashboard`).
- **Server Page Guards:** `/dashboard`, `/settings`, and `/workspace/[id]` also call `getVerifiedServerUser()` and `redirect("/login?next=...")` as defense-in-depth.
- **Imperative Navigations:**
  - `LoginForm`, `SignupForm` (if session immediately active), `ResetPasswordForm` (1.2s after update), and `LogoutButton` use `window.location.assign(...)` deliberately to clear Next.js `<Activity>` client cache across the auth boundary.
  - `AnalysisWorkspace` calls `router.push('/workspace/' + res.projectId)` upon the first save of a new project (`mode="new"`).

### 3.3 Complete Page Navigation Map

```mermaid
flowchart TD
    Landing["/ (Landing Page)"] --> WorkspaceNew["/workspace/new"]
    Landing --> HowToUse["/how-to-use"]
    Landing --> Privacy["/privacy"]
    Landing --> Login["/login"]
    Landing --> Dashboard["/dashboard (if auth)"]

    HowToUse --> WorkspaceNewEx["/workspace/new?example=clothing"]
    HowToUse --> WorkspaceNew
    HowToUse --> Landing
    HowToUse --> Privacy
    HowToUse --> Login
    HowToUse --> Dashboard

    Privacy --> WorkspaceNew
    Privacy --> Dashboard
    Privacy --> Landing
    Privacy --> HowToUse

    Login --> Signup["/signup"]
    Login --> Forgot["/forgot-password"]
    Login --> WorkspaceNew
    Login -. "Sign in success" .-> Dashboard
    Login -. "Sign in with ?next" .-> SavedWorkspace["/workspace/[id]"]

    Signup --> Login
    Signup --> WorkspaceNew
    Signup -. "Email link -> /auth/callback" .-> AuthCallback["/auth/callback"]

    Forgot --> Login
    Forgot --> WorkspaceNew
    Forgot -. "Recovery link -> /auth/callback or /auth/confirm" .-> AuthConfirm["/auth/confirm"]

    AuthCallback -. "code exchange" .-> Dashboard
    AuthCallback -. "?next=/reset-password" .-> Reset["/reset-password"]
    AuthCallback -. "error" .-> Login

    AuthConfirm -. "type=recovery" .-> Reset
    AuthConfirm -. "type=signup / default" .-> Dashboard
    AuthConfirm -. "error" .-> Login

    Reset --> Forgot
    Reset -. "1.2s after update" .-> Dashboard

    Dashboard --> WorkspaceNew
    Dashboard --> SavedWorkspace
    Dashboard --> Settings["/settings"]
    Dashboard --> HowToUse
    Dashboard --> Privacy
    Dashboard -. "Logout" .-> Login

    Settings --> Dashboard
    Settings --> HowToUse
    Settings --> Forgot
    Settings -. "Logout" .-> Login

    WorkspaceNew --> HowToUse
    WorkspaceNew --> Login
    WorkspaceNew --> Signup
    WorkspaceNew --> Dashboard
    WorkspaceNew --> Settings
    WorkspaceNew -. "First Save (auth)" .-> SavedWorkspace
    WorkspaceNew -. "Guest Save modal" .-> Login
    WorkspaceNew -. "Guest Save modal" .-> Signup

    SavedWorkspace --> Dashboard
    SavedWorkspace --> WorkspaceNew
    SavedWorkspace --> Settings
    SavedWorkspace --> HowToUse
    SavedWorkspace -. "Invalid ID / Not found" .-> Dashboard
    SavedWorkspace -. "Logout" .-> Login
```

---

## 4. Complete Component Architecture

There are **28 React component files** (plus 1 static sample module `src/components/workspace/sample-requests.ts`) under `src/components/`. Zero `src/components/ui/*` shadcn primitives are installed; all cards, buttons, tabs, badges, inputs, and dialogs are built directly with Tailwind CSS + `lucide-react`.

### 4.1 Component Inventory & Responsibilities

| Category | Component | File Path | Used In | Responsibility | Key Props / State |
|---|---|---|---|---|---|
| **Shared / Brand** | `ReqwiseLogo` | `src/components/brand/reqwise-logo.tsx` | `SiteHeader`, `SiteFooter`, `AuthFormShell`, `DashboardClient`, `SettingsClient`, `AnalysisWorkspace` | Brand SVG mark + wordmark link | Props: `href`, `size` (`"sm" \| "md"`) |
| **Shared / Motion** | `BlurText` | `src/components/BlurText.tsx` | `/` (`HomePage` H1) | Word/letter blur-reveal animation (from `@react-bits`, wraps `MotionConfig reducedMotion="user"`) | Props: `as`, `text`, `trigger`, `delay`, `stepDuration`, `blur`, `distance`, etc.; State: `phase`, `focusWord` |
| **Shared / Motion** | `SpotlightCard` | `src/components/SpotlightCard.tsx` | `FeatureBento` (4 bento cards) | Pointer-tracking radial spotlight + border-glow card (`requestAnimationFrame`, respects `prefers-reduced-motion`) | Props: `spotlightColor`, `intensity`, `spotlightSize`, `theme`, etc. |
| **Shared / Motion** | `MotionReveal` | `src/components/ui/motion-reveal.tsx` | `/` (`HomePage`), `FeatureBento` | Scroll-triggered fade-up reveal (`whileInView`, `once: true`) | Props: `children`, `className`, `delay` |
| **Layout / Chrome** | `SiteHeader` | `src/components/landing/site-header.tsx` | `/`, `/how-to-use`, `/privacy` | Sticky public navbar + mobile hamburger drawer | Props: `isAuthenticated`, `currentPath`; State: `mobileOpen` |
| **Layout / Chrome** | `SiteFooter` | `src/components/landing/site-footer.tsx` | `/`, `/how-to-use`, `/privacy` | Public site footer with 5 links | None |
| **Landing** | `ProductPreview` | `src/components/landing/product-preview.tsx` | `/` (`HomePage`) | Static split-pane workspace preview mockup (Clothing Store sample) | None |
| **Landing** | `FeatureBento` | `src/components/landing/feature-bento.tsx` | `/` (`HomePage`) | 6-card asymmetric `md:grid-cols-6` bento grid showcasing Reqwise features | None |
| **Auth Layout** | `AuthFormShell` | `src/components/auth/auth-form-shell.tsx` | `/login`, `/signup`, `/forgot-password`, `/reset-password` | 2-column split auth page shell (desktop showcase left, header + card right) | Props: `title`, `subtitle`, `children` |
| **Auth Form** | `LoginForm` | `src/components/auth/login-form.tsx` | `/login` | Supabase `signInWithPassword` form, password toggle, `?error=` URL mapping | State: `email`, `password`, `showPassword`, `isLoading`, `errorMessage` |
| **Auth Form** | `SignupForm` | `src/components/auth/signup-form.tsx` | `/signup` | Supabase `signUp` form with name, min-8 password, confirmation, email sent state | State: `fullName`, `email`, `password`, `confirmPassword`, `showPassword`, `isLoading`, `errorMessage`, `verificationEmailSent` |
| **Auth Form** | `ForgotPasswordForm` | `src/components/auth/forgot-password-form.tsx` | `/forgot-password` | Supabase `resetPasswordForEmail` trigger | State: `email`, `isLoading`, `errorMessage`, `submitted` |
| **Auth Form** | `ResetPasswordForm` | `src/components/auth/reset-password-form.tsx` | `/reset-password` | Verifies recovery session on mount; updates password via `supabase.auth.updateUser` | State: `checkingSession`, `hasValidSession`, `password`, `confirmPassword`, `isLoading`, `errorMessage`, `success` |
| **Auth Action** | `LogoutButton` | `src/components/auth/logout-button.tsx` | `DashboardClient`, `SettingsClient`, `AnalysisWorkspace` | Calls `supabase.auth.signOut()` and redirects to `/login` | Props: `className`; State: `isSigningOut` |
| **Page Client** | `HowToUseClient` | `src/components/how-to-use/how-to-use-client.tsx` | `/how-to-use` | 6-step guide, classification cards, static sample explorer using real workspace panels | State: `showSampleExplorer`, `activeTab`, `selectedReqId` |
| **Page Client** | `DashboardClient` | `src/components/dashboard/dashboard-client.tsx` | `/dashboard` | Sidebar + mobile nav, stats cards, client-side project search, inline rename & delete | Props: `fullName`, `email`, `initialProjects`, `initialError`; State: `projects`, `searchQuery`, `renamingId`, `renameValue`, `busyId`, `confirmDeleteId`, `mobileNavOpen`, `actionError` |
| **Page Client** | `SettingsClient` | `src/components/settings/settings-client.tsx` | `/settings` | Header + Profile form (`PATCH /api/profile`) + Password update form (`supabase.auth.updateUser`) | Props: `initialFullName`, `email`, `createdAt`; State for both forms |
| **Workspace Root** | `AnalysisWorkspace` | `src/components/workspace/analysis-workspace.tsx` | `/workspace/new`, `/workspace/[id]` | Orchestrates entire workspace state, header, API calls (`analyze`, `save`, `export`), clipboard fallback, tabs, split-pane refs | Props: `mode`, `isAuthenticated`, `initialProjectId`, `initialSession`, `initialExample`; owns `session`, `projectId`, `dirtySinceSave`, `activeTab`, `selectedRequirementId`, etc. |
| **Workspace** | `WorkspaceActions` | `src/components/workspace/workspace-actions.tsx` | `AnalysisWorkspace` | Status bar + `Save Project`/`Save Changes`, `Export Excel`, `Copy All Output`, `New Analysis` confirm, Guest Save modal, Clipboard Fallback modal | Props: statuses, handlers; State: `confirmingNew`, `showGuestSavePrompt` |
| **Workspace** | `WorkspaceGuide` | `src/components/workspace/workspace-guide.tsx` | `AnalysisWorkspace` | Dismissible 6-step onboarding banner | Props: `isOpen`, `onDismiss`, `onReopen` |
| **Workspace Form** | `RequestInput` | `src/components/workspace/request-input.tsx` | `AnalysisWorkspace` (`mode="new"`) | Sample request dropdown, title input, 8,000-char counter textarea, privacy notice, rotating loading status, error/retry banner | Props: `projectTitle`, `requestText`, `isLoading`, `errorMessage`, `retryAfterSeconds`, etc.; State: `selectedSampleId`, `loadingMessageIndex`, `touched` |
| **Workspace View** | `OriginalRequestViewer` | `src/components/workspace/original-request-viewer.tsx` | `AnalysisWorkspace`, `HowToUseClient` | Renders untouched original text split into interactive `EvidenceHighlight` spans, auto-scrolls to selected requirement | Props: `originalRequest`, `requirements`, `selectedRequirementId`, `copiedKey`, `onSelectRequirement`, `onCopyOriginal` |
| **Workspace Atom** | `EvidenceHighlight` | `src/components/workspace/evidence-highlight.tsx` | `OriginalRequestViewer` | Renders plain span or clickable `<button>` highlight for confirmed/unclear evidence spans | Props: `segment`, `onSelectRequirement`, `registerSegmentRef` |
| **Workspace View** | `RequirementSummary` | `src/components/workspace/requirement-summary.tsx` | `AnalysisWorkspace` | Displays title, summary, 3 count tiles (`Confirmed`, `Unclear`, `Missing`), and `analysisWarnings` alert box | Props: `projectTitle`, `projectSummary`, `summaryCounts`, `analysisWarnings` |
| **Workspace Tab** | `RequirementsPanel` | `src/components/workspace/requirements-panel.tsx` | `AnalysisWorkspace`, `HowToUseClient` | Status filter pills (`All`, `Confirmed`, `Unclear`, `Missing`) + list of requirement cards with verification badges, exclusion tags, clickable quote locator, and `Copy Quote` | Props: `requirements`, `selectedRequirementId`, `copiedKey`, `onSelectEvidence`, `onCopyQuote`; State: `filter` |
| **Workspace Tab** | `BriefEditor` | `src/components/workspace/brief-editor.tsx` | `AnalysisWorkspace`, `HowToUseClient` | 11-field editable Project Brief form with status badges (`Edited by you`, `To be confirmed`, `Extracted from request`), reset confirmation, copy brief | Props: `draft`, `editedFields`, `copiedKey`, `onUpdateField`, `onResetBrief`, `onCopyBrief`; State: `confirmingReset` |
| **Workspace Tab** | `DeliverablesChecklist` | `src/components/workspace/deliverables-checklist.tsx` | `AnalysisWorkspace`, `HowToUseClient` | Completion summary, add manual deliverable form, checkbox toggles, inline rename, delete, source requirement jump link, copy checklist | Props: `deliverables`, `requirements`, `copiedKey`, etc.; State: `newItemTitle`, `editingId`, `editingTitle` |
| **Workspace Tab** | `ClientQuestions` | `src/components/workspace/client-questions.tsx` | `AnalysisWorkspace`, `HowToUseClient` | Manual question form with priority selector, grouped `HIGH`/`MEDIUM`/`LOW` lists, inline edit, manual-only delete, per-question & copy-all buttons | Props: `questions`, `requirements`, `copiedKey`, etc.; State: `editingId`, `editingText`, `manualQuestion`, `manualPriority` |

### 4.2 Duplication & Reuse Opportunities (Observed)

1. **Duplicate Headers Across App Pages:** `SiteHeader`, `AuthFormShell` header, `DashboardClient` sidebar/mobile header, `SettingsClient` header, and `AnalysisWorkspace` header each implement separate `<header>` / `<nav>` markup and pill link styles.
2. **Duplicate 3-Card Summary Stat Strip:** `ProductPreview` (`src/components/landing/product-preview.tsx`), `DashboardClient` (`src/components/dashboard/dashboard-client.tsx`), and `RequirementSummary` (`src/components/workspace/requirement-summary.tsx`) each hand-code a 3-column stat card grid with slightly different border radii and background colors.
3. **Duplicate Inline Alert / Status Banners & Form Inputs:** Error (`#EF6464`) and success (`#16D364`) banners, `<input>` styles, and primary green buttons are repeated inline across `LoginForm`, `SignupForm`, `ForgotPasswordForm`, `ResetPasswordForm`, `SettingsClient`, `RequestInput`, `DashboardClient`, and `WorkspaceActions`. `src/lib/utils.ts` (`cn()`) exists per `components.json` but is unused across the entire codebase.
4. **Duplicate Modals in `WorkspaceActions`:** Both the Guest Save Prompt and Clipboard Fallback dialogs implement raw `fixed inset-0 z-50` overlays independently (no shared modal primitive, no Escape key handler or focus trap).

---

## 5. Visual Design System Audit

### 5.1 CSS Variables & Theme Tokens (`src/app/globals.css`)

Defined in `:root` in `src/app/globals.css` (dark-only UI; `html { color-scheme: dark; scroll-behavior: smooth; }`):

| Token | Value | Usage in Code |
|---|---|---|
| `--bg-primary` | `#080909` | Page canvas background (applied directly via hex `bg-[#080909]`) |
| `--bg-secondary` | `#0E1010` | Secondary containers, headers, sidebars, workspace panels (`bg-[#0E1010]`) |
| `--surface` | `#141616` | Elevated cards, inputs, secondary buttons, inner boxes (`bg-[#141616]`) |
| `--surface-elevated` | `#1B1E1C` | Hover states and selected requirement card (`bg-[#1B1E1C]`) |
| `--green-primary` | `#16D364` | Primary brand CTA, active tabs, confirmed status, focus borders |
| `--green-deep` | `#075C32` | Deep emerald fills for secondary CTAs, active nav pills, gradients |
| `--green-hover` | `#12B956` | Primary button hover state |
| `--text-primary` | `#F4F4F5` | Headings, body highlights, primary controls |
| `--text-secondary` | `#A1A1AA` | Descriptions, labels, secondary nav links |
| `--text-muted` | `#71717A` | Hints, timestamps, character counts, placeholders |
| `--border-subtle` | `#272B29` | 1px card, input, and divider borders |
| `--status-confirmed` | `#16D364` | Confirmed badges, borders, evidence highlights |
| `--status-unclear` | `#F5B942` | Unclear badges, warnings, `"To be confirmed"` tags, manual badges |
| `--status-missing` | `#EF6464` | Missing badges, exclusions tags, error alerts, HIGH priority, delete CTAs |

*Note:* Components hardcode the hex values directly (e.g., `bg-[#080909]`, `border-[#272B29]`) rather than referencing `var(--bg-primary)` in CSS/Tailwind classes.

### 5.2 Custom CSS Utility Backgrounds (`src/app/globals.css`)

- `.reqwise-grid-bg`: `56px × 56px` subtle `rgba(255, 255, 255, 0.038)` 1px architectural grid (used in landing Hero and `AuthFormShell` aside).
- `.reqwise-emerald-card`: `#075C32` base with 135° emerald gradient overlay + `44px × 44px` `rgba(255, 255, 255, 0.07)` grid lines (used in `FeatureBento` cards 1 & 6 and landing final CTA).

### 5.3 Typography (`src/app/layout.tsx`)

- **Font Families:** `Geist` (`--font-geist-sans`) and `Geist_Mono` (`--font-geist-mono`) via `next/font/google`, mapped to `@theme inline` `--font-sans` and `--font-mono`.
- **Scale & Weights Used:**
  - Hero H1: `text-4xl sm:text-5xl lg:text-[56px] lg:leading-[1.08] font-semibold tracking-tight`
  - Section H2: `text-3xl sm:text-4xl font-semibold tracking-tight`
  - App Page H1: `text-xl sm:text-2xl font-semibold tracking-tight`
  - Card/Panel Headings: `text-sm` to `text-lg font-semibold`
  - Body / Inputs: `text-xs` (`12px`) to `text-sm` (`14px`) / `text-base` (`16px`), `leading-relaxed` or `leading-7` (request viewer)
  - Micro Labels / Badges / Monospace Offsets: `text-[10px]`, `text-[11px]`, `font-mono`

### 5.4 Spacing, Radii, Shadows & Surfaces

- **Container Max-Widths:** `max-w-7xl` (Workspace), `max-w-6xl` (Landing, How to Use, Dashboard), `max-w-5xl` (Settings header, ProductPreview), `max-w-4xl` (Privacy), `max-w-2xl` (Settings main), `max-w-md` (Auth card).
- **Border Radius:**
  - Marketing cards & sections: `rounded-2xl`, `rounded-3xl` (final CTA)
  - App panels & cards: `rounded-xl`, `rounded-2xl` (Dashboard stats, Settings profile)
  - Inputs, buttons, tabs, alert boxes: `rounded-lg`, `rounded-md`
  - Primary marketing/header CTAs & filter/nav pills: `rounded-full`
  - Inline evidence marks: `rounded-xs`
- **Shadows:**
  - `ProductPreview`: `shadow-[0_32px_80px_-24px_rgba(0,0,0,0.85)]`
  - `SpotlightCard` (dark): `0 24px 48px -24px rgba(0, 0, 0, 0.7)`
  - `AuthFormShell` / Modals: `shadow-xl shadow-black/30` / `shadow-xl`
  - Primary emerald buttons: `shadow-lg shadow-[#16D364]/15`
- **Button Variants (in-place classes):**
  - **Primary Solid Emerald:** `bg-[#16D364] text-[#080909] font-semibold hover:bg-[#12B956]` (pill on marketing/dashboard, `rounded-lg` on auth/forms/tabs)
  - **Emerald Tinted Secondary:** `border border-[#16D364]/60 bg-[#075C32]/40 text-[#F4F4F5] hover:bg-[#075C32]/70`
  - **Neutral Surface Secondary:** `border border-[#272B29] bg-[#141616] text-[#F4F4F5]` or `text-[#A1A1AA]`
  - **Destructive:** `bg-[#EF6464] text-[#080909]` (confirm delete) or `hover:border-[#EF6464]/50 hover:text-[#EF6464]`
- **Inputs & Textareas:** `rounded-lg border border-[#272B29] bg-[#141616]` (or `bg-[#0E1010]` inside `#141616` panels) with `focus:border-[#16D364] focus:outline-none`.
- **Icons:** `lucide-react` (`1.90.0`) exclusively across all pages + custom inline SVG logo (`ReqwiseLogo`, `icon.svg`).
- **Animations & Transitions:**
  - `motion` (`12.43.0`) used in `BlurText` (word blur/spring), `MotionReveal` (viewport fade-up), and `SiteHeader` (mobile drawer `AnimatePresence`).
  - `SpotlightCard` uses custom `requestAnimationFrame` pointer-tracking radial gradient + `color-mix` falloff.
  - Standard CSS `transition-colors` on buttons/links/cards; `animate-spin` on `Loader2`.
- **Responsive Breakpoints:** Standard Tailwind v4 breakpoints `sm:` (`640px`), `md:` (`768px`), `lg:` (`1024px`), `xl:` (`1280px`).

---

## 6. Individual Page UI Breakdown

### 6.1 Landing Page (`/`) — `src/app/page.tsx`
- **Layout & Chrome:** Single vertical flow inside `min-h-screen flex-col`; sticky `SiteHeader` + `<main>` + `SiteFooter`.
- **Sections (Top to Bottom):**
  1. **Hero:** Centered `max-w-3xl` copy over masked `.reqwise-grid-bg` + radial emerald blur glow; pill badge, `BlurText` H1, subtitle, 2 CTAs (`Analyse a Request`, `How to Use`), followed by `ProductPreview` (`max-w-5xl` mocked window showing `lg:grid-cols-12` split pane).
  2. **Principle Strip:** `grid-cols-2 sm:grid-cols-4` guarantee bar on `#0E1010/70`.
  3. **Feature Bento (`FeatureBento`):** `md:grid-cols-6` asymmetric bento (`4 + 2`, `2 + 2 + 2`, `6` spans) mixing 2 `.reqwise-emerald-card` blocks with 4 `SpotlightCard` tiles.
  4. **Problem & Solution:** `lg:grid-cols-2` comparison cards (`Before Reqwise` vs `With Reqwise`).
  5. **How It Works:** `sm:grid-cols-2 lg:grid-cols-5` ordered list of 5 step cards.
  6. **Target Users:** `sm:grid-cols-2 lg:grid-cols-4` persona cards with emerald icon boxes.
  7. **Final CTA:** Rounded-3xl `.reqwise-emerald-card` banner with 2 CTAs + `SiteFooter`.
- **Visual Relationship:** Sets the emerald/obsidian/bento visual language; `ProductPreview` previews the split-pane workspace on `/workspace/new`.

### 6.2 How to Use Page (`/how-to-use`) — `src/app/how-to-use/page.tsx`
- **Layout:** `SiteHeader` + `max-w-6xl` main + `SiteFooter`.
- **Sections (Top to Bottom):** Page heading → 3-button Action Bar (`Try This Example` -> `?example=clothing`, `Analyse My Own Request`, `Explore Sample Output` toggle) → 6-Step Grid (`md:grid-cols-2 lg:grid-cols-3`) → 3-Card Classification Reference (`md:grid-cols-3`) → Illustrative Request Walkthrough (`blockquote` + 3-col breakdown) → Conditional Interactive Sample Workspace (`lg:grid-cols-12` with `OriginalRequestViewer` + 4 workspace tabs using `ILLUSTRATIVE_SAMPLE_ANALYSIS`) → Limitations Warning Box.
- **Mobile Behavior:** Single-column stacking; action buttons wrap cleanly.

### 6.3 Privacy & Data Handling Page (`/privacy`) — `src/app/privacy/page.tsx`
- **Layout:** `SiteHeader` + `max-w-4xl` main + `SiteFooter`.
- **Sections:** Heading → Amber `ShieldAlert` warning banner → `md:grid-cols-2` grid of 6 numbered policy cards (Gemini, Guest Mode, Authenticated Storage, Deletion, Excel Exports, Rate Limiting).

### 6.4 Auth Pages (`/login`, `/signup`, `/forgot-password`, `/reset-password`)
- **Shared Layout (`AuthFormShell`):** `lg:grid-cols-2` full-height split.
  - **Left (`hidden lg:flex`):** Branding panel with grid background, emerald blurs, `ReqwiseLogo`, `How to Use` pill, value proposition, 3 feature highlights, and `Privacy` link.
  - **Right:** Minimal top bar (`Continue as Guest`, plus mobile logo & `How to Use` on `< lg`), centered `max-w-md` card (`#0E1010`) containing the form.
- **Forms:**
  - `LoginForm`: Email, Password + show/hide toggle, `Forgot password?` link, `Sign In` submit, links to `/signup` and `/workspace/new`.
  - `SignupForm`: Full Name, Email, Password + toggle, Confirm Password, `Create Account` submit; switches to confirmation card on email verification pending.
  - `ForgotPasswordForm`: Email input + `Send Reset Link` submit; switches to status confirmation card.
  - `ResetPasswordForm`: Mounts with loading check (`getUser()`) → shows invalid-session fallback card with link to `/forgot-password`, or New/Confirm Password form (no eye toggle) → success banner + auto-redirect.

### 6.5 Dashboard Page (`/dashboard`) — `src/app/dashboard/page.tsx` + `DashboardClient`
- **Layout:** Desktop `lg:grid lg:grid-cols-[248px_1fr]`; persistent `h-screen` sticky left sidebar (`#0E1010`), replaced by top header + collapsible nav drawer below `lg`.
- **Main Content (`max-w-6xl`, Top to Bottom):**
  1. Welcome greeting (`fullName || email`) + desktop `Analyse New Request` pill.
  2. 3-card database stats strip (`sm:grid-cols-3`: Saved Projects, Confirmed Requirements, Open Items).
  3. Optional error alert banner.
  4. Search bar (`sm:max-w-sm`) + `"Showing X of Y projects"` counter.
  5. Project grid (`md:grid-cols-2`): Each card shows title/updated date (or inline rename input + Save/Cancel), 3-col counts (`Confirmed`, `Unclear`, `Missing`), and footer with `Rename`, `Delete` (switches card footer to inline `Confirm Delete` / `Cancel`), and `Open Project` link (`/workspace/[id]`). Also renders empty state (`No saved projects yet`) and zero-match search state.

### 6.6 Settings Page (`/settings`) — `src/app/settings/page.tsx` + `SettingsClient`
- **Layout:** Sticky `max-w-5xl` top header + centered `max-w-2xl` single-column main.
- **Sections:** Page heading → `Profile Details` card (Full Name input, read-only Email input, Account Created date, `Save Profile` button) → `Update Password` card (link to `/forgot-password`, New Password + Confirm Password inputs without eye toggles, `Update Password` button).

### 6.7 Analysis Workspace (`/workspace/new` & `/workspace/[id]`) — `AnalysisWorkspace`
- **Layout:** Full-width sticky header (`max-w-7xl`) + `max-w-7xl` main container.
- **Sections (Top to Bottom):**
  1. Intro heading (only in `mode="new"` when no session is active; includes loaded example badge if `?example=clothing`).
  2. `WorkspaceActions` bar: Guest vs Authenticated workspace badge + unsaved indicator; when `session` exists, displays `Save Project`/`Save Changes`, `Export Excel`, `Copy All Output`, and (in `mode="new"`) `New Analysis` with inline discard confirmation. Also hosts `showGuestSavePrompt` modal and `clipboardFallback` modal.
  3. In `mode="saved"`: Editable `Saved Project Title` input card.
  4. `WorkspaceGuide`: Collapsible 6-step grid (default open in `mode="new"`, dismissed in `mode="saved"`).
  5. `RequestInput` (`mode="new"` only): Collapses into a summary bar once an analysis completes; contains sample selector, optional title, 8,000-char textarea, AI/Guest privacy notice, error/retry banner, rotating loading status, `Clear Input`, and `Analyse Request`.
  6. **Results Area (when `session` is present):**
     - Mobile jump bar (`lg:hidden`): `Original Request` / `Analysis Results` smooth-scroll buttons.
     - Desktop Split Pane (`lg:grid-cols-12`):
       - **Left (`lg:col-span-5 lg:sticky lg:top-4`):** `OriginalRequestViewer` (copy button, 3-item legend, `max-h-[420px]` scrollable untouched request with clickable `EvidenceHighlight` spans, selected requirement footer).
       - **Right (`lg:col-span-7`):** Results panel (`#0E1010`) containing `RequirementSummary` (title, summary, 3 count tiles, `analysisWarnings` alert) + `role="tablist"` 4-tab bar (`Requirements`, `Project Brief`, `Deliverables`, `Client Questions`) + active tab panel (`RequirementsPanel`, `BriefEditor`, `DeliverablesChecklist`, or `ClientQuestions`).

---

## 7. Frontend and Backend Integration Map

### 7.1 Integration Matrix

| Page | Frontend Component / Client Helper | API Route / Auth Call | HTTP / SDK Method | Request Payload / Params | Response / Error Handling | Backend Service / DB / External API |
|---|---|---|---|---|---|---|
| `/workspace/new` | `AnalysisWorkspace` → `analyzeClientRequestViaApi` (`src/lib/workspace/api-client.ts`) | `/api/analyze` | `POST` | `{ projectTitle?: string, request: string }` (≤ 32KB JSON, ≤ 8,000 chars) | `200` `AnalysisResult` (validated by `AnalysisResultSchema`); `400`/`413`/`429` (with `Retry-After`)/`502`/`503`/`504` | Same-origin & JSON guards → `validateAnalyzeInput` → `getVerifiedServerUser` → Supabase `consume_rate_limit` RPC (service_role) → `generateStructuredAnalysisWithGemini` (`@google/genai`) → `runAnalysisPipeline` (deterministic verification) |
| `/workspace/new` & `/workspace/[id]` | `AnalysisWorkspace` → `exportWorkspaceToExcel` (`src/lib/workspace/export-excel-client.ts`) | `/api/export/excel` | `POST` | `ExcelExportPayload` (`projectTitle`, `projectSummary`, `originalRequest`, `summaryCounts`, `requirements`, `brief`, `editedBriefFields`, `deliverables`, `questions`, `exportedAtIso`) | `200` binary `.xlsx` stream + `Content-Disposition` download; `400`/`413`/`415`/`429`/`503`/`500` JSON error | Same-origin/JSON/size guards → `ExcelExportPayloadSchema` + AI `requirementId` integrity check → `consume_rate_limit` RPC → `buildClarificationWorkbook` (`exceljs`) |
| `/workspace/new` & `/workspace/[id]` | `AnalysisWorkspace` → `saveProjectViaApi` (`src/lib/workspace/project-api.ts`) | `/api/projects` | `POST` | `SaveProjectRequest` (`projectId?`, `title`, `originalRequest`, `originalAnalysis`, `brief`, `deliverables`, `questions`) | `201` / `200` `{ projectId }`; `401`/`400`/`404`/`429`/`500` | `getVerifiedServerUser()` → `SaveProjectRequestSchema` → `saveProjectAnalysisAtomically` → Supabase `save_project_analysis` RPC (`SECURITY INVOKER` + RLS) across `projects`, `requirements`, `deliverables`, `clarification_questions` |
| `/dashboard` | `DashboardPage` (SSR) & `DashboardClient` (`useEffect` fetch) | `listUserProjects()` / `GET /api/projects` | Server query & `GET` | Verified user session cookie | `200` `{ projects: DashboardProjectSummary[] }` | Supabase `projects` + `requirements` RLS queries |
| `/dashboard` | `DashboardClient` → `renameProjectViaApi` | `/api/projects/[id]` | `PATCH` | `{ title: string }` (1–120 chars) | `200` `{ project: { id, title, updatedAt } }` | `getVerifiedServerUser()` → `renameUserProject` → Supabase `projects` `UPDATE` (RLS) + `revalidatePath` |
| `/dashboard` | `DashboardClient` → `deleteProjectViaApi` | `/api/projects/[id]` | `DELETE` | Path `id` (UUID) | `200` `{ deleted: true, id }` | `getVerifiedServerUser()` → `deleteUserProject` → Supabase `projects` `DELETE` (cascades to child tables via FK) + `revalidatePath` |
| `/workspace/[id]` | `SavedWorkspacePage` (SSR) | `getSavedProjectById()` | Server query | Path `id` (UUID) | `SavedProjectRecord` or inline Not Found / Access Denied | Supabase `projects`, `requirements`, `deliverables`, `clarification_questions` `SELECT` (RLS) |
| `/workspace/[id]` | *(Unused by UI)* | `/api/projects/[id]` | `GET` | Path `id` (UUID) | `200` `{ project }` / `401`/`400`/`404`/`500` | Implemented API route, currently bypassed because `/workspace/[id]` loads via SSR |
| `/settings` | `SettingsPage` (SSR) | `profiles` query | Server query | Verified user session | `fullName`, `email`, `createdAt` | Supabase `profiles` `SELECT` (RLS) |
| `/settings` | `SettingsClient` | `/api/profile` *(GET route also exists unused by UI)* | `PATCH` | `{ fullName: string }` (1–100 chars) | `200` `{ fullName }`; `400`/`401`/`429`/`500` | `getVerifiedServerUser()` → Supabase `profiles` `UPSERT` (RLS) + `supabase.auth.updateUser` metadata sync |
| `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/settings`, Logout | Auth forms, `SettingsClient`, `LogoutButton` | Supabase Browser Client (`src/lib/supabase/client.ts`) | Auth SDK | `signInWithPassword`, `signUp`, `resetPasswordForEmail`, `getUser`, `updateUser`, `signOut` | Direct Supabase Auth REST responses | Supabase Auth (`/auth/v1/*`) |

### 7.2 Environment Variables Required (Names Only)

From `.env.example` and code references:
- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL (client, server, proxy, CSP `connect-src`)
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — Supabase publishable/anon key (client, server, proxy)
- `SUPABASE_SECRET_KEY` (or fallback `SUPABASE_SERVICE_ROLE_KEY`) — Isolated strictly to `src/lib/security/rate-limiter.ts` for `api_rate_limits` RPCs
- `GEMINI_API_KEY` — Server-only Google Gemini API key (`src/lib/ai/client.ts`)
- `GEMINI_MODEL` — Optional override (defaults to `"gemini-3.5-flash"` in `src/lib/ai/client.ts`)
- `RATE_LIMIT_PEPPER` — Server-only HMAC key for pseudonymous guest rate-limit identifiers
- `NEXT_PUBLIC_APP_URL` — Canonical origin for auth callbacks & same-origin checks
- Optional operational tuning vars read in code: `REQWISE_ALLOW_LOCAL_RATE_LIMIT`, `REQWISE_MAX_REQUEST_CHARS`, `REQWISE_ENABLE_HSTS`, `REQWISE_RATE_*`, `REQWISE_GEMINI_*`

---

## 8. State Management and Data Flow

- **Global Context / External Store:** None. No React Context providers, Redux, Zustand, or TanStack Query are used.
- **Server Components & Data Fetching:**
  - Public pages (`/`, `/how-to-use`, `/privacy`) resolve auth state inside `<Suspense>` boundaries (`HeaderWithAuth`) using `getVerifiedServerUser()` (`await connection()` + `supabase.auth.getUser()`).
  - Protected pages (`/dashboard`, `/settings`, `/workspace/[id]`) fetch initial user/project data on the server inside `<Suspense>` and pass serializable props down to Client Components.
- **Client State:**
  - **Workspace State (`AnalysisWorkspace`):** All active analysis state (`session: WorkspaceAnalysisSession | null`, `projectId`, `projectTitle`/`savedTitle`, `requestText`, `dirtySinceSave`, `activeTab`, `selectedRequirementId`, loading/error/save/export states, `copiedKey`, `clipboardFallback`) lives in local React `useState` inside `AnalysisWorkspace`.
  - **Guest Persistence:** Ephemeral React memory only; no `localStorage` or `sessionStorage` is used.
  - **Concurrency / Double-Submit Guards:** `inFlightRef`, `saveInFlightRef`, and `exportInFlightRef` (`useRef`) prevent duplicate concurrent requests.
  - **Dashboard Freshness:** `DashboardClient` initializes from SSR `initialProjects` and runs a `useEffect` `fetch("/api/projects", { cache: "no-store" })` on mount to counter Next.js 16 `<Activity>` / client router cache staleness.
- **Caching & Headers (`next.config.ts` & `src/proxy.ts`):**
  - `cacheComponents: true` and `partialPrefetching: true` are enabled in `next.config.ts`.
  - `Cache-Control: private, no-store, no-cache, must-revalidate` is applied to `/api/:path*`, `/dashboard/:path*`, `/settings/:path*`, `/auth/:path*`, and protected routes in `src/proxy.ts`.
- **Session Management:**
  - `src/proxy.ts` refreshes/validates JWTs on page and route requests via `supabase.auth.getClaims()`.
  - Server Components and API routes verify identity via `supabase.auth.getUser()` (`getVerifiedServerUser()`).

---

## 9. Responsive Design Audit

Evaluated directly from Tailwind classes and layout rules in source files:

1. **Grid & Layout Transitions:**
   - **Landing (`/`):** Uses `grid-cols-2 sm:grid-cols-4` (principle strip), `grid-cols-1 md:grid-cols-6` (bento), `grid-cols-1 lg:grid-cols-2` (problem/solution), `grid-cols-1 sm:grid-cols-2 lg:grid-cols-5` (steps), `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4` (users).
   - **Auth (`AuthFormShell`):** Left showcase is `hidden lg:flex`; mobile shows simplified top header + bottom link.
   - **Dashboard (`DashboardClient`):** Switches from single-column + top mobile header + toggleable drawer (`< lg`) to `lg:grid-cols-[248px_1fr]` sticky sidebar (`>= lg`). Project list uses `grid-cols-1 md:grid-cols-2`.
   - **Workspace (`AnalysisWorkspace`):** Switches from single-column with quick-jump scroll buttons (`Original Request` / `Analysis Results`, `lg:hidden`) to `lg:grid-cols-12` (`lg:col-span-5 lg:sticky lg:top-4` + `lg:col-span-7`).
2. **Overflow Handling & Fixed Sizing Observations:**
   - `WorkspaceActions` explicitly applies `min-w-0` + `break-all`/`break-words` on export/save banners so long `.xlsx` filenames wrap on `375px` mobile viewports.
   - `OriginalRequestViewer` uses `break-words whitespace-pre-wrap` and `max-h-[420px] overflow-y-auto`, avoiding horizontal overflow on long unbroken tokens.
   - **Potential Overflow / Wrapping Watchouts:**
     - `AnalysisWorkspace` header `<nav>` uses `flex-wrap items-center gap-2` with 5 pills (`How to Use`, `Dashboard`, `New Analysis`, `Settings`, `Sign Out`) when authenticated in `mode="saved"`, which wraps into 2 rows on mobile (`375px`), increasing vertical header height.
     - `DashboardClient` mobile header combines logo + `"Dashboard"` badge + `"New Analysis"` pill + menu button on one row without `flex-wrap`, which is tight at `320px` width.
     - `ProductPreview` (`src/components/landing/product-preview.tsx`) uses `grid-cols-3` summary tiles and `flex justify-between` `<dl>` rows; on very narrow viewports (`< 360px`), 3-column inner metric cards inside a nested `p-4` card become tight.
     - `SiteHeader` logo + burger vs `AuthFormShell` header (`Continue as Guest` + `How to Use` + logo on `< lg`) all fit `375px`, though `AuthFormShell` lacks `flex-wrap` on its header row.
     - **Breakpoint Inconsistencies:** Public pages use `SiteHeader` breakpoint `md:` (`768px`), while `AuthFormShell`, `DashboardClient`, and `AnalysisWorkspace` switch layout at `lg:` (`1024px`).

---

## 10. Technical Architecture

- **Framework:** `next` `16.5.1` (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`, `src/proxy.ts`)
- **UI Runtime:** `react` `19.3.1`, `react-dom` `19.3.1`
- **Language:** TypeScript `^5` (`5.9.3` installed) with `"strict": true` (`tsconfig.json`)
- **Styling:** Tailwind CSS `4.3.3` + `@tailwindcss/turbopack` `4.3.3`, `clsx` `2.1.1`, `tailwind-merge` `3.7.3`
- **Icons & Motion:** `lucide-react` `1.90.0`, `motion` `12.43.0` (`BlurText`, `MotionReveal`, `SiteHeader`), custom `SpotlightCard`
- **Validation & Security:** `zod` `4.6.7`, `server-only` `0.0.1`, custom CSRF/origin/body-bounds/rate-limiter/CSP headers
- **AI Integration:** `@google/genai` `3.9.0` (Gemini structured JSON output + TypeScript verification pipeline in `src/lib/verification/` & `src/lib/formatters/`)
- **Excel Generation:** `exceljs` `4.4.0` (server-side in-memory OOXML `.xlsx` writer)
- **Database & Auth:** `@supabase/supabase-js` `2.120.0`, `@supabase/ssr` `0.12.7` (Supabase Auth + PostgreSQL with RLS, composite FKs, triggers, and `save_project_analysis` / `consume_rate_limit` RPCs across 4 SQL migrations in `supabase/migrations/`)
- **Testing & Tooling:** `vitest` `5.1.2` (9 unit test files), `@playwright/test` `1.66.0` (3 E2E specs), `eslint` `^10` + `eslint-config-next` `16.5.1`
- **NPM Scripts (`package.json`):** `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:watch`, `test:e2e`

---

## 11. Redesign Readiness Assessment

### A. Pages That Need Visual Improvement (Design Opportunities)
- **Workspace (`/workspace/new` & `/workspace/[id]`):** Dense vertical stacking above the split-pane (`WorkspaceActions` + `Saved Project Title` + `WorkspaceGuide` + collapsible `RequestInput` bar), plus basic flat borders on tab bar and cards.
- **Dashboard (`/dashboard`):** Functional but minimal card grid; no sorting, status filtering, or project preview snippet; mobile drawer omits `Dashboard` and `Privacy` links.
- **Settings (`/settings`):** Uses a completely different top-bar layout (`max-w-5xl` header + centered cards) instead of sharing the Dashboard's authenticated app shell/sidebar.
- **How to Use (`/how-to-use`) & Privacy (`/privacy`):** Static card grids that can benefit from stronger visual hierarchy and interactive sample clarity.
- **Landing Page (`/`):** Well-structured bento and emerald theme already exist, though `ProductPreview` is static HTML rather than synced from `ILLUSTRATIVE_SAMPLE_ANALYSIS` and marketing CTAs/section spacing can be elevated alongside the app shell redesign.

### B. Components That Must Remain Functionally Unchanged (Or Preserved Verbatim in Logic)
- `src/components/workspace/evidence-highlight.tsx` and `src/lib/workspace/evidence-segments.ts` (exact character-offset segmentation, `data-evidence-status` / `data-selected` test/a11y attributes, overlapping-span selection).
- `src/components/workspace/original-request-viewer.tsx` (untouched text rendering with `whitespace-pre-wrap`, auto-scroll `segmentRefs` behavior).
- `src/components/workspace/analysis-workspace.tsx` (state orchestration, dirty-tracking, `inFlightRef`/`saveInFlightRef`/`exportInFlightRef` guards, `cloneBrief`, `createSessionFromResult`, `router.push` on first save).
- `src/components/workspace/brief-editor.tsx` (`onBlur` `"To be confirmed"` normalization, list-line bullet stripping, `editedFields` tracking).
- `src/components/workspace/deliverables-checklist.tsx` & `src/components/workspace/client-questions.tsx` (AI vs `manual` badge/deletion constraints, `isEdited` flags, priority grouping).
- `src/components/auth/login-form.tsx`, `signup-form.tsx`, `forgot-password-form.tsx`, `reset-password-form.tsx`, `logout-button.tsx` (Supabase Auth flows and `window.location.assign` proxy-boundary navigation).

### C. Components That Can Be Redesigned Independently (Presentation-Focused)
- `src/components/brand/reqwise-logo.tsx`
- `src/components/landing/site-header.tsx`, `site-footer.tsx`, `product-preview.tsx`, `feature-bento.tsx`
- `src/components/auth/auth-form-shell.tsx`
- `src/components/workspace/workspace-guide.tsx`, `requirement-summary.tsx`, `workspace-actions.tsx` (preserving modal `role="dialog"`, button labels/disabled states, and error/status banners)
- `src/components/dashboard/dashboard-client.tsx` & `src/components/settings/settings-client.tsx` (layout/styling, while keeping API calls and inline confirm-delete/rename state intact)
- Shared UI primitives can be introduced cleanly under `src/components/ui/` (e.g., `Button`, `Badge`, `Card`, `Modal`, `AppShell`).

### D. Pages Sharing Layouts
1. **Public Editorial Chrome (`SiteHeader` + `SiteFooter`):** `/`, `/how-to-use`, `/privacy`.
2. **Auth Split Shell (`AuthFormShell`):** `/login`, `/signup`, `/forgot-password`, `/reset-password`.
3. **Workspace Shell (`AnalysisWorkspace`):** `/workspace/new`, `/workspace/[id]`.
4. **Standalone Authenticated Shells:** `/dashboard` (sidebar shell) and `/settings` (top-bar shell) — currently **not** unified under a shared authenticated shell.

### E. Existing Bugs, Incomplete Functionality & Subtle Inconsistencies Discovered
1. **Non-Functional Controls in `/how-to-use` Sample Explorer (`src/components/how-to-use/how-to-use-client.tsx`):** The `"Explore Sample Output"` panel passes `() => {}` no-op callbacks to `OriginalRequestViewer`, `RequirementsPanel`, `BriefEditor`, `DeliverablesChecklist`, and `ClientQuestions`. Clicking Copy buttons, toggling deliverable checkboxes, adding manual items/questions, or editing Brief fields silently does nothing.
2. **Double `"— Reqwise | Reqwise"` `<title>` Tags:** Root layout (`src/app/layout.tsx`) defines `template: "%s | Reqwise"`, while `login`, `signup`, `forgot-password`, `reset-password`, `dashboard`, `settings`, `workspace/new`, and `workspace/[id]` include `"— Reqwise"` in their metadata `title` string.
3. **Dashboard Mobile Nav Parity Gap (`src/components/dashboard/dashboard-client.tsx`):** Mobile drawer omits the `Dashboard` and `Privacy` links present in the desktop sidebar.
4. **Guest Save Modal Link Missing `?next` on Sign Up (`src/components/workspace/workspace-actions.tsx`):** `Sign In` links to `/login?next=/workspace/new`, whereas `Create Account` links to `/signup` without `?next=/workspace/new`, and navigating away discards the in-memory guest analysis.
5. **`SiteHeader` Active State Gaps (`src/components/landing/site-header.tsx`):** Accepts `"/privacy"` and `"/workspace/new"` in `currentPath`, yet never marks a nav link active for `/privacy`.
6. **Missing Password Visibility Toggles:** `ResetPasswordForm` and `SettingsClient` password inputs lack the show/hide password toggle present in `LoginForm` and `SignupForm`.
7. **Post-Reload `editedFields` Edge Case (`src/lib/supabase/projects.ts`):** `getSavedProjectById` computes `editedFields` via JSON diff against `original_analysis.brief`; editing a field to a different value and later reverting it to `"To be confirmed"` removes the `"Edited by you"` badge after reload, whereas in-session it persists until Reset.
8. **Missing `not-found.tsx` / `error.tsx` App Router Boundaries:** Unexpected runtime errors fall back to Next.js defaults rather than a branded Reqwise error page.
9. **Unused `src/lib/utils.ts` (`cn`):** Installed dependencies (`clsx`, `tailwind-merge`) and `components.json` are ready for shadcn/UI components, but zero `src/components/ui/*` primitives exist beyond `motion-reveal.tsx`.

### F. Frontend–Backend Integration Risks During Redesign
1. **Do Not Alter `AnalysisResult` / `SaveProjectRequest` / `ExcelExportPayload` Shapes:** Both `/api/analyze`, `/api/projects`, and `/api/export/excel` enforce `.strict()` Zod schemas (`src/lib/validation/*.ts`) and PostgreSQL constraints (e.g., `evidence_start`/`evidence_end` exact slice checks, `source: "ai" | "manual"`, `requirementId` foreign keys).
2. **Preserve `window.location.assign` on Auth Transitions:** Replacing `window.location.assign` with `router.push` on login/signup/logout/reset risks Next.js 16 `<Activity>` / `src/proxy.ts` stale-cache bugs.
3. **Preserve `OriginalRequest` Character Integrity:** Never trim, normalize whitespace, or alter characters of `originalRequest` before rendering `EvidenceHighlight` or sending `SaveProjectRequest`, or `evidenceStart`/`evidenceEnd` offsets will desync and fail `AnalysisResultSchema` / DB checks.
4. **CSP & Security Headers (`next.config.ts`):** Strict CSP blocks external script/image/font origins (`img-src 'self' blob: data:`, `connect-src 'self' https://*.supabase.co ...`). Any new external assets or embeds must respect `next.config.ts`.
5. **E2E Selector & Accessibility Contracts (`tests/e2e/*.spec.ts`):** Existing Playwright tests rely on ARIA roles/labels (`role="tablist"`, `role="tab"`, `role="dialog"`, `data-evidence-status`, `data-selected`, button/input labels). Redesigning markup without preserving semantics will break E2E verification.

### G. Sensitive Files (Do Not Modify Casually)
- `src/lib/ai/*` (`client.ts`, `analyze.ts`, `prompts.ts`, `timeouts.ts`)
- `src/lib/verification/*` (`requirement-validator.ts`, `evidence-matcher.ts`, `ambiguity-detector.ts`, `missing-detector.ts`, `consistency-reviewer.ts`)
- `src/lib/security/*` (`rate-limiter.ts`, `request-guards.ts`, `input-validation.ts`, `redirects.ts`, `safe-logger.ts`)
- `src/lib/validation/*` (`analysis-schema.ts`, `export-schema.ts`, `project-schema.ts`)
- `src/lib/supabase/*` (`server.ts`, `client.ts`, `config.ts`, `projects.ts`)
- `src/lib/export/excel-workbook.ts`
- `src/app/api/**` and `src/app/auth/**`
- `src/proxy.ts` and `next.config.ts`
- `supabase/migrations/*.sql`

---

## 12. Recommended Order for Redesigning Pages

1. **Step 1 — Design Tokens & Shared UI Primitives (`src/app/globals.css`, `src/components/ui/*`):** Standardize Tailwind v4 theme tokens, `Button`, `Input`, `Badge`, `Card`, `Alert`, `Dialog` (with Escape/focus handling), and a shared `AppShell` / `PublicHeader` so every surface shares one visual system.
2. **Step 2 — Public Chrome & Landing Page (`/`, `SiteHeader`, `SiteFooter`, `FeatureBento`, `ProductPreview`):** Establish brand identity, typography, and motion language cleanly on public marketing pages first.
3. **Step 3 — Auth Pages (`/login`, `/signup`, `/forgot-password`, `/reset-password`, `AuthFormShell`):** Low backend risk; unify form controls, error banners, and password visibility toggles while keeping Supabase Auth handlers intact.
4. **Step 4 — Authenticated App Shell (`/dashboard` & `/settings`):** Unify `/dashboard` and `/settings` under one consistent authenticated sidebar/header shell, fix mobile nav link parity, and polish project cards & stats.
5. **Step 5 — Core Analysis Workspace (`/workspace/new` & `/workspace/[id]`):** Redesign the workspace layout, collapsible input bar, sticky split-pane evidence viewer, summary strip, and 4 interactive tabs (`RequirementsPanel`, `BriefEditor`, `DeliverablesChecklist`, `ClientQuestions`) while keeping `AnalysisWorkspace` state & data contracts untouched.
6. **Step 6 — Guide, Privacy & Error Boundaries (`/how-to-use`, `/privacy`, `not-found.tsx`, `error.tsx`):** Update `/how-to-use` (wiring local interactive demo state or explicit read-only states in the sample explorer), align `/privacy`, and add branded `not-found.tsx` / `error.tsx` boundaries.
