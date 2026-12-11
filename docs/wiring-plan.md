# Metis Phase 12: Backend Audit and Full Wiring Plan

This document defines the comprehensive audit of the ZeitPlan backend and the technical blueprint for Phase 12 (wiring the Metis frontend to live backend endpoints).

---

## 1. Backend Route & Schema Inventory

### 1.1 Complete Backend Route Table

The backend Express application ([app.ts](../backend/src/app.ts)) exposes routes directly at root (`/auth`, `/users`, etc.) as well as under `/api` and `/api/v1`.

| Module | HTTP Method | Endpoint Path | Auth Required | Purpose / Controller Method |
| :--- | :--- | :--- | :--- | :--- |
| **Auth** | `POST` | `/auth/signup` | Public (Rate-limited) | Account creation with password hashing (`AuthController.signup`) |
| | `POST` | `/auth/login` | Public (Rate-limited) | Authenticate user, issue JWT access & refresh tokens (`AuthController.login`) |
| | `POST` | `/auth/refresh` | Public (Rate-limited) | Refresh access token using active refresh token (`AuthController.refresh`) |
| | `POST` | `/auth/logout` | Protected (JWT) | Revoke refresh token and invalidate session (`AuthController.logout`) |
| | `GET` | `/auth/me` | Protected (JWT) | Fetch current authenticated user profile (`AuthController.me`) |
| **Users** | `GET` | `/users/me/preferences` | Protected (JWT) | Fetch user preferences (`UsersController.getPreferences`) |
| | `PUT` | `/users/me/preferences` | Protected (JWT) | Update working hours, days, autonomy, energy pattern (`UsersController.updatePreferences`) |
| | `POST` | `/users/onboarding/complete` | Protected (JWT) | Save onboarding survey results & flag completed (`UsersController.completeOnboarding`) |
| | `POST` | `/users/me/onboarding-complete` | Protected (JWT) | Alias for complete onboarding (`UsersController.completeOnboarding`) |
| **Schedule** | `GET` | `/schedule` | Protected (JWT) | Fetch schedule blocks by date range (`ScheduleController.getSchedule`) |
| | `GET` | `/schedule/blocks/:id` | Protected (JWT) | Fetch single schedule block (`ScheduleController.getBlockById`) |
| | `POST` | `/schedule/blocks` | Protected (JWT) | Create a manual or planned focus block (`ScheduleController.createBlock`) |
| | `PUT` | `/schedule/blocks/:id` | Protected (JWT) | Update block start/end times or status (`ScheduleController.updateBlock`) |
| | `DELETE` | `/schedule/blocks/:id` | Protected (JWT) | Delete a schedule block (`ScheduleController.deleteBlock`) |
| | `POST` | `/schedule/auto-schedule` | Protected (JWT) | Trigger automatic placement of pending tasks (`ScheduleController.autoSchedule`) |
| | `POST` | `/schedule/generate` | Protected (JWT) | Generate deterministic schedule via Planner (`PlannerController.generatePlan`) |
| **Tasks** | `GET` | `/tasks` | Protected (JWT) | List tasks filtered by status, course, priority (`TasksController.listTasks`) |
| | `POST` | `/tasks` | Protected (JWT) | Create task with duration, priority, due date (`TasksController.createTask`) |
| | `GET` | `/tasks/:id` | Protected (JWT) | Fetch single task with dependencies and blocks (`TasksController.getTaskById`) |
| | `PUT` | `/tasks/:id` | Protected (JWT) | Update task metadata and durations (`TasksController.updateTask`) |
| | `DELETE` | `/tasks/:id` | Protected (JWT) | Delete task and disassociate blocks (`TasksController.deleteTask`) |
| | `PATCH` | `/tasks/:id/complete` | Protected (JWT) | Mark task COMPLETED and record actual minutes (`TasksController.completeTask`) |
| | `PATCH` | `/tasks/:id/skip` | Protected (JWT) | Mark task SKIPPED (`TasksController.skipTask`) |
| **Goals** | `GET` | `/goals` | Protected (JWT) | List user goals with task progress (`GoalsController.listGoals`) |
| | `POST` | `/goals` | Protected (JWT) | Create goal with target date and course (`GoalsController.createGoal`) |
| | `GET` | `/goals/:id` | Protected (JWT) | Get goal details and feasibility status (`GoalsController.getGoalById`) |
| | `PUT` | `/goals/:id` | Protected (JWT) | Update goal properties (`GoalsController.updateGoal`) |
| | `DELETE` | `/goals/:id` | Protected (JWT) | Delete goal (`GoalsController.deleteGoal`) |
| | `GET` | `/goals/:id/tasks` | Protected (JWT) | List subtasks linked to a goal (`GoalsController.getGoalTasks`) |
| | `POST` | `/goals/:id/decompose` | Protected (JWT) | AI-driven milestone decomposition (`GoalsController.decomposeGoal`) |
| | `POST` | `/goals/:id/plan` | Protected (JWT) | Generate feasibility plan for goal (`GoalsController.planGoal`) |
| | `GET` | `/goals/:id/preview` | Protected (JWT) | Preview schedule placement of goal tasks (`GoalsController.getGoalPreview`) |
| | `GET` | `/goals/:id/progress` | Protected (JWT) | Detailed completion ratio and workload metrics (`GoalsController.getGoalProgress`) |
| **Planner** | `GET` | `/planner/risks` | Protected (JWT) | Evaluate proactive planning risks & capacity shortages (`ProactivePlanningController.getPlanningRisks`) |
| | `GET` | `/planner/quality` | Protected (JWT) | Score schedule quality (0-100) and factors (`PlannerController.getScheduleQuality`) |
| | `POST` | `/planner/generate` | Protected (JWT) | Deterministic multi-day schedule generator (`PlannerController.generatePlan`) |
| | `POST` | `/planner/replan` | Protected (JWT) | Trigger rebalance / replan of schedule (`PlannerController.replanSchedule`) |
| | `POST` | `/planner/replan/:id/undo` | Protected (JWT) | Revert an accepted replan event (`PlannerController.undoReplan`) |
| **Replan** | `GET` | `/replan/feed` | Protected (JWT) | List historical and pending replan proposals (`ReplanController.getFeed`) |
| | `POST` | `/replan/:id/accept` | Protected (JWT) | Confirm and apply proposed schedule shift (`ReplanController.accept`) |
| | `POST` | `/replan/:id/undo` | Protected (JWT) | Undo previously applied schedule shift (`ReplanController.undo`) |
| | `POST` | `/replan/trigger` | Protected (JWT) | Manually trigger a replan calculation (`ReplanController.trigger`) |
| **Reflection** | `GET` | `/reflection/daily` | Protected (JWT) | Daily reflection summary, adherence, and focus totals (`ReflectionController.getDaily`) |
| | `GET` | `/reflection/weekly` | Protected (JWT) | Weekly reflection aggregation & trend breakdown (`ReflectionController.getWeekly`) |
| | `GET` | `/reflection/insights` | Protected (JWT) | Duration accuracy factor, category analysis, evidence (`ReflectionController.getInsights`) |
| | `GET` | `/reflection/metrics` | Protected (JWT) | Backwards-compatible reflection metric endpoint (`ReflectionController.getMetrics`) |
| | `POST` | `/reflection/compute` | Protected (JWT) | Explicitly recompute and persist reflection stats (`ReflectionController.compute`) |
| **Calendar** | `GET` | `/calendar/connections` | Protected (JWT) | List connected external calendars (Google/Outlook) (`CalendarController.getConnections`) |
| | `POST` | `/calendar/connect` | Protected (JWT) | Store calendar OAuth credentials (`CalendarController.connect`) |
| | `POST` | `/calendar/sync` | Protected (JWT) | Pull latest external events into local DB (`CalendarController.sync`) |
| | `DELETE` | `/calendar/connections/:id`| Protected (JWT) | Disconnect external calendar (`CalendarController.disconnect`) |
| | `GET` | `/calendar/events` | Protected (JWT) | List external events in window (`CalendarController.listEvents`) |
| | `POST` | `/calendar/events` | Protected (JWT) | Create calendar event (`CalendarController.createEvent`) |
| | `PUT` | `/calendar/events/:id` | Protected (JWT) | Update calendar event (`CalendarController.updateEvent`) |
| | `DELETE` | `/calendar/events/:id` | Protected (JWT) | Delete calendar event (`CalendarController.deleteEvent`) |
| **Assistant** | `POST` | `/assistant/chat` | Protected (JWT) | Conversational AI query (`AssistantController.chat`) |
| | `POST` | `/assistant/chat/stream` | Protected (JWT) | Streaming conversational AI query (`AssistantController.chatStream`) |
| | `GET` | `/assistant/sessions` | Protected (JWT) | List chat session histories (`AssistantController.listSessions`) |
| | `POST` | `/assistant/sessions` | Protected (JWT) | Create new conversation session (`AssistantController.createSession`) |
| | `GET` | `/assistant/sessions/:id` | Protected (JWT) | Get session messages & action cards (`AssistantController.getSessionById`) |
| | `DELETE` | `/assistant/sessions/:id` | Protected (JWT) | Delete session history (`AssistantController.deleteSession`) |
| | `POST` | `/assistant/proposals` | Protected (JWT) | Generate user-confirmed action proposal (`AssistantController.createProposal`) |
| | `GET` | `/assistant/proposals/:id` | Protected (JWT) | Fetch proposal status and tokens (`AssistantController.getProposal`) |
| | `POST` | `/assistant/proposals/:id/confirm` | Protected (JWT) | Execute confirmed proposal actions (`AssistantController.confirmProposal`) |
| | `POST` | `/assistant/proposals/:id/cancel` | Protected (JWT) | Reject proposed calendar actions (`AssistantController.cancelProposal`) |
| **Courses** | `GET` | `/courses` | Protected (JWT) | List tracked courses / modules (`CoursesController.listCourses`) |
| | `POST` | `/courses` | Protected (JWT) | Create course with credit weighting & exam date (`CoursesController.createCourse`) |
| | `GET` | `/courses/:id` | Protected (JWT) | Fetch course by ID (`CoursesController.getCourseById`) |
| | `PUT` | `/courses/:id` | Protected (JWT) | Update course details (`CoursesController.updateCourse`) |
| | `DELETE` | `/courses/:id` | Protected (JWT) | Delete course (`CoursesController.deleteCourse`) |
| **Availability**| `GET` | `/availability` | Protected (JWT) | List recurring weekly availability windows (`AvailabilityController.listAvailability`) |
| | `POST` | `/availability` | Protected (JWT) | Add availability window (`AvailabilityController.createAvailability`) |
| | `PUT` | `/availability/:id` | Protected (JWT) | Update availability window (`AvailabilityController.updateAvailability`) |
| | `DELETE` | `/availability/:id` | Protected (JWT) | Delete availability window (`AvailabilityController.deleteAvailability`) |

