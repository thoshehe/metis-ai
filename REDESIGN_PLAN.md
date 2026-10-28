# Metis Frontend Redesign Plan

**Brand Direction:** `Metis •` — `V1.0`  
**Status:** Approved with Amendments — Phase 1a In Progress  
**Branch:** `feat/frontend-redesign` (Strict rule: No commits to `main`, no push, no force operations)

---

## 1. Architectural Decisions & Guardrails

### 1.1 Approved Decisions
1. **Framework:** **React 18.3.1 + Vite 6.0.3 + Tailwind CSS 3.4.16 + React Router DOM 6.28.0**. (Option A approved).
2. **Typography / Fonts:** `@fontsource-variable/geist` and `@fontsource-variable/jetbrains-mono` self-hosted via npm, imported in `src/main.tsx`. Zero CDN dependencies.
   - Geist for all interface text, labels, buttons, and headings.
   - JetBrains Mono strictly for numerals, times, durations, and ticket IDs (`tabular-nums`).
   - Strict font floor: Minimum 12px (`text-xs`). Zero 10px/11px text.
3. **Legacy Isolation & Non-Destructive Scoping:** Legacy tokens, themes (`themeDefinitions.ts`), CSS variables, fonts, and global CSS remain untouched until Phase 10. The new Metis design system is scoped (using Metis-prefixed tokens/utilities and a `.metis-app` container) so that all `/legacy` routes render exactly as before. Smoke-check `/legacy` routes after every phase.
4. **Data Layer Architecture:** Existing hooks and `src/lib/api.ts` remain untouched. New screens consume thin data adapters in `src/data/` (e.g., `useHomeData()`, `useTaskCheck()`) that read primitive fixtures from `src/mocks/`. No reactive mock engine. Mocks store primitives only; derived values (left minutes, percentages, totals) are calculated in selectors. Use ISO timestamps with offset everywhere (no bare "16:00"). Put `// PLACEHOLDER: replaced by the workload engine` only on values the engine computes, not on user settings. Settings targets originate from a settings fixture.
5. **Auth & Routing:** New routes sit behind the existing auth guard. Auth and onboarding logic remain untouched.
6. **Layout & Responsive Breakpoints:** Desktop at 1024px and up is primary. Below 1024px, the sidebar collapses into a menu button and slide-over drawer. Zero horizontal overflow at 1024px. Full mobile redesign is deferred.
7. **Courses Page:** Preserved under `/legacy/courses` until Phase 10 decision.

---

## 2. Codebase Audit Summary

- **Frontend Core:** React `18.3.1`, Vite `6.0.3`, Tailwind CSS `3.4.16`, TypeScript `5.7.2` (strict mode).
- **Icons:** `lucide-react` `0.468.0`. Zero Material Symbols.
- **Routing:** `react-router-dom` `6.28.0`.
- **Lint & Typecheck:** `npm run lint --prefix frontend` (`tsc --noEmit`).
- **Build:** `npm run build --prefix frontend` (`tsc && vite build`).
- **Dev Server:** `npm run dev --prefix frontend -- --host 127.0.0.1` (ready at `http://127.0.0.1:3000`).

---

## 3. Product Name & Identity Replacement Catalog

| Location | File & Line | Legacy Text | Proposed Metis Replacement |
|---|---|---|---|
| **Page Title** | `frontend/index.html:7` | `<title>ZeitPlan...</title>` | `<title>Metis</title>` (Dynamic `<Page> · Metis`) |
| **Meta Description** | `frontend/index.html:8` | `ZeitPlan is an adaptive...` | `Metis tells you whether your plan is realistic.` |
| **Favicon** | `frontend/index.html:5` | `/vite.svg` | Black dot favicon |
| **Sidebar Brand** | `Sidebar.tsx:44` | Wordmark `ZeitPlan` | Wordmark `Metis •` with `V1.0` badge |
| **Sidebar AI Nav** | `Sidebar.tsx:68` | `Nivi` | `AI Chat` |
| **Header AI Trigger** | `Header.tsx:44` | `Ask Nivi` | Removed from header; accessible via sidebar `AI Chat` |
| **Auth Screen** | `AuthPage.tsx:125` | `Welcome to ZeitPlan` | `Welcome to Metis`, `Metis •` (Phase 11) |
| **Assistant Page** | `AssistantPage.tsx:91` | `Nivi AI` | `AI Chat`, `Ask Metis...` |
| **Profile Signout** | `ProfilePage.tsx:88` | `Signed out of ZeitPlan` | `Signed out of Metis` |

*(Repo folder name `ZeitPlan`, git remote, and `package.json` `name` remain untouched).*

---

## 4. Screen Mapping to Exact Stitch Specifications

