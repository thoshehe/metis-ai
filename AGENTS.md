# AGENTS.md — Development Guidelines & Rules for Metis

This document defines the strict project rules, architecture guidelines, and quality standards for all agentic workflows working on this repository.

---

## 1. Project Guardrails & Rules

- **Branch Isolation:** Work strictly on the current `feat/*` branch (e.g. `feat/frontend-redesign`). Never commit directly to `main`, never push, and never use force operations.
- **Secrets & Environment:** Never read or print `.env` files or API keys.
- **Frontend Only:** Do **NOT** modify the backend, database (Prisma), backend API routes, or backend auth logic. All data for new Metis frontend screens comes from thin data adapters reading `src/mocks/` until explicitly instructed otherwise.
- **Authoritative Design System:** `DESIGN.md` Section 1 ("RESOLVED DECISIONS") is absolute law. If a Stitch screen mock conflicts with it, `DESIGN.md` wins.
- **Framework Constraint:** React 18 + Vite + Tailwind CSS. Do **not** use Next.js or `next/font`.
- **Legacy Route Preservation:** Keep old pages working until their replacement is approved. Legacy pages live under `/legacy/*`. Do not delete or alter legacy tokens, themes, fonts, or global CSS until Phase 10. Scope the new system (`metis-*` tokens or a `.metis-app` container) so `/legacy` pages render exactly as before. Smoke-check `/legacy` routes after every phase.
- **Naming Policy:** Do not rename the repository folder (`ZeitPlan`), git remote, or `package.json` `"name"` without explicit user approval.
- **Preservation & Git Discipline:** Do not edit DESIGN.md unless I ask. Never run git checkout/restore/reset/clean, and never delete files, without asking me.
- **Screenshot & Route Guard Policy:** Never modify auth or route guards to get a screenshot. Use the env flag; if blocked, ask me.
- **Verification Rule:** Always run `lint`, `typecheck`, `test` (`npm run test --prefix frontend`), `a11y` (`npm run a11y`), and `build` (`npm run build --prefix frontend`) before declaring any task done.
- **Production Credential Safety:** Demo sign-in and test credentials must strictly remain behind `import.meta.env.DEV`. The string `"password123"` must never appear in `dist/`.

---

## 2. Design System & Styling Rules

- **Palette (Pure Neutrals Only):**
  - Page canvas: `#FAF9F9`
  - Insets / hover / active nav fill: `#F4F3F3`
  - Progress tracks / timeline bg: `#EEEEED`
  - Decorative borders & dividers: `#E3E2E2`
  - Control borders (WCAG 3:1): `#747878`
  - Primary text ink: `#1A1C1C`
  - Secondary text / captions: `#5E5E5E`
  - Solid black: `#000000`
  - Solid white: `#FFFFFF`
  - *Zero synthetic colors (no reds, blues, greens, purples, or yellows).*
- **Accessibility & WCAG Compliance:**
  - Zero axe-core accessibility violations across all routes (verified via `npm run a11y`).
  - Viewport zooming must never be disabled (`meta-viewport` requires scalable content).
  - Explicit accessible names matching visible text (WCAG 2.5.3 Label in Name).
  - Proper landmark regions: every page root must contain or be wrapped in `<main>`.
- **Typography:**
  - Font families: `@fontsource-variable/geist` (interface text) and `@fontsource-variable/jetbrains-mono` (numbers, times, durations, ticket IDs with `tabular-nums`).
  - Strict minimum type floor: **12px** (`text-xs`). Zero 10px or 11px text anywhere.
  - Page title (H1): `28px / 36px` semibold (`font-semibold`).
  - Hero numerals: `56px / 64px` medium (`font-medium`) in JetBrains Mono.
- **Focus Rings (Universal Accessibility):**
  - Standard focus ring: `focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 focus-visible:ring-offset-white focus-visible:outline-none`.
  - Inverted Card focus ring: `focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black focus-visible:outline-none`.
  - Never use `outline-none` without an accessible focus ring replacement.
- **Border Radii (Non-Zero):**
  - Buttons and inputs: `8px` (`rounded-lg`).
  - Cards: `12px` (`rounded-xl`).
  - Chips / Badges: `6px` (`rounded-md`).
  - Avatars / Dots: `9999px` (`rounded-full`).
  - Never `0px` (`rounded-none`).
- **Shared Hatched Pattern:**
  - One shared definition for schedule overages and deficits: `45deg`, `1.5px` black line, `6px` period, transparent background (CSS repeating linear gradient + SVG pattern).
- **Validation Errors:**
  - Monochrome only: `border-2 border-black` on the input, Lucide `TriangleAlert` icon in black, error text directly below field, `aria-invalid="true"`, and `aria-describedby`.
- **Inverted Card Limit:** Exactly one dark inverted card (`bg-black text-white`) permitted per viewport.

---

## 3. Data & State Management Rules

- Existing hooks and `src/lib/api.ts` must remain untouched.
- New screens consume thin data hooks in `src/data/` (e.g. `useHomeData()`, `useTaskCheck()`) which read primitive fixtures in `src/mocks/`.
- No heavy reactive mock engine: mocks store primitives only. Derive left minutes, percentages, and totals in pure selectors.
- Always use ISO timestamps with timezone offsets (e.g. `2024-10-24T14:30:00-07:00`), never bare time strings like `"16:00"`.
- Mark only runtime-calculated numbers with `// PLACEHOLDER: replaced by the workload engine`. Do not place placeholder markers on user settings.
- Targets come from a settings fixture.
- **Autonomy Modes:** In `manual` mode, Metis shows analysis only and suppresses all proposed actions/resolution cards.
- **Suggestion Margin:** Reduced size proposals leave at least 10 minutes free (`reduceTo = floor((free - margin) / factor)`).
- **Capacity Constraint:** Window capacity is capped by the remaining weekly focus target.
- **Calendar Honesty:** When Google Calendar is disconnected, conflicts state reads `"Not checked · Google Calendar is not connected"`.

---

## 4. Layout & Breakpoints

- Primary target: Desktop at **1024px** and up.
- Zero horizontal overflow at 1024px viewport width.
- Below 1024px: Sidebar collapses into a mobile menu button and slide-over drawer.
- Shell dimensions: Fixed `240px` sidebar, fixed `56px` header, `max-w-[1200px]` container with `32px` (`p-8`) padding, and `max-w-[720px]` reading column for chat.
- Active nav item: `#F4F3F3` background with a `2px solid #000000` left indicator bar.

---

## 5. Execution Workflow

1. Perform changes incrementally within the designated sub-phase.
2. Verify `/legacy` routes render properly.
3. Run lint (`npm run lint --prefix frontend`), typecheck, test (`npm run test --prefix frontend`), and build (`npm run build --prefix frontend`).
4. Commit changes to `feat/frontend-redesign`.
5. Stop and report summary to user.