---

### 1.2 Prisma Data Models Summary

Defined in [backend/prisma/schema.prisma](../backend/prisma/schema.prisma):

1. **`User`**: Core account identity (`id`, `email`, `passwordHash`, `name`, `timezone`, `energyPattern`, `isOnboardingCompleted`, timestamps).
2. **`RefreshToken`**: Session management (`id`, `userId`, `tokenHash`, `expiresAt`, `revoked`).
3. **`UserPreferences`**: Working parameters (`id`, `userId`, `workHoursStart`, `workHoursEnd`, `workDays`, `energyPattern`, `autonomyLevel`, `replanSensitivity`, `primaryStruggle`, `notificationsEnabled`, `notificationSettings` Json).
4. **`Course`**: Academic or subject container (`id`, `userId`, `name`, `description`, `code`, `credits`, `examDate`, `color`).
5. **`Goal`**: Multi-week objective (`id`, `userId`, `courseId`, `title`, `description`, `targetDate`, `status`, `feasibilityStatus`, `feasibilityRatio`, `feasibilityDetails` Json).
6. **`Task`**: Work unit (`id`, `goalId`, `courseId`, `userId`, `title`, `description`, `category`, `taskType`, `estimatedDurationMinutes`, `actualDurationMinutes`, `priority`, `status`, `deadline`, `dueDate`, `preferredTime`, `difficulty`, `completedAt`). Includes self-referential many-to-many `prerequisites` and `dependents`.
7. **`ScheduleBlock`**: Calendar focus block (`id`, `taskId`, `userId`, `title`, `startTime`, `endTime`, `status`, `type`, `source`, `reason`, `isLocked`).
8. **`CalendarConnection`**: External OAuth connection (`id`, `userId`, `provider`, `accessToken`, `refreshToken`, `externalCalendarId`, `syncStatus`, `lastSyncedAt`).
9. **`CalendarEvent`**: Busy events synced from Google/Outlook (`id`, `userId`, `title`, `description`, `startTime`, `endTime`, `eventType`).
10. **`ReplanEvent`**: Record of schedule drift shifts (`id`, `userId`, `triggeredBy`, `affectedTaskIds`, `reason`, `previousScheduleBlockId`, `newScheduleBlockId`, `userAction`, timestamps).
11. **`ReflectionMetric`**: Periodic performance rollup (`id`, `userId`, `date`, `periodType`, `scheduleAdherenceRate`, `replanAcceptanceRate`, `completionRate`, `missRate`, `rescheduleRate`, `durationAccuracy`, `tasksCompleted`, `tasksSkipped`, `totalFocusMinutes`, `details` Json).
12. **`ActionProposal`**: Staged actions for user confirmation (`id`, `userId`, `sessionId`, `confirmationToken`, `status`, `actions` Json, `results` Json, `expiresAt`).
13. **`PlanningRisk`**: Detected risk warnings (`id`, `userId`, `type`, `severity`, `title`, `explanation`, `affectedTaskIds`, `suggestedAction` Json).
14. **`Availability`**: Recurring working hours (`id`, `userId`, `dayOfWeek`, `startTime`, `endTime`).
15. **`ChatSession` & `ChatMessage`**: Conversational records with metadata and artifacts.

