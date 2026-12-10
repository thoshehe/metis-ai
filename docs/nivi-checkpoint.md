# Nivi stabilization checkpoint

## What runs

An authenticated request from the Nivi composer carries a client-generated request UUID. The streaming and JSON endpoints share that UUID. PostgreSQL owns the conversation, user message and completed reply. A retry can recover a completed reply. A retry during an unfinished request receives an in-progress error. An interrupted process can leave a user message without a reply. Refresh and inspect the conversation before starting a new request.

The agent classifies the request, exposes tools appropriate to intent and autonomy, checks each returned tool name and limits reasoning to eight steps. Task feasibility uses the same deterministic computation as plan generation. The preview reads account timezone, saved work days and hours, fixed events, existing sessions, task estimates and deadlines. Only generation persists placements. A feasibility answer without a successful fit lookup requests clarification.

```mermaid
sequenceDiagram
  actor S as Student
  participant UI as Nivi UI
  participant API as Assistant API
  participant A as AI agent
  participant P as Configured provider
  participant T as Scheduler or proposal service
  participant DB as PostgreSQL
  S->>UI: Send message
  UI->>API: Authenticated stream + request UUID
  API->>DB: Resolve owned session and record request
  API->>A: Conversation and permitted tools
  A->>P: Request model turn
  alt Conversation
    P-->>A: Conversational response
  else Task feasibility
    P-->>A: Look up task and check fit
    A->>T: Preview until cutoff
    T->>DB: Read owned planning inputs
    T-->>A: Placements and unplaced minutes
    A->>P: Supply planner result
    P-->>A: Explain the result
  else Requested change in Suggest-only
    P-->>A: Propose actions
    A->>T: Validate actions
    T->>DB: Save pending proposal
    T-->>A: Review card
  end
  A-->>API: Reply or review card
  API->>DB: Persist assistant reply
  API-->>UI: Complete response
  opt Student confirms
    S->>UI: Confirm changes
    UI->>API: Proposal ID and confirmation token
    API->>T: Check owner, mode, token, expiry and status
    T->>DB: Claim, run actions, record results and update chat atomically
    T-->>UI: Committed outcome via API
  end
```

## Reliability and corrected defects

| Severity | Finding and correction | Evidence |
|---|---|---|
| High | Finalization previously happened after independent domain commits. A database transaction now includes the conditional claim, domain writes, per-action outcomes and chat update. PostgreSQL savepoints preserve successful independent actions when a sibling fails. A transaction-level failure rolls back the batch and leaves it retryable. | Proposal suite forces finalization to fail after a task insert, then races two retries. Mixed-result, expiry, ownership, invalid token, supersession and cancellation cases remain covered. |
| High | EOF could finish an incomplete provider call and the deadline previously stopped at response headers. Gemini streaming now keeps its deadline through body consumption, requires a terminal STOP and defers tool dispatch. A failed attempt that has emitted text cannot continue on another model. | Offline provider transport regressions exercise 503 then fallback success and a truncated tool call. |
| High | A general capacity estimate previously told the student that 690 minutes were available. The task-fit tool now runs the scheduler in preview mode. Feasibility routing withholds an answer until the fit tool succeeds or asks the student to clarify. | Friday PostgreSQL fixture and previous live UI trace. |
| Medium | A review card exposed model instructions and omitted details. The review shows student-facing text, duration and a localized deadline. Completed proposals persist their result in the conversation. Invalidated proposals no longer present an actionable review after reload. | Prior live review and current mock-provider Edge keyboard, database and reload checks. |
| Medium | Raw tool parameters and upstream error bodies could reach logs or replies. Tool telemetry uses names and outcome. Provider errors expose status or a generic client message. | Source review and deterministic error-path evaluations. |
| Medium | Two synchronous submits could precede React's disabled state. The hook now claims an in-flight ref immediately. The server reuses a completed logical request and confirmation uses a conditional database claim. | Chat request/confirmation source review and database replay tests. |

New proposals serialize supersession per user. The 10-minute expiry, account ownership, token and current autonomy are checked server-side. Replays of confirmed proposals return stored results. An all-failed batch remains failed. Existing historical proposals already stuck in EXECUTING need inspection before any manual recovery. The transaction has a 60-second deadline, so a slow domain operation can require retry. Model text alone cannot confirm a proposal.

## Provider evidence

