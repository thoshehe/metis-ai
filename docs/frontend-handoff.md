# Metis Frontend Handoff Documentation

This document serves as the comprehensive architectural and engineering handoff for the Metis frontend application. It details route bindings, data adapters, store contracts, workload engine integration points, design tokens, legacy deprecation paths, and open architectural questions.

---

## 1. Route Table & Navigation Architecture

| Path | Screen Name | Route Guard | Data Adapter Hook | Primary Responsibility |
| :--- | :--- | :--- | :--- | :--- |
| `/` | Home Dashboard | `MetisRoute` | `useHomeData()` | Executive daily overview, focus target progress, at-risk banner, and suggested next action. |
| `/plan` | Plan & Timeline | `MetisRoute` | `usePlanData()` | Multi-day schedule timeline, available focus runway hero, and schedule rebalancing proposal. |
| `/stats` | Reflection & Analytics | `MetisRoute` | `useStatsData()` | Target completion ratios, on-time starts, drift adjustments, and workload distribution. |
| `/goals` | Goals Directory | `MetisRoute` | `useGoalsData()` | Active commitments, weekly hour requirements, priority order, and schedule feasibility verdicts. |
| `/goals/new` | New Goal Evaluation | `MetisRoute` | `useNewGoalData()` | Capacity runway evaluation before deadline, auto task breakdown, and shortfall resolution. |
| `/new-task` | New Task Evaluation | `MetisRoute` | `useNewTaskData()` | Task duration fit check against working hours and buffers, calendar conflict detection, and resolution cards. |
| `/learned` | What Metis Learned | `MetisRoute` | `useLearnedData()` | Empirical task drift factors, estimation confidence levels, and active learning signal controls. |
| `/chat` | AI Chat Assistant | `MetisRoute` | `useChatData()` | Plan-aware conversational assistant, slot feasibility checks, and one-click slot proposals. |
| `/settings` | System Settings | `MetisRoute` | `useSettings()` | Working hours, break windows, task buffers, daily targets, Google Calendar sync, and autonomy modes. |
| `/auth` | Authentication | `PublicOnlyRoute` | `useAuth()` | Sign in and account registration with accessible form validation and dev-only demo sign-in link. |
| `/onboarding` | User Setup & Survey | `MetisRoute` / `ProtectedRoute` | Internal state + `api.post` | 6-step calibrated survey establishing work styles, peak hours, primary obstacles, and habit targets. |
| `/shell` | Dev Component Preview | `DEV only` | Local fixture state | Visual gallery of core primitives (Cards, Buttons, Inputs, Chips, Hatches, Progress bars). |

---

## 2. Data Adapters & Backend Wiring Requirements

In Phase 12, each data hook in `src/data/` will be switched from reading local mock fixtures to fetching live API responses via TanStack Query.

| Hook | Current Mock Fixture | Required Backend Endpoints & Models | Data Transformation Needed |
| :--- | :--- | :--- | :--- |
| `useHomeData` | `src/mocks/home.ts` | `GET /users/me`, `GET /schedule/blocks?date=today`, `GET /metrics/daily` | Filter blocks into today's timeline, calculate done vs planned minutes, and evaluate tolerance. |
| `usePlanData` | `src/mocks/plan.ts` | `GET /schedule/blocks?startDate=...&endDate=...`, `GET /users/me/preferences` | Compute total available capacity minus breaks and external events; format rebalance slot. |
| `useStatsData` | `src/mocks/stats.ts` | `GET /metrics/summary?window=week`, `GET /schedule/blocks/history` | Derive median completion drift, on-time start percentage (within 15m), and daily distribution totals. |
| `useGoalsData` | `src/mocks/goals.ts` | `GET /goals`, `GET /goals/:id/tasks` | Compute `neededPerWeek = remainingEffort / weeksLeft`; evaluate priority-ordered goal fit against 20h/wk room. |
| `useNewGoalData` | `src/mocks/newGoal.ts` | `POST /goals/evaluate`, `POST /goals/decompose`, `POST /goals` | Run deterministic runway check before target date; generate milestone split tasks. |
| `useNewTaskData` | `src/mocks/newTask.ts` | `POST /tasks/evaluate`, `GET /calendar/conflicts`, `POST /tasks` | Evaluate if task fits before deadline; call `findFirstSlot` to identify non-overlapping gaps; propose resolutions. |
| `useLearnedData` | `src/mocks/learned.ts` | `GET /metrics/calibration`, `PUT /users/me/preferences` | Fetch completed task historical sample count `n`, median actual/estimated ratio, and toggle signal states. |
| `useChatData` | `src/mocks/chat.ts` | `POST /assistant/query`, `POST /schedule/schedule-slot` | Parse duration queries, evaluate week capacity runway, and dispatch one-click booking to calendar. |
| `useSettings` | `src/data/store.ts` | `GET /users/me/preferences`, `PUT /users/me/preferences`, `POST /calendar/sync` | Persist working hours, break hours, buffer minutes, target focus minutes, work days, and autonomy mode. |