---

### 1.3 Legacy Hooks Return Signatures & Backend Mappings

| Legacy Hook | Returned Interface / Data | Underlying Endpoint(s) | Notes on Legacy Behavior |
| :--- | :--- | :--- | :--- |
| `useTasks` | `{ tasks, isLoading, isError, refetch, completeTask, isCompletingTask, skipTask, createTask, isCreatingTask, updateTask, deleteTask }` | `GET /tasks`<br>`POST /tasks`<br>`PATCH /tasks/:id/complete`<br>`PATCH /tasks/:id/skip`<br>`PATCH /tasks/:id`<br>`DELETE /tasks/:id` | Returns `Task[]`. Mutations invalidate `['tasks']`, `['schedule']`, `['reflection']`, `['planner', 'quality']`. |
| `useSchedule` | `{ todaySchedule, isLoadingToday, isErrorToday, weekSchedule, isLoadingWeek, generateSchedule, isGeneratingSchedule }` | `GET /schedule/today`<br>`GET /schedule/week`<br>`POST /planner/generate` | Returns `DaySchedule` with `{ date, blocks, totalPlannedMinutes, focusMinutes, fixedMinutes }`. |
| `useGoals` | `{ goals, isLoading, isError, refetch, decomposeGoal, isDecomposing, createGoal, isCreatingGoal, deleteGoal }` | `GET /goals`<br>`POST /goals`<br>`POST /goals/:id/decompose`<br>`DELETE /goals/:id` | Returns `Goal[]`. `decomposeGoal` calls LLM to break goal into tasks. |
| `useReflectionMetrics`| `{ summary, metrics, isLoading, isError, refetch }` | `GET /reflection/weekly` | Returns `ReflectionSummary` (`averageAdherence`, `totalTasksCompleted`, `totalFocusHours`, `streakDays`, `metrics[]`). |
| `useScheduleQuality`| `{ quality, isLoading, isError, refetch }` | `GET /planner/quality` | Returns `{ overallScore, factors: [{ name, scoreImpact, description }], summary }`. |
| `usePlanningRisks` | `{ data, risks, highestSeverityRisk, opportunities, capacitySummary, isLoading, isError, error, refetch }` | `GET /planner/risks` | Evaluates active risks (`DEADLINE_RISK`, `CAPACITY_SHORTAGE`, etc.) and returns capacity summaries. |
| `useReplanFeed` | `{ feed, isLoading, isError, refetch, acceptReplan, undoReplan, isPendingAction }` | `GET /replan/feed`<br>`POST /replan/:id/accept`<br>`POST /replan/:id/undo` | Manages AI-proposed schedule shifts with accept/undo actions. |
| `useUserSettings` | `{ preferences, isLoading, isError, updatePreferences, isUpdating }` | `GET /users/me/preferences`<br>`PUT /users/me/preferences` | Manages `UserPreferences` (`workHoursStart`, `workHoursEnd`, `workDays`, `autonomyLevel`). |
| `useAvailability` | `{ availabilities, isLoading, isError, refetch, createAvailability, updateAvailability, deleteAvailability }` | `GET /availability`<br>`POST /availability`<br>`PUT /availability/:id`<br>`DELETE /availability/:id` | Manages recurring weekly availability rules. |
| `useAssistant` | `{ sessions, activeSessionId, activeSession, messages, isSending, streamingStatus, streamingMessage, streamingActionCard, streamingArtifacts, pendingProposal, isConfirmingProposal, sendMessage, confirmProposal, cancelProposal }` | `POST /assistant/chat`<br>`POST /assistant/chat/stream`<br>`GET /assistant/sessions`<br>`POST /assistant/proposals/:id/confirm` | Full chat engine with SSE streaming and action proposal cards. |

