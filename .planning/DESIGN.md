# Reqwise Official Design System (Holst Navy, Slate, Sage & Beige)

**Status:** Active Single Source of Truth (Milestone 5)  
**Supersedes:** Previous Midnight Obsidian & Electric Jade (`#090B0A` / `#36E6A0` / `#16D364`) visual themes  
**Visual Direction:** Premium, calm, editorial, modern SaaS — built around Deep Navy, Midnight Blue, Slate Blue, Muted Sage, Warm Beige, and Ivory.

---

## 1. Official Color Palette

| Token | Hex | CSS Variable | Intended Usage |
|---|---|---|---|
| **Deep Navy** | `#0D1B2A` | `--bg-navy` / `--bg-primary` | Main application background, dark text on Warm Beige CTAs |
| **Midnight Blue** | `#1B263B` | `--bg-midnight` / `--surface-card` | Elevated cards, sidebars, panels, modals, dropdowns |
| **Slate Blue** | `#415A77` | `--surface-slate` / `--border-slate` | Secondary surfaces, subtle borders, interactive borders, focus accents |
| **Muted Sage** | `#778D7A` | `--accent-sage` | Restrained secondary accents only, confirmed status indicator |
| **Warm Beige** | `#D4C4A8` | `--accent-beige` / `--primary` | Primary CTAs (`bg-[#D4C4A8] text-[#0D1B2A]`), primary highlights, active tabs/eyebrows |
| **Ivory** | `#F4F1DE` | `--text-ivory` / `--foreground` | Main headings, primary text, high-contrast elements |

### Calibrated Supporting Shades (Derived Strictly from Official Palette)

| Token | Value | CSS Variable | Usage |
|---|---|---|---|
| **Deep Inset Well** | `#091420` | `--surface-inset` | Inset source-request wells, input containers, recessed code/quote boxes |
| **Elevated Slate-Navy** | `#23324D` | `--surface-elevated` | Hover states on Midnight Blue cards and secondary buttons |
| **Secondary Text** | `#C4CAD4` | `--text-secondary` | Body copy, descriptions, secondary labels (WCAG AAA/AA on `#0D1B2A` & `#1B263B`) |
| **Muted Metadata** | `#8FA2B6` | `--text-muted` | Captions, placeholders, mono offsets, subtle timestamps (>= 4.8:1 on `#0D1B2A`) |
| **Warm Beige Hover** | `#E2D5BE` | `--accent-beige-hover` | Primary CTA hover surface |
| **Warm Beige Pressed** | `#C3B192` | `--accent-beige-active` | Primary CTA active press surface |
| **Subtle Border** | `rgba(65, 90, 119, 0.34)` | `--border-subtle` | Default panel/card borders |
| **Interactive Border** | `rgba(65, 90, 119, 0.58)` | `--border-interactive` | Hover/active borders on cards and controls |
| **Beige Highlight Border** | `rgba(212, 196, 168, 0.38)` | `--border-beige` | Active cards, focused inputs, selected controls |

### Restrained Semantic States (Non-Fluorescent, High Contrast)

| State | Accent | Container | Border | Text |
|---|---|---|---|---|
| **Confirmed** | `#778D7A` (Muted Sage) / `#9DB3A0` | `#162829` | `rgba(119, 141, 122, 0.48)` | `#E3ECE4` |
| **Unclear** | `#D4B483` (Muted Warm Amber) | `#282520` | `rgba(212, 196, 168, 0.45)` | `#F4ECD8` |
| **Missing / Error** | `#C97B7B` (Muted Terracotta) | `#2A1C24` | `rgba(201, 123, 123, 0.48)` | `#F6DDDD` |
| **Clarified / Info** | `#89A4C2` (Soft Slate) | `#1B2D44` | `rgba(65, 90, 119, 0.58)` | `#E0EAF4` |

### Prohibited Colors
- Zero emerald, bright green, neon green, lime, or fluorescent accents (`#36E6A0`, `#16D364`, `#12B956`, `#39DFA0`, `#7CEFC0`, `#0A291C`, `#10221A`, `#075C32`, `#C9FFE6`, `emerald-*`, `green-*`, `sky-*` Tailwind classes).

---

## 2. Typography Hierarchy

Self-hosted via `next/font/google` in `src/app/layout.tsx` (strict CSP compliant):
- **Display (`H1`):** `Changa One` (`--font-changa-one`) — Ivory `#F4F1DE`
- **Editorial Headings (`H2`, `H3`):** `Libre Baskerville` (`--font-libre-baskerville`) — Ivory `#F4F1DE`
- **UI & Body (`H4–H6`, Body, Labels):** `Inter` (`--font-inter`) — Ivory `#F4F1DE` / Secondary `#C4CAD4` / Muted `#8FA2B6`
- **Technical Metadata (IDs, Offsets, Codes):** `JetBrains Mono` (`--font-jetbrains-mono`)