The current configuration selects Gemini `gemini-3.8-flash`, followed by `gemini-3.5-flash` and `gemini-3.1-flash-lite`. The model list comes from runtime configuration. The Gemini stream has 45 seconds per attempt. A transient failure can try another configured model and then the configured DeepSeek fallback when available. A successful Gemini stream logs the selected model and whether it was a model fallback. Timing out does not establish whether the delay was in transit or at the provider. Checkpoint verification made no paid requests and did not change models or increase the provider timeout.

**Previous live evidence.** Authenticated Edge requests reached Google's streaming endpoint. The primary timed out or returned 503. The hosted 3.5 fallback returned HTTP 200 for the greeting, proposed task and planner-grounded explanation. Review preceded the write, replay left one task, and the final explanation reported 60 minutes unplaced. The revised transport has current offline coverage only. Third-model availability, current provider latency, and Google Calendar connectivity are unverified.

## Viva reproduction

Use a disposable PostgreSQL database and fresh Suggest-only account. Keep real credentials in the normal backend environment. Live verification is a deliberate manual run, outside the deterministic suite.

1. Set Asia/Kolkata, Friday only, 18:00–21:00. Choose an upcoming Friday with no earlier eligible work window.
2. In Nivi, ask “hey, what can you help me plan?” Check for a relevant answer. Task, proposal and block counts should stay at zero.
3. Ask for a 60-minute database revision task due that Friday at 18:00. Check title, duration and local cutoff in the review. Confirm once and reload. Inspect the owned task and replay the same authenticated confirmation in the disposable environment. The task count should stay at one. Keep the token private.
4. In that conversation ask “Can I finish this by Friday at six? If it doesn’t fit, tell me why.” Check for a successful `check_task_fit`, a 60-minute shortfall and unchanged blocks. For live attribution, record only model, HTTP status and tool names. A greeting, streamed text, or a plausible answer alone cannot identify its provider.

## Current verification

Database-backed suites run with the mock provider and a fresh schema per suite in an isolated PostgreSQL cluster. The Friday fixture fixes its dates and timezone. The injected PostgreSQL exception in the rollback tests is expected.

| Command or check | Observed result |
|---|---|
| Backend `test:unit` | 27/27 |
| Backend `test:proposals` | 58/58 |
| Backend `test:nivi-crud` | 34/34 |
| Backend `test:e2e` | 55/55 over 16 scenarios |
| Backend `test:eval` | 48/48 including simulated provider transport |
| Backend `test:phase6`, `test:phase7` | 58/58 and 69/69 |
| `tsx tests/friday.planning.test.ts` in backend | Passed Friday shortfall, placement, no-write preview, rollback and retry |
| `npm run test --prefix frontend` | 181/181 in 28 files |
| `npm run lint --prefix backend`, `npm run lint --prefix frontend` | Both strict TypeScript checks passed |
| `npm run build --prefix backend`, `npm run build --prefix frontend` | Both passed. Vite reports a large bundle warning. |
| `npm run a11y` | 13 route/state cases, zero axe violations |
| Authenticated Edge, mock provider | Truncated SSE retried exactly once using the same logical request. One proposal and one task persisted. Keyboard review and confirmation, confirmed history after reload, localized deadline, cancelled history, zero axe violations on review, and legacy planner smoke passed. |
| Formatting | `git diff --check`. No independent formatter script is defined. |

The exact staged source was exported without unstaged files. Both strict typechecks, both production builds, frontend tests, all backend suites in the table, and the authenticated Edge checks passed on that snapshot. The preview accessibility command ran on the working checkout. The production bundle scan found no demo password marker.

For the separate Google Calendar verification phase, provision a dedicated Google test calendar and OAuth test user, agree on scopes and redirect URLs, and define acceptance checks for consent, revocation, timezone handling and duplicate sync. No Google Calendar connection was exercised in this checkpoint.

## File inventory

The table covers every dirty path encountered and the checkpoint document itself. UI means frontend presentation and routing. Confirmation includes proposal handling and its persistence boundary. The earlier goal-review and legacy work remains separately reviewable.