---

## 2. Existing Deterministic Scheduling Engine Audit

The legacy deterministic scheduling engine is implemented in [backend/src/engines/scheduler/scheduler.engine.ts](../backend/src/engines/scheduler/scheduler.engine.ts) under the class `ConstraintSchedulerEngine`.

### 2.1 Engine Architecture

```
                       ┌────────────────────────┐
                       │    PlanningContext     │
                       │ (Tasks, Availability,  │
                       │  Calendar, Preferences)│
                       └───────────┬────────────┘
                                   │
                                   ▼
                       ┌────────────────────────┐
                       │  Slot Carving Engine   │
                       │ (Subtract busy & fixed │
                       │    calendar events)    │
                       └───────────┬────────────┘
                                   │
                                   ▼
                       ┌────────────────────────┐
                       │ Deterministic Sorter   │
                       │ (Dependencies -> Due   │
                       │  -> Priority -> Diff)  │
                       └───────────┬────────────┘
                                   │
                                   ▼
                       ┌────────────────────────┐
                       │   Greedy Allocator     │
                       │ (Split multi-hour,     │
                       │  apply inter-buffers)  │
                       └───────────┬────────────┘
                                   │
                                   ▼
                       ┌────────────────────────┐
                       │   SchedulingResult     │
                       │(Blocks, Unscheduled,   │
                       │       Metadata)        │
                       └────────────────────────┘
```