---

## 3. Surfaces, Gradients, Shadows, Focus & Overlays

- **Global Background (`GlobalBackground`):**
  - Base fill: `#0D1B2A`
  - Ambient gradient: subtle vertical/radial blend of `#0D1B2A`, `#1B263B`, and restrained top-center `#D4C4A8` (low opacity `0.07`) + `#415A77` (`0.12`) glow.
  - WebGL2 `LightRays`: `raysColor="#D4C4A8"` at restrained opacity (`0.26–0.32`) with edge vignette `rgba(13, 27, 42, 0.68)` so the backdrop feels atmospheric and calm.
- **Elevated Card Surface:** `rgba(27, 38, 59, 0.86)` with `border: 1px solid rgba(65, 90, 119, 0.34)`, `backdrop-blur-md`, and `0 24px 56px -24px rgba(5, 11, 20, 0.72)`.
- **Top Hairline Accent:** `bg-gradient-to-r from-transparent via-[#D4C4A8]/45 to-transparent` (restrained warm beige sheen).
- **Focus Ring:** `outline: 2px solid #D4C4A8; outline-offset: 2px` or `focus:border-[#D4C4A8] focus:ring-2 focus:ring-[#D4C4A8]/20`.
- **Overlays & Modals:** Backdrop `rgba(7, 15, 25, 0.78)` with `backdrop-blur-md`, dialog card `#1B263B` with `border-[#415A77]/50`.

---

## 4. Complete Route & Component Migration Plan

### Phase M1 — Design System Foundation, Global Shell, Loaders & UI Primitives
- `src/app/globals.css`, `src/app/layout.tsx`, `src/app/icon.svg`
- `src/app/loading.tsx`, `src/app/hackathon/loading.tsx`, `src/app/error.tsx`, `src/app/not-found.tsx`
- `src/components/layout/global-background.tsx`, `global-page-transition.tsx`, `navigation-loader.tsx`, `app-shell.tsx`
- `src/components/brand/reqwise-logo.tsx`
- `src/components/ui/*` (`alert.tsx`, `badge.tsx`, `button.tsx`, `card.tsx`, `dialog.tsx`, `input.tsx`, `tabs.tsx`)
- `src/components/SpotlightCard.tsx`, `GlareHover.tsx`, `LightRays.tsx`, `react-bits/FuzzyText.jsx`

### Phase M2 — Public Pages & Client Clarification Portal
- `/` (`src/app/page.tsx`) + `src/components/landing/*` (`site-header.tsx`, `site-footer.tsx`, `hero-motion.tsx`, `product-preview.tsx`, `feature-bento.tsx`, `editorial-artwork.tsx`, `clarification-lifecycle.tsx`, `workspace-showcase.tsx`, `product-faq.tsx`)
- `/how-to-use` (`src/app/how-to-use/page.tsx`, `src/components/how-to-use/how-to-use-client.tsx`)
- `/privacy` (`src/app/privacy/page.tsx`)
- `/hackathon` (`src/app/hackathon/page.tsx`, `src/components/hackathon/hackathon-showcase.tsx`, `scroll-lifecycle.tsx`)
- `/clarify/[token]` (`src/app/clarify/[token]/page.tsx`, `src/components/clarify/public-clarification-portal.tsx`)

### Phase M3 — Authentication Suite
- `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/auth/confirm`
- `src/components/auth/*` (`auth-form-shell.tsx`, `login-form.tsx`, `signup-form.tsx`, `forgot-password-form.tsx`, `reset-password-form.tsx`, `confirm-auth-form.tsx`, `logout-button.tsx`)

### Phase M4 — Authenticated Dashboard & Settings
- `/dashboard` (`src/app/dashboard/page.tsx`, `src/components/dashboard/dashboard-client.tsx`)
- `/settings` (`src/app/settings/page.tsx`, `src/components/settings/settings-client.tsx`)

### Phase M5 — Requirement Engineering Workspace
- `/workspace/new` (`src/app/workspace/new/page.tsx`) & `/workspace/[id]` (`src/app/workspace/[id]/page.tsx`)
- `src/components/workspace/*` (all 15 workspace UI components)

### Phase M6 — Final Audit, Automated Gates & Multi-Viewport Verification
- Static color scan across `src/` ensuring zero emerald/green remnants
- `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`
- Multi-viewport Playwright/Chromium visual audit (`1920x1080`, `1440x900`, `1024x768`, `768x1024`, `375x812`)