1. **Home (`/`)**:
   - Matches `home.png` exactly.
   - Current task countdown (#482 AI Research Sprint: 4h 30m planned, 68%, 3h 04m done, 1h 26m left, ends 3:56 PM).
   - Focus totals (today 4h 42m, target 6h, week 24h 10m/30h).
   - Today's schedule blocks (Model Review 4:00–5:45 PM).
   - Single primary InvertedCard with recommendation. No telemetry or model IDs.
2. **New Task (`/new-task`)**:
   - Dedicated route with two states matching `new-task-fits.png` and `new-task-shortfall.png`.
   - Priority options: strictly `low`, `medium`, `high`.
   - Duration chips: strictly `30m`, `1h`, `90m`, `2h`, `Custom`.
   - Shortfall options: strictly `"Move deadline"`, `"Reduce scope"`, and `"Make room by moving other tasks"`. (No "extend daily hours", "expand buffer", or "split").
3. **Plan (`/plan`)**:
   - Matches `plan.png`.
   - Timeline (09:00–18:00), lunch break (12:30–13:30), Model Review (16:00–17:45), hatched deficit/buffer segments, rebalance recommendation card. Numerals in JetBrains Mono (`tabular-nums`).
4. **Stats (`/stats`)**:
   - Matches `stats.png`.
   - Weekly focus bar chart, estimation accuracy (`89%`, `High evidence · 26 tasks`).
   - Removed: monthly analytics.
5. **Goals (`/goals`)**:
   - Matches `goals.png`.
   - Objective cards, progress bars, feasibility badges, capacity action card.
   - Removed: milestone forecasts and confidence ratings.
6. **What Metis learned (`/learned`)**:
   - Matches `learned.png`.
   - Estimation calibration factor (`1.08`), observed behavioral patterns, single inverted recalibration card.
   - Removed: calibration parameter table and drift analysis.
7. **AI Chat (`/chat`)**:
   - Matches `chat.png`.
   - Constrained `max-w-[720px]` reading column, conversational thread with Metis assistant, action proposals with confirmation.
   - Removed: suggestion chips, model IDs, latency (18ms), dispatch status bars.
8. **Settings (`/settings`)**:
   - Tabbed interface matching Phase 9 prompt exactly:
     - **Scheduling Tab:** Three autonomy cards (`Manual`, `Suggest only` [default], `Auto-schedule`) plus one switch row.
     - **Planning Tab:** Work days, working hours (09:00–18:00), lunch break (12:30–13:30), buffer between tasks, daily focus target (6h), time zone (PDT UTC-7), plus a Google Calendar card.
     - Note: The 1.08 factor is learned and appears only in What Metis learned, never as a setting.

---

## 5. Phased Implementation Roadmap (One Phase Per Chat)

- [ ] **Phase 1a: Foundation, Tokens, Fonts, Tailwind Setup, App Shell** *(Current Chat)*
  - `AGENTS.md` at repo root.
  - Install `@fontsource-variable/geist` and `@fontsource-variable/jetbrains-mono`, import in `src/main.tsx`.
  - Configure scoped Metis Tailwind tokens and `.metis-app` wrapper without altering legacy CSS/tokens.
  - Build App Shell: fixed 240px sidebar ("Metis •" V1.0, "+ New task", nav with active `#F4F3F3` fill + 2px black left bar, "Alex · Pro Plan" card), 56px header (date "Thu, Oct 24 · PDT (UTC-7)", sync status, avatar, no page title), `max-w-[1200px] p-8` container.
  - Responsive shell: collapses below 1024px into menu button + drawer; zero horizontal overflow at 1024px.
  - Verify legacy routes render unchanged.
  - Run lint, typecheck, build; commit to `feat/frontend-redesign`.
- [ ] **Phase 1b: Core Form & Display Primitives** *(Next Chat)*
  - Button (primary, secondary, ghost, inverted-card variants), Card, InvertedCard, Input, Select, Textarea, SegmentedControl, Chip, ProgressBar.
- [ ] **Phase 1c: Advanced Controls, Patterns, Tooltip, States & Tests**
  - Switch (36x20, visible On/Off text), Hatch (CSS utility + SVG `<pattern>`), Tooltip (Radix/shadcn), FormError (monochrome + `TriangleAlert`), Empty/Loading/Error states.
  - `usePageTitle` hook (`<Page> · Metis`).
  - `/dev/components` showcase (dev-only via `import.meta.env.DEV`).
  - Vitest + Testing Library setup with "test" script; unit tests for Switch, FormError, and formatting helpers.
- [ ] **Phase 2: Home Screen**
- [ ] **Phase 3: New Task Screen (Fits & Shortfall States)**
- [ ] **Phase 4: Plan Screen**
- [ ] **Phase 5: Stats Screen**
- [ ] **Phase 6: Goals Screen**
- [ ] **Phase 7: What Metis learned Screen**
- [ ] **Phase 8: AI Chat Screen**
- [ ] **Phase 9: Settings Screen (Scheduling & Planning Tabs)**
- [ ] **Phase 10: Legacy Quarantine & Cleanup**
  - Flip the default post-login redirect from `/legacy/home` back to `/`.
  - Isolate and verify all final routes before removing legacy code.
- [ ] **Phase 11: Auth & Onboarding Modernization**