1. **Inputs:**
   - `PlanningContext`: `userId`, `userTimezone`, `energyPattern`, `primaryStruggle`, `planningWindow: { startDate, endDate }`, `tasks: TaskWithDetails[]`, `availability: Availability[]`, `calendarEvents: CalendarEvent[]`, `existingScheduleBlocks: ScheduleBlock[]`, `bufferMinutes: number`.
2. **Outputs:**
   - `scheduleBlocks: ProposedSchedulePlacement[]`: Array of placed blocks with `taskId`, `startTime`, `endTime`, `score`, and human-readable `reason`.
   - `unscheduledTasks: UnscheduledTask[]`: Tasks that could not be placed, categorized by reason (`NO_AVAILABLE_TIME`, `DEADLINE_CONFLICT`, `DEPENDENCY_NOT_COMPLETED`, `INSUFFICIENT_TIME`).
   - `metadata: SchedulingMetadata`: Total tasks placed/unplaced, total minutes scheduled.

### 2.2 Comparison with `PRODUCT.md` Rules

| Dimension | `PRODUCT.md` Rule | Existing Backend Engine Implementation | Status / Gap |
| :--- | :--- | :--- | :--- |
| **Working Hours & Breaks** | 09:00 - 18:00 with mandatory 12:30 - 13:30 break. | Uses `preferences.workHoursStart`/`End` (default 09:00 - 17:00). **No concept of lunch/break window**. | **Missing break window**. |
| **Capacity Caps** | Daily focus capped at 6h. Capped by **remaining weekly target** (`weekly target - done - scheduled`). | Packs into any free open slot without daily or weekly focus target capping. | **Missing target capacity ceiling**. |
| **Fit Tolerance** | A day "fits" when `planned <= target + 10 minutes`. | Binary: task fits into available slot or is rejected as `UnscheduledTask`. | **Missing tolerance banding**. |
| **Suggestion Margin** | Reduced size proposals leave at least 10m free: `reduceTo = floor((free - margin) / factor)`. | Tasks are scheduled at full duration or split across days. No proposal generator. | **Missing suggestion margin rule**. |
| **Calibration Factor** | Median of `(actual / estimate)` over completed tasks. Adjusts every new estimate. | Implemented in `ReflectionService.computeReflection()` but clamped to `[0.75, 2.0]`. | **Present in reflection, not wired to live task estimation**. |
| **Evidence Levels** | `High >= 25, Medium 10-24, Low 6-9, Still learning < 6`. | `evaluateEvidenceLevel()` uses `< 3` (insufficient), `3..6` (weak), `> 6` (actionable). | **Threshold mismatch**. |
| **Learned Signals** | User-toggled behavioral signals that adjust estimates dynamically. | No user toggle store or active signal filter. | **Missing completely**. |
| **Goal Verdicts** | `neededPerWeek = remaining effort / weeks left`. 20h/wk room. `> 1.0` Not realistic, `> 0.75` At risk, else Realistic. | Uses `availableCapacity / workload` with thresholds `1.25` (FEASIBLE) and `1.0` (AT_RISK). | **Inverted ratio & threshold difference**. |
| **Free-Slot Search** | Earliest weekday gap (>= 9:00, before/after break, < 18:00, non-overlapping). | `findAvailableSlotsForDay` lacks break window and next-5m today rule. | **Requires update to match `findFirstSlot`**. |

---

## 3. Metis Adapter Coverage & Computation Allocation

