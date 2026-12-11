# Metis — Adaptive Planning & Scheduling System

> **Project Status:** **Actively in development.** Metis is an active full-stack engineering project under ongoing migration from its legacy codebase (`ZeitPlan` / `Plandule`) to the redesigned **Metis** architecture. Core backend APIs, deterministic scheduling, transactional human-in-the-loop proposals, and authenticated live workflows are implemented alongside mock-backed development previews (`VITE_METIS_PREVIEW=true`). Some screens and external calendar OAuth integrations remain under active development (see [Current Limitations](#current-limitations)).

**Metis** is a full-stack planning and scheduling system powered by a **deterministic constraint scheduler** and **Nivi**, a plan-aware AI assistant with human-in-the-loop confirmation. Instead of letting an LLM guess timestamps or mutate calendars directly, Metis separates natural-language reasoning from deterministic time-slot computation and commits database mutations through transactional, token-verified action proposals.

---

## Problem Statement

Traditional to-do lists and calendar apps assume every plan fits if you ignore duration drift, fixed commitments, and limited daily focus capacity. Conversely, naive LLM-based planners frequently hallucinate available time slots, overwrite existing commitments, or apply silent changes without user approval.

Students and knowledge workers need a planning system that:
1. Evaluates whether a new task or multi-week goal actually fits inside real working hours, fixed classes/events, and remaining focus capacity.
2. Uses deterministic constraint math—not generative guesses—to calculate free slots, deadlines, and schedule repairs.
3. Keeps humans in control of every calendar mutation through inspectable, atomic proposals and explicit autonomy modes.

## Product Vision

Metis treats realistic capacity checking as the primary planning interface:
- **Deterministic numbers, conversational clarity:** All slot placement, dependency ordering, backward deadline derivation, and feasibility ratios are computed deterministically; **Nivi** translates those numbers into plain-language explanations and structured proposals.
- **Calibrated over time:** Completed tasks build an empirical duration-calibration profile (median actual vs. estimated ratio) and adherence metrics so future schedules reflect real execution patterns rather than optimistic estimates.
- **Explicit autonomy boundaries:** Users choose between `MANUAL` (analysis only, zero proposals or mutations), `SUGGEST_ONLY` (default human-in-the-loop confirmation before writes), and `AUTO_SCHEDULE`.
- **High-contrast monochrome UI:** A calm, distraction-free neutral interface built with Geist, JetBrains Mono (`tabular-nums`), and Lucide icons.

---

## Implemented Functionality

### Backend (`backend/`)
- **JWT Authentication & Session Security:** Signup, login, SHA-256 hashed refresh token rotation, logout revocation, `bcryptjs` password hashing, Zod request validation, Helmet headers, and tiered `express-rate-limit` middleware.
- **Deterministic Constraint Scheduler (`ConstraintSchedulerEngine`):** Timezone- and DST-aware slot carving (`planningSlots`, `subtractIntervals`), working-hours and `Availability` filtering, fixed `CalendarEvent` and locked `ScheduleBlock` preservation, priority + exam-urgency sorting, struggle-conditioned buffers, preview-only simulation (`previewPlan`), and idempotent block generation (`generatePlan`).
- **Adaptive Replanning & Audit Trail:** Missed-session repair and conflict-triggered replanning (`ReplanningService`) with idempotent replay guards, `ReplanEvent` audit records, accept/undo workflows, and rollback safety on failure.
- **Nivi AI Assistant (`AssistantAgent` & `AssistantService`):**
  - Request-scoped intent classification (`CASUAL_CHAT`, `TASK_FEASIBILITY`, `PLANNER_READ`, `TASK_MUTATION`, `GOAL_OPERATION`, `SCHEDULE_PLAN`, `MEMORY_OPERATION`).
  - Autonomy-gated tool exposure (e.g., `MANUAL` mode strips write/proposal tools).
  - Read-only `check_task_fit` tool powered by `PlannerService.previewPlan` before answering feasibility questions.
  - Multi-provider LLM client (`LLMClient`) supporting Google Gemini (with configured model fallback chain), OpenAI-compatible DeepSeek endpoints, OpenAI, Anthropic, and a deterministic offline `mock` provider.
  - Server-Sent Events (SSE) streaming (`/assistant/chat/stream`) with `requestId` deduplication and synchronous fallback.
- **Human-in-the-Loop Action Proposals (`AssistantProposalService`):** Single-pending proposal supersession via PostgreSQL advisory locks (`pg_advisory_xact_lock`), 24-byte single-use `confirmationToken`, 10-minute expiration, `withProposalTransaction` atomic execution, and per-action PostgreSQL `SAVEPOINT` isolation.
- **Goal Decomposition & Feasibility (`GoalPlanningService`):** Pluggable goal decomposition (`mock` heuristic or LLM JSON generation), Kahn's topological cycle detection, backward deadline derivation with review buffers, and workload-vs-capacity feasibility classification.
- **Reflection & Proactive Risk Analysis:** Daily/weekly adherence calculation, outlier-resistant median duration calibration (`ReflectionService`), and proactive risk checks (`ProactivePlanningController`).
- **Domain CRUD Modules:** Users & preferences, onboarding completion, courses, goals, tasks (with dependency relations), schedule blocks, weekly availability windows, and local calendar event storage.

### Frontend (`frontend/`)
- **Dual-Mode Metis Client (`App.tsx`):**
  - **Authenticated Live Mode:** Connects via JWT + `/api/v1` proxy to live PostgreSQL-backed views for Authentication (`/auth`), 6-step Onboarding (`/onboarding`), Today & Week Schedule (`/`, `/plan`), Goals Directory (`/goals`), Nivi AI Chat with pending proposal confirmation (`/chat`), Weekly Reflection (`/stats`, `/learned`), and Preferences + Fixed Classes (`/settings`).
  - **Development Preview Mode (`VITE_METIS_PREVIEW=true`):** Dev-only mock-backed views (`import.meta.env.DEV`) demonstrating the target Metis UX for Home, Plan, Goals, New Task, New Goal, Stats, What Metis learned, AI Chat, Settings, and `/dev/components`. Automatically eliminated from production builds.
  - **Legacy Route Preservation (`/legacy/*`):** Earlier UI screens remain isolated under `/legacy/*` during incremental Phase 12 backend wiring.
- **Monochrome Neutral Design System:** Scoped `.metis-app` / `metis-*` palette (`#FAF9F9` canvas, `#FFFFFF` cards, `#F4F3F3` subtle surfaces, `#E3E2E2` decorative borders, `#747878` 3:1 control borders, `#1A1C1C` primary text, `#5E5E5E` secondary text, `#000000` primary actions/single inverted insight card), self-hosted Geist & JetBrains Mono fonts, Radix UI dialogs/dropdowns/tooltips, and responsive mobile drawer navigation below `1024px`.

---

## Planned Functionality

- Complete Phase 12 live backend wiring so all rich Metis frontend surfaces (timeline visualization, inline shortfall resolution cards, goal weekly-room rationing, and client-side form calculators) read and persist directly to PostgreSQL without falling back to compact live placeholders.
- Live Google Calendar and Microsoft Outlook OAuth 2.0 callback exchange, encrypted token storage, and bidirectional external calendar sync (current `/calendar/connect` and `/calendar/sync` endpoints store local/mock tokens and sample events).
- Security hardening prior to public deployment (removing the dev password fallback edge case in `auth.service.ts`, enforcing mandatory JWT secrets in production, tightening CORS origins, and password reset flows).
- Retirement and cleanup of quarantined `/legacy/*` routes once full parity is verified.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript 5.7, Vite 6, Tailwind CSS 3.4, React Router v6, TanStack React Query v5, React Hook Form + Zod, Radix UI (`Dialog`, `DropdownMenu`, `Tooltip`), `lucide-react`, `@fontsource-variable/geist`, `@fontsource-variable/jetbrains-mono`, `framer-motion` / `motion`, `react-markdown` |
| **Backend** | Node.js (v20+), TypeScript 5.7, Express 4, Zod, `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`, `express-rate-limit`, `morgan`, `tsx` |
| **Database & ORM** | PostgreSQL, Prisma ORM 6 (`@prisma/client`) |
| **AI Providers** | Pluggable `LLMClient`: Google Gemini (`gemini-3.8-flash` + fallbacks), DeepSeek (OpenAI-compatible endpoint), OpenAI, Anthropic, and deterministic offline `mock` provider |
| **Testing & QA** | Vitest, Testing Library (`@testing-library/react`, `jest-dom`, `user-event`), `jsdom`, `tsx` integration/E2E scripts, `playwright-core`, `@axe-core/playwright` |

---

## System Architecture

```mermaid
flowchart TB
  subgraph Client["Frontend SPA (React 18 + Vite + Tailwind)"]
    UI["Metis UI (.metis-app)"]
    Auth["Auth & Token Refresh (api.ts)"]
    Preview["Dev Preview Selectors (VITE_METIS_PREVIEW=true)"]
  end

  subgraph API["Backend Express Server (/api/v1)"]
    MW["Helmet, CORS, Rate Limiter, Zod Validation, JWT Auth"]
    Domain["Domain Modules (Goals, Tasks, Schedule, Reflection, Users, Calendar)"]
    Scheduler["ConstraintSchedulerEngine (Deterministic Slot & Feasibility Engine)"]
    Nivi["Nivi Assistant (Intent Classifier, Context Builder, 8-Step Agent)"]
    Proposals["AssistantProposalService (Token, Expiry, Savepoints, Advisory Lock)"]
  end

  subgraph Data["Persistence & External Services"]
    DB[("PostgreSQL via Prisma ORM")]
    LLM["LLM Providers (Gemini / DeepSeek / OpenAI / Anthropic / Mock)"]
  end

  UI --> Auth
  UI -. "DEV only" .-> Preview
  Auth -->|"HTTPS JSON & SSE"| MW
  MW --> Domain
  MW --> Nivi
  MW --> Proposals
  Domain --> Scheduler
  Nivi -->|"Read-only check_task_fit"| Scheduler
  Nivi -->|"Structured tool calls"| LLM
  Nivi -->|"proposeActions"| Proposals
  Proposals -->|"withProposalTransaction"| DB
  Domain --> DB
```

---

## Nivi AI Assistant Architecture

Nivi is implemented across `backend/src/modules/assistant/` and `backend/src/engines/ai/`:

1. **Logical Request Deduplication:** Each composer submission attaches a client-generated `requestId` UUID shared across SSE streaming (`/assistant/chat/stream`) and synchronous fallback (`/assistant/chat`). Retries recover completed replies or report in-progress conflicts rather than duplicating turns.
2. **Intent Classification (`AssistantContextBuilder.classifyIntent`):** Routes incoming messages into `CASUAL_CHAT`, `TASK_FEASIBILITY`, `PLANNER_READ`, `TASK_MUTATION`, `GOAL_OPERATION`, `SCHEDULE_PLAN`, or `MEMORY_OPERATION`.
3. **Proportional Context & Tool Filtering (`getFilteredTools` + `AutonomyLevel`):**
   - `CASUAL_CHAT` exposes zero tools.
   - `TASK_FEASIBILITY` restricts tools to `getTasks` and read-only `check_task_fit`, and suppresses speculative text until `check_task_fit` succeeds.
   - `PLANNER_READ` exposes read-only retrieval tools.
   - Mutation intents honor `UserPreferences.autonomyLevel`: `MANUAL` exposes read tools only; `SUGGEST_ONLY` requires `proposeActions` (halting the agent loop immediately once a proposal is staged); `AUTO_SCHEDULE` additionally permits schedule generation.
4. **Bounded Multi-Step Loop (`AssistantAgent.runAgent`):** Executes up to 8 reasoning/tool steps with loop-cycle detection, redacting internal prompts and tool arguments from diagnostic logs (`Logger.logAIRequest`).
5. **Provider Resilience (`LLMClient`):** Supports streaming and structured JSON generation with exponential backoff retries (`429`/`503`), configured Gemini model fallbacks, and transient fallback to an OpenAI-compatible DeepSeek endpoint—plus an offline `mock` provider that exercises the exact same `proposeActions` proposal boundary.

---

## Deterministic Scheduling Engine

Implemented in `backend/src/engines/scheduler/` (`ConstraintSchedulerEngine` and `slot.utils.ts`):

- **Time-Window & Timezone Fidelity:** Uses IANA timezones (`wallClockInstant`, `getIsoDateInTimezone`, `getDateRangeBounds`) to build local-day boundaries accurately across DST transitions.
- **Constraint Carving (`planningSlots`):** Starts from recurring `Availability` windows (or `UserPreferences` working hours/days when availability rows are absent) and subtracts all non-negotiable intervals (`CalendarEvent`, locked `ScheduleBlock`, completed/missed blocks, and manual blocks) via `subtractIntervals`.
- **Deterministic Sorting & Buffers:** Sorts candidate tasks by course exam proximity (`<= 3` days, `<= 7` days), priority (`URGENT` to `LOW`), deadlines, and prerequisite completion state, applying struggle-conditioned buffers (`resolveStruggleStrategy`) and optional empirical duration calibration factors from `ReflectionService`.
- **Preview vs. Idempotent Commit:** `PlannerService.previewPlan` computes placements and unplaced minutes strictly in memory (used by Nivi's `check_task_fit` and `/goals/:id/preview`), whereas `PlannerService.generatePlan` atomically replaces unlocked `AI`-sourced `PLANNED` blocks inside the requested window.

---

## Human-in-the-Loop Action Confirmation

Every state-changing action proposed by Nivi goes through `AssistantProposalService` (`ActionProposal` table):

```mermaid
sequenceDiagram
  actor U as User
  participant UI as Metis Chat UI
  participant API as Assistant API
  participant Agent as Nivi Agent
  participant Prop as Proposal Service
  participant DB as PostgreSQL

  U->>UI: Request schedule or task change
  UI->>API: POST /assistant/chat/stream (requestId)
  API->>Agent: Classify intent and filter tools by AutonomyLevel
  Agent->>Prop: proposeActions(actions)
  Prop->>DB: pg_advisory_xact_lock + supersede prior PENDING + create PENDING proposal
  Prop-->>UI: Action card (proposalId, single-use confirmationToken, 10m TTL)
  U->>UI: Click Confirm changes
  UI->>API: POST /assistant/proposals/:id/confirm (confirmationToken)
  API->>Prop: Validate owner, token, expiry, and non-MANUAL autonomy
  Prop->>DB: Claim PENDING -> EXECUTING + SAVEPOINT per action + update chat card
  DB-->>UI: Committed results (CONFIRMED / FAILED)
```

---

## Transactional Reliability & Failure Handling

- **Scoped Proposal Transactions (`withProposalTransaction`):** Uses Node's `AsyncLocalStorage` in `backend/src/core/database/prisma.ts` to wrap Prisma's exported client in a `Proxy`. Existing domain services (`TasksService`, `GoalsService`, `ScheduleService`, `AssistantMemoryService`) automatically join the caller's 60-second PostgreSQL transaction without duplicating transaction plumbing.
- **Per-Action PostgreSQL Savepoints:** Inside `confirmProposal`, each action executes between `SAVEPOINT proposal_action` and `RELEASE SAVEPOINT proposal_action`. If one action fails validation or domain checks, `ROLLBACK TO SAVEPOINT` isolates the failure so independent sibling actions can still succeed (`CONFIRMED` with mixed `ActionResult` statuses) or mark the batch `FAILED` if all fail.
- **Atomic Concurrency Guard:** Confirmation updates status conditionally (`WHERE id = ... AND userId = ... AND status = 'PENDING' AND expiresAt > now()`), preventing duplicate execution under concurrent double-clicks or replays.
- **Atomic Replan Rollback:** `ReplanningService` executes missed-block marking, replacement scheduling, and `ReplanEvent` auditing inside a transaction, rolling back cleanly if downstream inserts fail.
- **Reload Reconciliation:** `AssistantService.getSessionById` reconciles stale `PENDING` cards against database status and `expiresAt` so expired, cancelled, or confirmed proposals cannot be re-triggered after reload.

---

## Repository Structure

```text
.
├── backend/
│   ├── prisma/
│   │   ├── migrations/              # Prisma SQL migrations
│   │   ├── schema.prisma            # PostgreSQL relational models & enums
│   │   └── seed.ts                  # Development seed script
│   ├── scripts/                     # API smoke & provider utility scripts
│   ├── src/
│   │   ├── config/                  # Environment configuration (env.ts)
│   │   ├── core/                    # Prisma tx proxy, errors, logger, JWT, middlewares
│   │   ├── engines/
│   │   │   ├── ai/                  # LLMClient & goal decomposition providers
│   │   │   └── scheduler/           # ConstraintSchedulerEngine & slot utilities
│   │   ├── modules/                 # auth, users, courses, goals, tasks, schedule,
│   │   │                            # planner, replan, reflection, proactive,
│   │   │                            # calendar, availability, assistant
│   │   ├── app.ts                   # Express app factory & SPA fallback
│   │   └── server.ts                # HTTP server bootstrap & graceful shutdown
│   ├── tests/                       # Unit, integration, proposal, eval & E2E suites
│   └── .env.example                 # Sanitized backend env template
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── metis/               # Monochrome Metis UI primitives & shell
│   │   │   └── ...                  # Legacy components preserved for /legacy/*
│   │   ├── data/                    # Thin selectors & live/preview data hooks
│   │   ├── hooks/                   # React Query hooks (auth, assistant, tasks, etc.)
│   │   ├── lib/                     # API client, queryClient, formatters, slot helpers
│   │   ├── mocks/                   # Primitive dev-preview fixtures
│   │   └── pages/
│   │       ├── metis/               # Metis screens & live Account* views
│   │       └── ...                  # Auth, Onboarding & preserved legacy pages
│   ├── README.md                    # Frontend architecture & design token reference
│   └── vite.config.ts               # Vite dev server & /api proxy to :4000
├── docs/
│   ├── assets/screenshots/          # Portfolio screenshots (live & preview)
│   ├── frontend-handoff.md          # Frontend architecture & mock-rule notes
│   ├── nivi-checkpoint.md           # Nivi stabilization & reliability report
│   └── wiring-plan.md               # Phase 12 backend wiring roadmap (draft)
├── scripts/
│   ├── a11y.mjs                     # Axe-core Playwright audit across preview routes
│   ├── screenshot.mjs               # Playwright route screenshot helper
│   └── secret-scan.mjs              # Working-tree, bundle, and Git-history secret scanner
├── tests/
│   └── phase2.5.acceptance.test.tsx # Acceptance test suite
├── AGENTS.md                        # Repository engineering & design guardrails
├── DESIGN.md                        # Authoritative Metis design specification
├── PRODUCT.md                       # Scheduling & capacity product rules
├── REDESIGN_PLAN.md                 # Frontend redesign phased roadmap
└── package.json                     # Workspace root orchestration scripts
```

---

## Local Installation

### Prerequisites
- **Node.js:** v20+ (tested on Node v24.12.0)
- **PostgreSQL:** Local or containerized PostgreSQL instance (tested on PostgreSQL 18)
- **Browser (optional for a11y/screenshots):** Microsoft Edge or Google Chrome (`playwright-core` channel)

### Install Dependencies

```bash
# Install workspace root, backend, and frontend dependencies
npm install
```

---

## Environment Variable Configuration

Copy the backend template and configure your local environment variables:

```bash
cp backend/.env.example backend/.env
```

Never commit `.env` files or real credentials. All keys in `backend/.env.example` are empty placeholders, and `AI_PROVIDER` defaults to `"mock"` for safe offline development.

| Variable | Required | Default / Example | Purpose |
|---|---|---|---|
| `PORT` | No | `4000` | Backend HTTP port |
| `NODE_ENV` | No | `development` | Runtime environment (`development` / `production`) |
| `DATABASE_URL` | **Yes** | `postgresql://USER:PASSWORD@localhost:5432/zeitplan?schema=public` | PostgreSQL connection string for Prisma |
| `JWT_ACCESS_SECRET` | **Yes** | `""` | Secret for signing 15m access JWTs (generate strong random string) |
| `JWT_REFRESH_SECRET` | **Yes** | `""` | Secret for signing 7d refresh JWTs (generate strong random string) |
| `JWT_ACCESS_EXPIRES_IN` | No | `15m` | Access token lifetime |
| `JWT_REFRESH_EXPIRES_IN` | No | `7d` | Refresh token lifetime |
| `ENABLE_DEMO_AUTH` | No | `false` | Requires `NODE_ENV=development` + `true` to allow fresh-DB demo auto-provisioning |
| `CORS_ORIGINS` | In prod | `http://localhost:3000,http://127.0.0.1:3000` | Comma-separated allowed browser origins in production (`CORS_ORIGIN` alias supported) |
| `RATE_LIMIT_WINDOW_MS` | No | `900000` | Standard API rate-limit window (ms) |
| `RATE_LIMIT_MAX_REQUESTS` | No | `100` | Requests per window per IP |
| `AUTH_RATE_LIMIT_MAX_REQUESTS` | No | `20` | Auth endpoint requests per 15-minute window |
| `AI_PROVIDER` | No | `mock` | Active provider: `mock`, `gemini`, `deepseek`, `openai`, or `anthropic` |
| `AI_MODEL` | No | `gemini-3.8-flash` | Primary Gemini model identifier |
| `GEMINI_FALLBACK_MODELS` | No | `gemini-3.5-flash,gemini-3.1-flash-lite` | Comma-separated Gemini fallback models |
| `GEMINI_API_KEY` | If `gemini` | `""` | Google Gemini API key |
| `DEEPSEEK_API_KEY` | If `deepseek` | `""` | DeepSeek / OpenAI-compatible API key (e.g., NVIDIA NIM) |
| `DEEPSEEK_BASE_URL` | No | `https://integrate.api.nvidia.com/v1` | OpenAI-compatible base URL for DeepSeek |
| `DEEPSEEK_MODEL` | No | `deepseek-ai/deepseek-v4-flash-0731` | DeepSeek model identifier |
| `OPENAI_API_KEY` | If `openai` | `""` | Optional OpenAI API key |
| `OPENAI_BASE_URL` | No | `https://api.openai.com/v1` | Optional OpenAI base URL |
| `ANTHROPIC_API_KEY` | If `anthropic` | `""` | Optional Anthropic API key |
| `ENABLE_MOCK_CALENDAR` | No | `false` | Requires `NODE_ENV=development` + `true` to exercise stubbed `/calendar/connect` and `/sync` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Optional | `""` | Reserved for future Google Calendar OAuth |
| `OUTLOOK_CLIENT_ID` / `OUTLOOK_CLIENT_SECRET` | Optional | `""` | Reserved for future Microsoft Outlook OAuth |
| `VITE_METIS_PREVIEW` *(frontend)* | No | `false` | Set `true` in dev to preview Metis UI with mock data without login |

---

## PostgreSQL and Prisma Setup

Ensure PostgreSQL is running and `DATABASE_URL` in `backend/.env` points to your local database, then run:

```bash
# Generate Prisma Client
npm run prisma:generate

# Apply migrations (or push schema for fresh local setup)
npm run prisma:migrate
# or:
npm run prisma:push

# Optional: seed local development sample data
npm run prisma:seed
```

> **Note on Dev Seeding:** `backend/prisma/seed.ts` creates a local-only demo user (`alex@zeitplan.ai`) with sample courses, goals, tasks, blocks, and reflection metrics for local testing. Never run the dev seeder against a production database.

---

## Running Frontend and Backend

### Full-Stack Authenticated Mode
Run the backend API on port `4000` and the Vite frontend on port `3000` (which proxies `/api` requests to `http://127.0.0.1:4000`):

```bash
# Terminal 1 — Backend API (set AI_PROVIDER=mock for offline dev without LLM keys)
npm run dev:backend

# Terminal 2 — Frontend Client
npm run dev:frontend
```

### Frontend Development Preview Mode (No Backend Auth Required)
Preview the monochrome Metis screens backed by local mock selectors (`import.meta.env.DEV` only):

```powershell
# Windows PowerShell
$env:VITE_METIS_PREVIEW="true"; npm run dev:frontend
```

```bash
# macOS / Linux
VITE_METIS_PREVIEW=true npm run dev:frontend
```

### Production Build & Start

```bash
npm run build
npm start
```

---

## Testing & Verification Commands

### Frontend Checks
```bash
# Strict TypeScript check
npm run lint --prefix frontend

# Vitest unit & component suite
npm run test --prefix frontend

# Production Vite build
npm run build --prefix frontend

# Accessibility audit via axe-core (requires dev server running with VITE_METIS_PREVIEW=true)
npm run a11y
```

### Backend Checks
*(Database-backed suites connect to `DATABASE_URL` from `backend/.env`; run against a local/disposable PostgreSQL database with `AI_PROVIDER=mock`.)*

```bash
# Strict TypeScript check
npm run lint --prefix backend

# Production TypeScript build
npm run build --prefix backend

# Core backend suite (scheduler unit, foundation, E2E scenarios, proposals, Nivi CRUD)
npm test --prefix backend

# Production security regression suite (JWT, auth bypass, CORS/CSP, calendar guard)
npm run test:security --prefix backend

# Additional targeted backend suites
npm run test:phase5 --prefix backend
npm run test:phase6 --prefix backend
npm run test:phase7 --prefix backend
npm run test:eval --prefix backend
npm run test:onboarding --prefix backend
npm run test:phase3b --prefix backend
npm run test:phase3c --prefix backend
npx --prefix backend tsx backend/tests/friday.planning.test.ts
```

### Secret & Privacy Scanning
```bash
# Scan tracked files, untracked files, and frontend/dist without exposing values
npm run scan:secrets

# Scan both working tree and complete Git history across all refs
npm run scan:secrets:history
```

---

## Portfolio Screenshots

> All screenshots below were captured directly from the running application using disposable test accounts and local fixtures. Authenticated live views use a temporary PostgreSQL user (`Jordan Taylor`) with `AI_PROVIDER=mock`; development preview views use `VITE_METIS_PREVIEW=true` local fixtures.

### Authenticated Live Functionality (PostgreSQL + Backend API + `AI_PROVIDER=mock`)

| Authentication (`/auth`) | Onboarding Survey (`/onboarding`) |
|---|---|
| ![Authenticated Sign In](docs/assets/screenshots/live-auth.png) | ![Authenticated Onboarding](docs/assets/screenshots/live-onboarding.png) |

| Today Schedule (`/`) | Weekly Planner (`/plan`) |
|---|---|
| ![Authenticated Today View](docs/assets/screenshots/live-today-dashboard.png) | ![Authenticated Planner View](docs/assets/screenshots/live-planner.png) |

| Goals Directory (`/goals`) | Settings & Fixed Classes (`/settings`) |
|---|---|
| ![Authenticated Goals View](docs/assets/screenshots/live-goals.png) | ![Authenticated Settings View](docs/assets/screenshots/live-settings.png) |

| Nivi Action Confirmation Desktop (`/chat`) | Nivi Action Confirmation Mobile (`390x844`) |
|---|---|
| ![Nivi Action Confirmation](docs/assets/screenshots/live-nivi-action-confirmation.png) | ![Mobile Nivi Confirmation](docs/assets/screenshots/live-mobile-nivi-confirm.png) |

### Development Preview Mode (`VITE_METIS_PREVIEW=true`, Mock Fixtures)

| Preview Today Dashboard (`/`) | Preview Planner Timeline (`/plan`) |
|---|---|
| ![Preview Today Dashboard](docs/assets/screenshots/preview-today-dashboard.png) | ![Preview Planner Timeline](docs/assets/screenshots/preview-planner.png) |

| Preview Goals & Capacity (`/goals`) | Preview Nivi Chat Fit Check (`/chat`) |
|---|---|
| ![Preview Goals](docs/assets/screenshots/preview-goals.png) | ![Preview Nivi Chat](docs/assets/screenshots/preview-nivi-chat.png) |

| Preview Settings (`/settings`) | Preview Mobile Home (`390x844`) | Preview Mobile Drawer (`390x844`) |
|---|---|---|
| ![Preview Settings](docs/assets/screenshots/preview-settings.png) | ![Preview Mobile Home](docs/assets/screenshots/preview-mobile-home.png) | ![Preview Mobile Drawer](docs/assets/screenshots/preview-mobile-drawer.png) |

---

## Current Limitations

- **Active Phase 12 Migration:** Authenticated routes currently render functional live views (`AccountSchedule`, `AccountCreate`, `AccountReflection`, `AccountNivi`, `AccountSettings`), while the richer timeline visualizations and interactive capacity calculators remain wired to mock fixtures under `VITE_METIS_PREVIEW=true`.
- **External Calendar Sync Is Stubbed:** `CalendarService` (`/calendar/connect`, `/calendar/sync`) is a development-only stub gated behind `NODE_ENV=development` and `ENABLE_MOCK_CALENDAR=true`, and returns `501 CALENDAR_OAUTH_NOT_IMPLEMENTED` in production rather than persisting mock OAuth tokens. Local class/event CRUD via `/calendar/events` remains active.
- **Unfinished Legacy Cleanup:** Earlier routes (`/legacy/*`) and legacy branding/package identifiers (`zeitplan-workspace`, `plandule-backend`, `zeitplan-frontend`) remain preserved for backwards compatibility until Phase 10/12 completion.
- **Pre-Production Limitations Remaining:** Password reset flows are not implemented yet, production CSP still allows `'unsafe-inline'` styles (and Google Fonts domains for legacy routes), and historical Git references still require owner-approved sanitization before pushing to a public remote.
- **Live LLM Latency & Quotas:** Hosted Gemini/DeepSeek calls require external API keys and depend on upstream provider availability; deterministic tests and local demos run against `AI_PROVIDER=mock`.
- **No Hosted Deployment:** Metis runs locally only and has not been deployed to production or evaluated with active external users.

---

## Development Roadmap

- **Complete Phase 12 Backend Wiring:** Connect the full-fidelity Metis Home, Plan, New Task, New Goal, Stats, Learned, and Settings UIs directly to live PostgreSQL endpoints and the deterministic workload engine.
- **Real External Calendar OAuth:** Implement Google Calendar and Microsoft Outlook OAuth 2.0 authorization flows, encrypted token persistence, and webhook/incremental sync.
- **Account Lifecycle & Tightened CSP:** Implement password-reset flows and eliminate `'unsafe-inline'` style/legacy Google Font CSP allowances once legacy routes are retired.
- **Legacy Decommissioning:** Retire `/legacy/*` routes and obsolete theme assets once all live Metis routes achieve feature parity.
