# Reqwise UI Specification (`UI-SPEC.md`)

**Design System Source:** `.planning/DESIGN.md` (Holst Navy, Slate, Sage, Beige & Ivory)

## 1. Button Specifications (`src/components/ui/button.tsx`)

| Variant | Background | Text | Border | Hover State |
|---|---|---|---|---|
| `primary` | `#D4C4A8` (Warm Beige) | `#0D1B2A` (Deep Navy) | `#D4C4A8` | `#E2D5BE` + subtle warm lift shadow |
| `primary-light` | `#1B263B` (Midnight Blue) | `#F4F1DE` (Ivory) | `#415A77` | `#D4C4A8` bg / `#0D1B2A` text |
| `secondary` | `#1B263B` (Midnight Blue) | `#F4F1DE` (Ivory) | `rgba(65, 90, 119, 0.45)` | `#23324D` bg / `#D4C4A8`/50 border |
| `secondary-light` | `#F4F1DE` (Ivory) | `#0D1B2A` (Deep Navy) | `rgba(212, 196, 168, 0.5)` | `#FFFFFF` / `#0D1B2A` border |
| `outline` | `rgba(13, 27, 42, 0.78)` | `#F4F1DE` (Ivory) | `rgba(65, 90, 119, 0.48)` | `#1B263B` bg / `#D4C4A8`/55 border |
| `outline-accent` (alias `outline-emerald` preserved for API compat) | `rgba(27, 38, 59, 0.72)` | `#F4F1DE` (Ivory) | `rgba(212, 196, 168, 0.42)` | `rgba(65, 90, 119, 0.35)` bg / `#D4C4A8`/75 border |
| `champagne` | `rgba(212, 196, 168, 0.12)` | `#D4C4A8` | `rgba(212, 196, 168, 0.32)` | `rgba(212, 196, 168, 0.22)` |
| `ghost` | `transparent` | `#C4CAD4` | `transparent` | `#1B263B`/85 bg / `#F4F1DE` text |
| `destructive` | `#2A1C24` | `#F6DDDD` | `rgba(201, 123, 123, 0.48)` | `#C97B7B` bg / `#0D1B2A` text |

## 2. Inputs, Textareas & Selects (`src/components/ui/input.tsx`)

- **Default container:** `bg-[#091420]/92`, `border-white/[0.10]` -> `border-[#415A77]/45`
- **Text & Placeholder:** `text-[#F4F1DE] placeholder:text-[#8FA2B6]`
- **Focus State:** `focus:border-[#D4C4A8] focus:bg-[#0D1B2A] focus:ring-2 focus:ring-[#D4C4A8]/20`
- **Error State:** `border-[#C97B7B]/70 focus:border-[#C97B7B] focus:ring-[#C97B7B]/20`

## 3. Cards, Dialogs & Tabs

- **Card (`src/components/ui/card.tsx`):** `bg-[#1B263B]/84` (elevated `#23324D`/90), `border-[#415A77]/35`, `InteractiveSpotlightCard` default spotlight `#D4C4A8` (with optional `#778D7A` or `#415A77` variants).
- **Dialog (`src/components/ui/dialog.tsx`):** Overlay `bg-[#07101B]/80 backdrop-blur-md`, Panel `bg-[#1B263B]/96 border-[#415A77]/50`.
- **Tabs (`src/components/ui/tabs.tsx`):** Pill bar `bg-[#091420]/85 border-[#415A77]/35`, active tab indicator `bg-[#23324D] border-[#D4C4A8]/45 text-[#F4F1DE]` with Warm Beige count chip.

## 4. Badges & Alerts (`badge.tsx`, `alert.tsx`)

- `confirmed`: `bg-[#162829] text-[#E3ECE4] border-[#778D7A]/50`
- `unclear`: `bg-[#282520] text-[#F4ECD8] border-[#D4C4A8]/45`
- `missing`: `bg-[#2A1C24] text-[#F6DDDD] border-[#C97B7B]/50`
- `primary`: `bg-[#252A2C] text-[#D4C4A8] border-[#D4C4A8]/45`
- `sage`: `bg-[#162829] text-[#B8CCB9] border-[#778D7A]/45`
- `slate`: `bg-[#1B2D44] text-[#DCE6F2] border-[#415A77]/55`

## 5. Global Loaders & Transitions

- **NavigationLoader (`navigation-loader.tsx`):** Backdrop `rgba(13, 27, 42, 0.92)` with subtle Slate/Beige radial glow, animated Warm Beige `#D4C4A8` progress ring & shimmer bar, Ivory `#F4F1DE` logo mark, and preserved ~600ms minimum duration.
- **Route Skeletons (`loading.tsx`, `hackathon/loading.tsx`):** Midnight Blue `#1B263B` & Slate Blue `#415A77`/30 pulse blocks on Deep Navy `#0D1B2A`.