| Metis Hook (`src/data/`) | Backend Data Available | Missing Backend Fields / Logic | Computation Allocation (Phase 12) |
| :--- | :--- | :--- | :--- |
| **`useHomeData()`** | `GET /schedule` (blocks)<br>`GET /reflection/daily` (metrics) | Target comparison (6h/30h/130h), break blocks (12:30-13:30), rebalance proposal card. | **Frontend Selector:** Backend returns raw `ScheduleBlock[]` and `ReflectionMetric`. Frontend pure selector computes focus progress and rebalance slot using `findFirstSlot`. |
| **`usePlanData()`** | `GET /schedule?startDate=...&endDate=...` (blocks) | Available runway hero (`7h 23m`), break blocks, rebalance action. | **Frontend Selector:** Backend returns raw blocks. Frontend pure selector derives multi-day timeline and runway. |
| **`useStatsData()`** | `GET /reflection/weekly`<br>`GET /reflection/insights` | On-time start metric (started within 15m of planned). | **Hybrid:** Backend supplies completion metrics and duration accuracy. Frontend adapts 15m on-time calculation. |
| **`useGoalsData()`** | `GET /goals` (goals & tasks) | 20h/week goal capacity ceiling, priority-ordered rationing. | **Frontend Selector:** Backend returns `Goal[]` with tasks. Frontend selector `evaluateGoalFit` derives weekly needed hours and verdicts. |
| **`useNewGoalData()`** | `POST /goals` | Milestone split without LLM latency; shortfall resolution options ("Reduce scope", "Alternative date"). | **Frontend Selector:** Interactive draft evaluation runs in frontend with instant feedback; final saved goal and tasks post to `POST /goals`. |
| **`useNewTaskData()`** | `POST /tasks`<br>`GET /calendar/events` | Single endpoint returning shortfall resolution proposals ("Reduce scope", "Split task", "Reschedule to Monday"). | **Frontend Selector:** Real-time form evaluation runs in frontend using settings store & `findFirstSlot`; created task posts to `POST /tasks`. |
| **`useLearnedData()`** | `GET /reflection/insights` | User toggle persistence for learned signals; Metis evidence sample bands ($n \ge 25$, etc.). | **Hybrid:** Backend supplies historical median factor and sample count $n$. Preferences store holds toggle states. |
| **`useChatData()`** | `POST /assistant/chat`<br>`POST /assistant/proposals` | Deterministic plan evaluation before LLM response; slot feasibility sentence. | **Backend AI Engine:** Backend assistant handles chat; slot booking mutations execute via `POST /schedule/blocks`. |
| **`useSettings()`** | `GET /users/me/preferences`<br>`PUT /users/me/preferences`<br>`GET /calendar/connections` | Break window (`breakHoursStart`/`End`) and `dailyFocusMinutes` not yet in DB schema. | **Hybrid:** Preferences stored via `PUT /users/me/preferences`; break hours and target minutes stored in `notificationSettings` JSON until schema migration. |

---

## 4. Required Schema Changes & Onboarding Enum Migration

### 4.1 Schema Additions in `UserPreferences`

To natively support the Metis design system without workarounds:
```prisma
model UserPreferences {
  // Existing fields
  id                   String            @id @default(uuid())
  userId               String            @unique
  user                 User              @relation(fields: [userId], references: [id], onDelete: Cascade)
  workHoursStart       String            @default("09:00")
  workHoursEnd         String            @default("18:00") // updated from 17:00
  workDays             String            @default("1,2,3,4,5")
  energyPattern        EnergyPattern     @default(MORNING_BIRD)
  autonomyLevel        AutonomyLevel     @default(SUGGEST_ONLY)
  replanSensitivity    ReplanSensitivity @default(MEDIUM)
  primaryStruggle      PrimaryStruggle?
  notificationsEnabled Boolean           @default(true)
  notificationSettings Json?

  // Proposed Metis additions
  breakHoursStart      String            @default("12:30")
  breakHoursEnd        String            @default("13:30")
  dailyFocusMinutes    Int               @default(360)     // 6 hours
  bufferMinutes        Int               @default(10)      // 10 minutes
  learnedSignals       Json?                               // { overrunAdjustment: true, ... }
}
```

### 4.2 Onboarding Enum Rename Migration Strategy

#### The Conflict
In legacy ZeitPlan:
- Survey Option IDs: `gpa` ("Maintain high GPA"), `research` ("Publish research"), `skills` ("Master new skills").
- Stored as strings or mapped to `TaskCategory` (`STUDY`, `ASSIGNMENT`, etc.).
- `PrimaryStruggle` enum: `PROCRASTINATION`, `INCONSISTENT_ENERGY`, `DEADLINE_ANXIETY`, `EXECUTIVE_DYSFUNCTION`, `OTHER`.
- `EnergyPattern` enum: `MORNING_BIRD`, `NIGHT_OWL`, `AFTERNOON_PEAK`, `BALANCED`.

In Metis:
- Survey copy is modernized: "Core Project Delivery", "Technical & Deep Work", "Capability Growth".
- Energy curves: "Morning Peak", "Afternoon Focus", "Evening Flow", "Balanced / Steady".