---

## 3. Settings Store Keys & Consumer Matrix

All application settings are held in `usePlanStore` and accessed through pure selectors in `src/data/settings.ts`:

| Settings Key | Type / Default | Consuming Screens & Components | Effect of Changes |
| :--- | :--- | :--- | :--- |
| `autonomyMode` | `'manual' \| 'suggest' \| 'auto'` (`'suggest'`) | `SettingsPage`, `HomePage`, `PlanPage`, `ChatPage`, `NewTaskPage`, `NewGoalPage` | In `manual` mode, hides all Metis-proposed actions and resolution cards across all screens while preserving analytical verdicts. |
| `workingHours` | `{ start: string; end: string }` (`09:00`–`18:00`) | `SettingsPage`, `PlanPage`, `NewTaskPage`, `ChatPage`, `findFirstSlot` | Recalculates available daytime capacity; constrains earliest and latest schedule slots. |
| `breakHours` | `{ start: string; end: string }` (`12:30`–`13:30`) | `SettingsPage`, `PlanPage`, `NewTaskPage`, `ChatPage`, `findFirstSlot` | Excludes break window from available focus time; slots cannot overlap this window. |
| `bufferMinutes` | `number` (`10`) | `SettingsPage`, `NewTaskPage`, `findFirstSlot` | Enforces mandatory quiet buffer after every scheduled focus block. |
| `dailyFocusMinutes` | `number` (`360` = 6h) | `SettingsPage`, `HomePage`, `PlanPage`, `StatsPage`, `ChatPage` | Caps daily capacity; triggers non-blocking warning when set > 75% of available working time. |
| `workDays` | `number[]` (`[1, 2, 3, 4, 5]`) | `SettingsPage`, `HomePage`, `PlanPage`, `StatsPage`, `findFirstSlot` | Derives weekly target (`dailyFocusMinutes * workDays.length`); skips unselected days in slot candidate search. |
| `timeZone` | `string` (`America/Los_Angeles`) | `SettingsPage`, `MetisHeader` | Displays local time context in shell header and formats timestamps. |
| `googleCalendarConnected` | `boolean` (`true`) | `SettingsPage`, `NewTaskPage`, `MetisHeader` | Shows sync indicator in header; in `NewTaskPage`, displays `"Not checked · Google Calendar is not connected"` when false. |

---

## 4. Development & Preview Flags