| Path | Area | Reason | Disposition |
|---|---|---|---|
| `backend/src/app.ts` | UI | Serve HTML deep links before unversioned JSON routes. | Checkpoint |
| `backend/src/core/database/prisma.ts` | Confirmation | Bind domain writes to the confirmation transaction. | Checkpoint |
| `backend/src/core/logging/logger.ts` | AI | Log tool names, elapsed time and outcome without prompts or arguments. | Checkpoint |
| `backend/src/core/utils/date.ts` | Scheduler | Calculate local day and week boundaries, including DST. | Checkpoint |
| `backend/src/engines/ai/llm.client.ts` | AI | Bound hosted attempts, validate completed streams, retain tool parts and run deterministic offline proposals. | Checkpoint |
| `backend/src/engines/scheduler/scheduler.engine.ts` | Scheduler | Apply saved work windows during placement. | Checkpoint |
| `backend/src/engines/scheduler/slot.utils.ts` | Scheduler | Construct eligible local-time slots and exclude conflicts. | Checkpoint |
| `backend/src/engines/scheduler/types.ts` | Scheduler | Carry the saved work schedule in the planning context. | Checkpoint |
| `backend/src/modules/assistant/assistant.agent.ts` | AI | Filter tools by intent and autonomy and require a successful task-fit check for a feasibility answer. | Checkpoint |
| `backend/src/modules/assistant/assistant.context.ts` | AI | Route task-fit questions and describe the confirmation boundary to the model. | Checkpoint |
| `backend/src/modules/assistant/assistant.controller.ts` | AI | Share logical request IDs across transports and return safe stream errors. | Checkpoint |
| `backend/src/modules/assistant/assistant.memory.ts` | AI | Remove preference keys from diagnostic messages. | Checkpoint |
| `backend/src/modules/assistant/assistant.proposal.service.ts` | Confirmation | Serialize supersession, claim and execute atomically, and persist outcomes. | Checkpoint |
| `backend/src/modules/assistant/assistant.service.ts` | AI | Scope sessions and chat replays to the owner, recover completed replies and reconcile stale review cards. | Checkpoint |
| `backend/src/modules/assistant/assistant.tools.ts` | AI | Expose a read-only task-fit tool and student-facing proposal feedback. | Checkpoint |
| `backend/src/modules/assistant/assistant.validation.ts` | AI | Validate the optional chat request UUID. | Checkpoint |
| `backend/src/modules/calendar/calendar.service.ts` | Scheduler | Handle fixed local events and relation ownership. | Checkpoint |
| `backend/src/modules/goals/goalPlanning.service.ts` | Scheduler | Earlier goal decomposition, review and feasibility workflow. | Preserved outside commit |
| `backend/src/modules/goals/goals.controller.ts` | Scheduler | Earlier reviewed-goal API handler. | Preserved outside commit |
| `backend/src/modules/goals/goals.routes.ts` | Scheduler | Earlier reviewed-goal route. | Preserved outside commit |
| `backend/src/modules/goals/goals.service.ts` | Confirmation | Verify course ownership before goal mutations. | Checkpoint |
| `backend/src/modules/goals/goals.validation.ts` | Scheduler | Earlier reviewed-goal request schema. | Preserved outside commit |
| `backend/src/modules/planner/planner.service.ts` | Scheduler | Share deterministic computation between preview and committed generation. | Checkpoint |
| `backend/src/modules/planner/replanning.service.ts` | Scheduler | Scope missed-session repair and make retry return the original event. | Checkpoint |
| `backend/src/modules/proactive/proactive.service.ts` | Scheduler | Ground duration-risk evaluation and report the correct overrun percentage. | Checkpoint |
| `backend/src/modules/reflection/reflection.service.ts` | Scheduler | Derive planning factors from measured tasks. | Checkpoint |
| `backend/src/modules/reflection/reflection.types.ts` | Scheduler | Expose the measured task count. | Checkpoint |
| `backend/src/modules/schedule/schedule.service.ts` | Scheduler | Group blocks by local day and reuse the deterministic planner. | Checkpoint |
| `backend/src/modules/tasks/tasks.service.ts` | Confirmation | Scope task relations, completion and retry to owned records. | Checkpoint |
| `backend/src/modules/tasks/tasks.validation.ts` | Confirmation | Accept the session identifier for measured completion. | Checkpoint |
| `backend/tests/ai.eval.test.ts` | Testing | Exercise model policy and transport fallback using deterministic responses. | Checkpoint |
| `backend/tests/assistant.proposals.test.ts` | Testing | Inject a finalization failure and race two confirmations on PostgreSQL. | Checkpoint |
| `backend/tests/capstone.full_flow.test.ts` | Testing | Validate HTTP response shapes in the strict backend test build. | Checkpoint |
| `backend/tests/e2e.scenarios.test.ts` | Testing | Exercise confirmation and honest failure in the end-to-end scenarios. | Checkpoint |
| `backend/tests/friday.planning.test.ts` | Testing | Check Friday cutoff, preview, repair rollback and replay against PostgreSQL. | Checkpoint |
| `backend/tests/onboarding.submission.test.ts` | Testing | Supply the signup timezone in the strict fixture. | Checkpoint |
| `backend/tests/phase6.proactive.test.ts` | Testing | Verify duration-risk arithmetic with valid enum and metadata assertions. | Checkpoint |
| `backend/tests/phase7.goal_planning.test.ts` | Testing | Bring fixtures and cleanup into line with the current goal and Prisma contracts. | Checkpoint |
| `frontend/src/App.tsx` | UI | Mount authenticated Nivi, schedule and insight routes. Independent create-screen wiring stays in the working tree. | Partial route diff |
| `frontend/src/components/layout/Sidebar.tsx` | UI | Earlier legacy sidebar contrast adjustments. | Preserved outside commit |
| `frontend/src/components/ui/CalendarGrid.tsx` | UI | Earlier legacy calendar contrast adjustments. | Preserved outside commit |
| `frontend/src/components/ui/ReplanHistory.tsx` | UI | Earlier legacy replan-history contrast adjustments. | Preserved outside commit |
| `frontend/src/data/settings.ts` | UI | Load and save account work days and hours used in the demo. | Checkpoint |
| `frontend/src/data/shell.ts` | UI | Show the authenticated student in the navigation shell. | Checkpoint |
| `frontend/src/hooks/useAssistant.ts` | Confirmation | Reuse chat request IDs across retries and guard immediate double submission. | Checkpoint |
| `frontend/src/hooks/useAuth.ts` | UI | Clear account queries and revoke the refresh token at sign-out. | Checkpoint |
| `frontend/src/hooks/useGoals.ts` | UI | Earlier legacy goals API corrections. | Preserved outside commit |
| `frontend/src/hooks/useReflectionMetrics.ts` | UI | Earlier legacy reflection response mapping. | Preserved outside commit |
| `frontend/src/hooks/useSchedule.ts` | UI | Earlier legacy today/week API correction. | Preserved outside commit |
| `frontend/src/hooks/useTasks.ts` | UI | Earlier legacy task methods and response mapping. | Preserved outside commit |
| `frontend/src/lib/api.ts` | AI | Detect incomplete chat streams and prevent obsolete token refresh after account changes. | Checkpoint |
| `frontend/src/pages/AuthPage.tsx` | UI | Authenticated account entry and onboarding navigation. | Checkpoint |
| `frontend/src/pages/GoalsTasksPage.tsx` | UI | Earlier legacy goal/task controls. | Preserved outside commit |
| `frontend/src/pages/OnboardingPage.tsx` | UI | Save the student's timezone during onboarding. | Checkpoint |
| `frontend/src/pages/PlannerPage.tsx` | UI | Earlier legacy planner and accessibility changes. | Preserved outside commit |
| `frontend/src/pages/ProfilePage.tsx` | UI | Earlier legacy profile cleanup. | Preserved outside commit |
| `frontend/src/pages/ReflectionPage.tsx` | UI | Earlier legacy measured-reflection display. | Preserved outside commit |
| `frontend/src/pages/metis/HomePage.tsx` | UI | Earlier preview navigation to new task. | Preserved outside commit |
| `frontend/src/pages/metis/SettingsPage.tsx` | UI | Display persisted working windows, timezone, autonomy and fixed classes. | Checkpoint |
| `frontend/src/pages/metis/AccountCreate.tsx` | UI | Earlier task and reviewed-goal creation workflow. | Preserved outside commit |
| `frontend/src/pages/metis/AccountInsights.tsx` | UI | Display authenticated chat, proposal duration and localized due date, feedback and account insights. | Checkpoint |
| `frontend/src/pages/metis/AccountSchedule.tsx` | UI | Show persisted sessions and pending tasks used to inspect the demo outcome. | Checkpoint |
| `frontend/src/pages/metis/ClassSchedule.tsx` | UI | Manage fixed classes alongside planning preferences. | Checkpoint |
| `frontend/src/test/AuthPage.test.tsx` | Testing | Verify account entry behavior. | Checkpoint |
| `frontend/src/test/OnboardingPage.test.tsx` | Testing | Verify the revised onboarding behavior. | Checkpoint |
| `frontend/src/test/SettingsPage.test.tsx` | Testing | Verify persisted preferences and development preview. | Checkpoint |
| `scripts/a11y.mjs` | Testing | Require the intended URL and visible heading before auditing. | Checkpoint |
| `docs/wiring-plan.md` | Documentation | Pre-existing user-owned wiring plan, kept untracked. | Preserved outside commit |
| `docs/nivi-checkpoint.md` | Documentation | Architecture, evidence, limitations, reproducible demo and file inventory. | Checkpoint |