#### Safe Migration Architecture
1. **Never Rename Existing DB Enums:** Renaming enum members in PostgreSQL requires risky `ALTER TYPE ... RENAME VALUE` or dropping constraints, which breaks historical rows.
2. **Two-Way Semantic Adapter Layer in Frontend:**
   - User-facing labels display pure Metis copy ("Core Project Delivery").
   - Outgoing API payload maps to legacy accepted identifiers:
     - `core_delivery` $\rightarrow$ `'gpa'`
     - `deep_work` $\rightarrow$ `'research'`
     - `capability_growth` $\rightarrow$ `'skills'`
3. **Backend Schema Dual-Acceptance:**
   - In `backend/src/modules/users/users.validation.ts`, update Zod schemas to accept either the legacy token or the Metis token:
     ```ts
     const PrimaryGoalSchema = z.enum(['gpa', 'research', 'skills', 'core_delivery', 'deep_work', 'capability_growth'])
       .transform((val) => {
         if (val === 'core_delivery') return 'gpa';
         if (val === 'deep_work') return 'research';
         if (val === 'capability_growth') return 'skills';
         return val;
       });
     ```
   - This ensures 100% backwards-compatibility for existing accounts and mobile/legacy clients.

---

## 5. Authentication & Test Strategy

### 5.1 Authentication Flow
- User logs in via `/auth` (`POST /auth/login`).
- Backend responds with `{ user, accessToken, refreshToken }`.
- Frontend stores `accessToken` in `localStorage.getItem('zeitplan_access_token')`.
- [src/lib/api.ts](../frontend/src/lib/api.ts) attaches `Authorization: Bearer <token>` to all requests.
- Refresh token rotation: On `401 Unauthorized`, `api.ts` interceptor calls `POST /auth/refresh` to obtain a fresh access token transparently.

### 5.2 Test Strategy & Seed Data
1. **Isolated Preview Testing (`VITE_METIS_PREVIEW=true`):**
   - Retain mock fixtures in `src/mocks/` for visual regression testing and Playwright accessibility audits (`npm run a11y`).
2. **Contract & Mock Service Worker (MSW) Tests:**
   - Validate that each TanStack Query adapter parses real backend API payloads correctly using Vitest.
3. **Dedicated Integration Seed Script (`backend/prisma/seed.metis.ts`):**
   - Create a clean test user (`test@zeitplan.ai`, local dev-only password) in disposable test setup.
   - Seed realistic Friday, Oct 25 focus blocks matching the design scenarios:
     - "Model Review" block (105 min, 10:45 AM - 12:30 PM).
     - Break block (12:30 PM - 1:30 PM).
     - "Client Onboarding" block.
   - Seed completed tasks with 1.08 actual/estimated ratio to verify Learned page calculations.

---

## 6. Phased Implementation Roadmap (12b through 12h)

```
  Phase 12b              Phase 12c              Phase 12d              Phase 12e              Phase 12f              Phase 12g              Phase 12h
┌─────────────┐        ┌─────────────┐        ┌─────────────┐        ┌─────────────┐        ┌─────────────┐        ┌─────────────┐        ┌─────────────┐
│  Settings   │───────▶│    Goals    │───────▶│ Reflection  │───────▶│  Schedule   │───────▶│  New Task   │───────▶│   AI Chat   │───────▶│  Auth &     │
│ & Prefs     │        │ & New Goal  │        │  & Learned  │        │   & Plan    │        │ Evaluation  │        │  Proposals  │        │ Onboarding  │
└─────────────┘        └─────────────┘        └─────────────┘        └─────────────┘        └─────────────┘        └─────────────┘        └─────────────┘
  (Safest R/W)           (Independent)          (Read-Only)            (Core Shell)           (Atomic Write)         (Streaming AI)         (Production Gate)
```

### Phase 12b: Settings & User Preferences Wiring
- **Target:** `SettingsPage` (`/settings`), `useSettings()`.
- **Wiring:** Read/write `GET /users/me/preferences`, `PUT /users/me/preferences`, `GET /calendar/connections`.
- **Risk:** Very low. Isolated to user preferences.
- **Rollback:** Revert `useSettings` to local Zustand defaults.

### Phase 12c: Goals Directory & New Goal Evaluation
- **Target:** `GoalsPage` (`/goals`), `NewGoalPage` (`/goals/new`), `useGoalsData()`.
- **Wiring:** Read `GET /goals`. Mutation `POST /goals`. Frontend selector computes weekly room & verdicts.
- **Risk:** Low. Independent of real-time schedule collisions.
- **Rollback:** Switch `useGoalsData()` back to `src/mocks/goals.ts`.