- **`VITE_METIS_PREVIEW=true`:**
  - Evaluated in [App.tsx](./local-path/folder%20of%20all/ZeitPlan/frontend/src/App.tsx#L78) by `<MetisRoute>`.
  - When running in dev mode (`import.meta.env.DEV`), bypasses `ProtectedRoute` to enable instant inspection of all Metis screens with mock adapters.
  - In production builds (`npm run build`), `import.meta.env.DEV` compiles to `false` and this bypass branch is completely eliminated by dead-code elimination.
- **Simulation Query Parameters (`?state=...`):**
  - `?state=fits`: Forces fits scenario on New Task / New Goal.
  - `?state=shortfall`: Forces shortfall verdict with resolution cards on New Task / New Goal.
  - `?state=validation`: Forces inline validation errors on forms.
  - `?state=loading`: Renders skeleton loading state (`<LoadingState>`).
  - `?state=empty`: Renders empty state with descriptive copy (`<EmptyState>`).
  - `?state=error`: Renders error state with retry action (`<ErrorState>`).

---

## 5. Deterministic Workload Engine Inventory

Every runtime calculation currently derived by pure frontend selectors will be replaced by the deterministic backend workload engine. Below is the complete inventory of all `// PLACEHOLDER: replaced by the workload engine` markers:

| File Path | Line | Function / Selector | What It Computes |
| :--- | :--- | :--- | :--- |
| `frontend/src/data/chat.ts` | 36 | `weekCapacity` | Derives available Thursday & Friday focus hours capped by remaining daily and weekly targets. |
| `frontend/src/data/chat.ts` | 107 | `evaluateTaskThisWeek` | Computes if a queried task duration fits into remaining weekly capacity runway with drift factor. |
| `frontend/src/data/goals.ts` | 56 | `evaluateGoalFit` | Calculates `neededPerWeek = remainingEffort / weeksLeft` and assigns verdict (`Realistic`, `At risk`, `Not realistic`). |
| `frontend/src/data/newGoal.ts` | 54 | `evaluateGoalFit` | Evaluates if new goal fits within remaining target runway before target date. |
| `frontend/src/data/newGoal.ts` | 111 | `splitGoalIntoTasks` | Decomposes goal into 4 structured milestone tasks with percentage weightings (25%, 35%, 25%, 15%). |
| `frontend/src/data/newGoal.ts` | 167 | `calculateAlternativeDate` | Determines alternative completion date when goal effort causes a schedule shortfall. |
| `frontend/src/data/newGoal.ts` | 181 | `calculateAlternativeEffort` | Computes reduced effort scope that fits entirely within available weekly room. |
| `frontend/src/data/newTask.ts` | 41 | `evaluateTask` | Assesses task deadline feasibility against working hours, scheduled blocks, break windows, and buffers. |
| `frontend/src/lib/metis/findFirstSlot.ts` | 67 | `findFirstSlot` | Identifies the earliest continuous gap on workdays that fits task duration plus buffers without overlapping blocks. |
| `frontend/src/mocks/goals.ts` | 13 | `GoalMock.doneMinutes` | Aggregates completed task minutes belonging to a goal. |
| `frontend/src/mocks/goals.ts` | 37 | Goal 1 `doneMinutes` | Mock fixture value: 1440m (24h). |
| `frontend/src/mocks/goals.ts` | 44 | Goal 2 `doneMinutes` | Mock fixture value: 1200m (20h). |
| `frontend/src/mocks/goals.ts` | 51 | Goal 3 `doneMinutes` | Mock fixture value: 144m (2h 24m). |
| `frontend/src/mocks/home.ts` | 18 | `HomeTaskPrimitive.doneMinutes` | Tracks elapsed focus duration logged against a scheduled block. |
| `frontend/src/mocks/home.ts` | 43 | `focusDoneSoFar.todayMinutes` | Today's completed focus minutes before rebalance (282m = 4h 42m). |
| `frontend/src/mocks/home.ts` | 44 | `focusDoneSoFar.weekMinutes` | Week-to-date completed focus minutes before rebalance (1450m = 24h 10m). |
| `frontend/src/mocks/home.ts` | 45 | `focusDoneSoFar.monthMinutes` | Month-to-date completed focus minutes before rebalance (5880m = 98h). |
| `frontend/src/mocks/home.ts` | 64 | `focusDoneSoFar.todayMinutes` | Today's completed focus minutes after rebalance (252m = 4h 12m). |
| `frontend/src/mocks/home.ts` | 65 | `focusDoneSoFar.weekMinutes` | Week-to-date completed focus minutes after rebalance (1452m = 24h 12m). |
| `frontend/src/mocks/home.ts` | 66 | `focusDoneSoFar.monthMinutes` | Month-to-date completed focus minutes after rebalance (5880m = 98h). |
| `frontend/src/mocks/home.ts` | 78 | Task `doneMinutes` | Specific task done minutes for Client Onboarding Review (184m). |

---

## 6. Mock Settings & PRODUCT.md Rules

| Mock Setting Parameter | Value | Definition & Formula in PRODUCT.md |
| :--- | :--- | :--- |
| `fitToleranceMinutes` | `10` | "A day 'fits' when planned <= target + 10 minutes." |
| `suggestionMarginMinutes` | `10` | "When Metis proposes a reduced size, it leaves at least 10 minutes free." `reduceTo = floor((free - margin) / factor)`. |
| `weeklyGoalCapacityMinutes` | `1200` (20h) | "Capacity for goals is 20h a week (mock value). Goals are served in priority order." |
| `atRiskRatio` | `0.75` | "Verdict: Not realistic if needed > room; At risk if needed/room > 0.75; otherwise Realistic." |
| `evidenceThresholds` | `High >= 25, Med 10-24, Low 6-9, Learning < 6` | "Evidence level by sample size n: High n>=25, Medium 10-24, Low 6-9, Still learning n<6." |
| `capacityWarningRatio` | `0.75` | Daily focus target warning when target exceeds 75% of available working time ($(\text{workHours} - \text{breakHours}) \times 0.75$). |
| `onTimeThresholdMinutes` | `15` | "On-time start: a block started within 15 minutes of its planned start." |
| `calibrationFactor` | `1.08` | "Calibration factor: median of (actual / estimate) over completed tasks. Shown as 'your tasks run about 8% over'." |

---

## 7. Legacy Deprecation Roadmap

Once real backend data is connected in Phase 12, the following legacy pages, components, and assets become safely deletable:

### Legacy Pages (under `frontend/src/pages/`)
- `HomePage.tsx` (superseded by `pages/metis/HomePage.tsx`)
- `PlannerPage.tsx` (superseded by `pages/metis/PlanPage.tsx`)
- `GoalsTasksPage.tsx` (superseded by `pages/metis/GoalsPage.tsx` and `NewTaskPage.tsx`)
- `AssistantPage.tsx` (superseded by `pages/metis/ChatPage.tsx`)
- `ProfilePage.tsx` (superseded by `pages/metis/SettingsPage.tsx`)
- `ReflectionPage.tsx` (superseded by `pages/metis/StatsPage.tsx` and `LearnedPage.tsx`)
- `TaskDetailModal.tsx` (superseded by Radix Task Details Dialog in `HomePage.tsx`)

### Legacy Components (under `frontend/src/components/`)
- `layout/Navbar.tsx`, `layout/Sidebar.tsx`, `layout/MobileNav.tsx`, `layout/CommandMenu.tsx` (superseded by `MetisShell`, `MetisHeader`, `MetisSidebar`)
- `modals/` (all legacy modals superseded by Radix UI dialogs)
- `profile/` (all legacy profile widgets superseded by `SettingsPage`)
- `theme/` (legacy theme toggles and multi-theme selectors)
- `ui/RibbonBlob3D.tsx`, `ui/GlassButton.tsx`, `ui/ShapeGrid.tsx`, `ui/TagChip.tsx`
- `lib/themeDefinitions.ts`

---

## 8. Open Architectural Questions

1. **Onboarding Option IDs vs Copy:**
   - In [OnboardingPage.tsx](./local-path/folder%20of%20all/ZeitPlan/frontend/src/pages/OnboardingPage.tsx#L145), the option IDs remain `gpa`, `research`, and `skills` to preserve compatibility with backend survey payloads. The user-facing labels were upgraded to `"Core Project Delivery"`, `"Technical & Deep Work"`, and `"Capability Growth"`.
   - *Decision needed for Phase 12:* Whether to update the backend schema to migrate `gpa` to `deliverables`, or maintain `gpa` as an internal alias.
2. **Onboarding Planning Step:**
   - The current onboarding flow establishes energy curves and primary struggle types. It does not yet connect to Google Calendar directly during initial step-through.
   - *Decision needed for Phase 12:* Whether to add a dedicated "Connect Google Calendar" step inside onboarding or keep it as an in-app setup inside Settings.
3. **Demo Credentials in Seed vs Production:**
   - The seed user (`alex@zeitplan.ai` / `password123`) is strictly excluded from production frontend bundles (verified via `dist/` search).
   - *Decision needed for Phase 12:* Ensure production database migrations do not auto-seed demo accounts or weak passwords in staging/production environments.
4. **Courses Page (`/courses`):**
   - The `/courses` route was preserved in `App.tsx` during redesign.
   - *Decision needed for Phase 12:* Determine whether course/academic tracking should be retained as an optional module or merged into the unified Goals system.