### Phase 12d: Analytics, Reflection & Learned Signals
- **Target:** `StatsPage` (`/stats`), `LearnedPage` (`/learned`), `useStatsData()`, `useLearnedData()`.
- **Wiring:** Read `GET /reflection/weekly` and `GET /reflection/insights`. Store signal toggles in preferences JSON.
- **Risk:** Low. Pure read-only analytical surfaces.
- **Rollback:** Revert data adapters to mock metrics.

### Phase 12e: Schedule & Plan Multi-Day Timeline
- **Target:** `HomePage` (`/`), `PlanPage` (`/plan`), `useHomeData()`, `usePlanData()`.
- **Wiring:** Read `GET /schedule?startDate=...&endDate=...`. Rebalance action calls `PUT /schedule/blocks/:id`.
- **Risk:** Medium. Core day-to-day timeline view; requires timezone alignment.
- **Rollback:** Fall back to `src/mocks/home.ts` and `src/mocks/plan.ts`.

### Phase 12f: Task Evaluation & Creation
- **Target:** `NewTaskPage` (`/new-task`), `useNewTaskData()`.
- **Wiring:** Query `GET /calendar/events` for conflicts. Create task via `POST /tasks`. Placement via `POST /schedule/blocks`.
- **Risk:** Medium. Requires atomic slot placement.
- **Rollback:** Keep interactive selector in frontend, revert create task mutation.

### Phase 12g: Conversational AI Chat & Action Proposals
- **Target:** `ChatPage` (`/chat`), `useChatData()`.
- **Wiring:** `POST /assistant/chat` and `POST /assistant/proposals/:id/confirm`.
- **Risk:** Medium/High. Involves LLM responses, token limits, and calendar proposal execution.
- **Rollback:** Fall back to mock assistant responses.

### Phase 12h: Production Auth & Onboarding Gate
- **Target:** `AuthPage` (`/auth`), `OnboardingPage` (`/onboarding`).
- **Wiring:** End-to-end account creation, survey persistence (`POST /users/onboarding/complete`), and redirection to Metis shell (`/`).
- **Risk:** High (primary gate into application).
- **Rollback:** Maintain legacy fallback routes (`/legacy/*`).

---

## 7. Legacy File Deprecation Roadmap

As each sub-phase is validated and approved, legacy files under `frontend/src/` become safely deletable:

| Completed Phase | Safely Deletable Legacy Pages | Safely Deletable Legacy Components / Hooks |
| :--- | :--- | :--- |
| **After Phase 12b** | `frontend/src/pages/ProfilePage.tsx` | `frontend/src/components/profile/*`<br>`frontend/src/hooks/useUserSettings.ts` |
| **After Phase 12c** | `frontend/src/pages/GoalsTasksPage.tsx` (goals section) | Legacy goal modals under `components/modals/*` |
| **After Phase 12d** | `frontend/src/pages/ReflectionPage.tsx` | `frontend/src/hooks/useReflectionMetrics.ts` |
| **After Phase 12e** | `frontend/src/pages/HomePage.tsx`<br>`frontend/src/pages/PlannerPage.tsx` | `frontend/src/components/layout/Navbar.tsx`<br>`frontend/src/components/layout/Sidebar.tsx`<br>`frontend/src/components/layout/MobileNav.tsx`<br>`frontend/src/hooks/useScheduleQuality.ts` |
| **After Phase 12f** | `frontend/src/pages/TaskDetailModal.tsx`<br>`frontend/src/pages/GoalsTasksPage.tsx` (tasks section) | Legacy task creation modals |
| **After Phase 12g** | `frontend/src/pages/AssistantPage.tsx` | `frontend/src/hooks/useAssistant.ts` |
| **After Phase 12h** | Legacy routing aliases (`/legacy/*`) | `frontend/src/lib/themeDefinitions.ts`<br>`frontend/src/components/ui/RibbonBlob3D.tsx`<br>`frontend/src/components/ui/GlassButton.tsx`<br>`frontend/src/components/ui/ShapeGrid.tsx` |

---

## 8. Summary of Action Items for Review

1. **Review Onboarding Enum Adaptation:** Confirm agreement with the two-way frontend adapter approach (preserving database values `'gpa'`, `'research'`, `'skills'` while displaying Metis copy).
2. **Review Computation Strategy:** Confirm agreement that pure interactive calculators (`evaluateTask`, `evaluateGoalFit`, `findFirstSlot`) remain in the frontend for instantaneous typing feedback, with the backend acting as the authoritative record store.
3. **Approve Phase 12b Kickoff:** Authorize proceeding with Phase 12b (Settings & User Preferences wiring).
