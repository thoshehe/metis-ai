# ZeitPlan — AI Planning & Scheduling Assistant (Backend API)

**ZeitPlan** is an API-first backend for an autonomous AI-powered personal planning and scheduling assistant. It turns user-stated high-level goals into decomposed, structured tasks and dynamically constructs an adaptive schedule around fixed calendar events, priority weightings, and personal energy curves. When schedule drift or external conflicts occur, it automatically re-plans and logs explainable audit events with one-click accept/undo capability.

---

## 🛠 Tech Stack

- **Runtime:** Node.js (v20+)
- **Language:** TypeScript
- **Framework:** Express
- **Database:** PostgreSQL
- **ORM:** Prisma ORM
- **Authentication:** JWT (Short-lived Access Token + Long-lived Refresh Token Rotation with SHA-256 Hashing), `bcryptjs`
- **Validation:** Zod
- **Security & Reliability:** Helmet, CORS, Express-Rate-Limit, Morgan

---

## 🏛 Project Structure & Architecture

```
ZeitPlan/
├── backend/                    # Backend API, Database, & Business Logic Layer
│   ├── prisma/
│   │   ├── schema.prisma       # PostgreSQL Schema & Relational Models
│   │   └── seed.ts             # Comprehensive Database Seeder
│   ├── src/
│   │   ├── config/             # Environment variables & runtime configurations
│   │   ├── core/               # Database singleton, error classes, middleware, utils
│   │   ├── engines/
│   │   │   ├── scheduler/      # Deterministic Constraint-Based Scheduler Engine
│   │   │   └── ai/             # AI Goal Decomposition Engine (LLM / Mock)
│   │   ├── modules/            # Domain modules (auth, users, goals, tasks, schedule, etc.)
│   │   ├── app.ts              # Express application factory & static assets router
│   │   └── server.ts           # Server bootstrap & graceful shutdown
│   ├── scripts/                # API integration test suite
│   ├── .env                    # Environment configuration
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
│
├── frontend/                   # Frontend SPA Interface
│   ├── index.html              # HTML shell & modern layout
│   ├── css/                    # Design tokens, animations, components & page styles
│   └── js/                     # Component controllers, page views & API services
│
├── package.json                # Root workspace orchestration scripts
└── README.md
```

### 1. Separation of Scheduling vs. AI Engines
- **Constraint-Based Scheduler Engine (`backend/src/engines/scheduler/`)**: A deterministic engine that models working hours, peak energy windows (`MORNING_BIRD`, `NIGHT_OWL`, `AFTERNOON_PEAK`, `BALANCED`), task priorities (`URGENT`, `HIGH`, `MEDIUM`, `LOW`), deadlines, slot availability, and struggle-conditioned policies (`PROCRASTINATION`, `INCONSISTENT_ENERGY`, `DEADLINE_ANXIETY`, `EXECUTIVE_DYSFUNCTION`, `OTHER`) without LLM hallucination.
- **AI Goal Decomposition Engine (`backend/src/engines/ai/`)**: Pluggable interface (`IGoalDecompositionProvider`) that transforms natural-language goals into actionable milestones and tasks with duration estimates and priorities. Includes heuristic provider and easy adapters for Anthropic/OpenAI.

### 2. Relational Integrity & Data Safety
- **Goal Deletion Safety:** When a `Goal` is deleted, its associated `Tasks` are **not** deleted; their `goalId` is safely set to `null` (`onDelete: SetNull`), preserving completed task history and reflection analytics.
- **User Cascade:** Deleting a `User` cascades to all associated personal records (tokens, preferences, goals, tasks, blocks, replan events, calendar syncs, metrics).
- **Refresh Token Rotation:** Refresh tokens are cryptographically hashed using SHA-256 before storage in the database to prevent token theft vulnerabilities.

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js:** v18 or higher (v20+ recommended)
- **PostgreSQL:** Running instance locally or via Docker / Supabase / Neon

### 2. Installation
```bash
# Clone the repository and enter the directory
cd ZeitPlan

# Install dependencies (or cd backend && npm install)
npm install --prefix backend
```

### 3. Environment Setup
In `backend/`, copy `.env.example` to `.env` and adjust your database connection string:
```bash
cd backend
cp .env.example .env
```

Example `.env`:
```env
PORT=4000
NODE_ENV=development
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/zeitplan?schema=public"

JWT_ACCESS_SECRET="placeholder_redacted"
JWT_REFRESH_SECRET="placeholder_redacted"
JWT_ACCESS_EXPIRES_IN="15m"
JWT_REFRESH_EXPIRES_IN="7d"

RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
AUTH_RATE_LIMIT_MAX_REQUESTS=20

AI_PROVIDER="mock"
```

### 4. Database Setup & Migrations
```bash
# Generate Prisma Client
npm run prisma:generate

# Push schema to PostgreSQL (or use prisma migrate dev)
npm run prisma:push
# or
npx prisma migrate dev --name init
```

### 5. Seed the Database
Populate realistic dummy data (1 test user, 3 goals, 6+ tasks, schedule blocks, replan events, calendar sync, reflection metrics):
```bash
npm run prisma:seed
```

**Default Test Credentials:**
- **Email:** `alex@zeitplan.ai`
- **Password:** `Password123!`

### 6. Run the Server
```bash
# Start development server with live reload
npm run dev

# Or build and start for production
npm run build
npm start
```

Server starts at `http://localhost:4000`.

---

## 📡 API Reference & Endpoints

All protected endpoints require `Authorization: Bearer <accessToken>`.

### Error Response Shape
All error responses follow the uniform shape:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR | NOT_FOUND | UNAUTHORIZED | CONFLICT",
    "message": "Human-readable error explanation",
    "details": []
  }
}
```

---

### 1. Authentication (`/auth`)
| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `POST` | `/auth/signup` | Register user & initialize default preferences | No (Rate-limited) |
| `POST` | `/auth/login` | Login and receive access + refresh tokens | No (Rate-limited) |
| `POST` | `/auth/refresh` | Rotate refresh token and get new access token | No (Rate-limited) |
| `POST` | `/auth/logout` | Revoke active refresh token | Yes |
| `GET` | `/auth/me` | Fetch authenticated user profile & preferences | Yes |

#### Example Login Request:
```bash
POST /auth/login
Content-Type: application/json

{
  "email": "alex@zeitplan.ai",
  "password": "Password123!"
}
```

---

### 2. Users & Preferences (`/users`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/users/me/preferences` | Get current working hours, energy pattern, autonomy level, and primary struggle (`PROCRASTINATION`, `INCONSISTENT_ENERGY`, `DEADLINE_ANXIETY`, `EXECUTIVE_DYSFUNCTION`, `OTHER`) |
| `PUT` | `/users/me/preferences` | Update work hours, energy curves (`MORNING_BIRD`, `NIGHT_OWL`, etc.), and primary struggle |
| `POST` | `/users/me/onboarding-complete` | Complete onboarding flow and save initial profile including struggle type |

---

### 3. Goals (`/goals`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/goals` | List user goals with task progress counts |
| `POST` | `/goals` | Create a goal (optional `autoDecompose: true`) |
| `GET` | `/goals/:id` | Get goal details and associated tasks |
| `PUT` | `/goals/:id` | Update goal title, description, target date, or status |
| `DELETE` | `/goals/:id` | Delete goal (preserves tasks with `goalId = null`) |
| `GET` | `/goals/:id/tasks` | Get decomposed task tree for goal |
| `POST` | `/goals/:id/decompose` | Trigger AI decomposition engine to break goal into tasks |

#### Example AI Decompose Request:
```bash
POST /goals/:id/decompose
Content-Type: application/json

{
  "autoCreateTasks": true
}
```

---

### 4. Tasks (`/tasks`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/tasks` | List tasks (filter by `status`, `priority`, `goalId`, date ranges) |
| `POST` | `/tasks` | Create a standalone or goal-linked task |
| `GET` | `/tasks/:id` | Get task details with attached schedule blocks |
| `PUT` | `/tasks/:id` | Update task details |
| `DELETE` | `/tasks/:id` | Delete task |
| `PATCH` | `/tasks/:id/complete` | Mark task completed and log actual duration minutes |
| `PATCH` | `/tasks/:id/skip` | Mark task skipped and flag replanning event |

---

### 5. Schedule (`/schedule`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/schedule?range=today\|week\|month` | Get schedule blocks within the time window |
| `POST` | `/schedule/blocks` | Manually place or override a schedule block |
| `PUT` | `/schedule/blocks/:id` | Reschedule block (drag-and-drop support) |
| `DELETE` | `/schedule/blocks/:id` | Remove a schedule block |
| `POST` | `/schedule/auto-schedule` | Run constraint engine to schedule pending tasks |

#### Example Auto-Schedule Request:
```bash
POST /schedule/auto-schedule
Content-Type: application/json

{
  "days": 7
}
```

---

### 6. Re-plan & Changes Feed (`/replan`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/replan/feed` | Paginated audit log of replan events and explanations |
| `POST` | `/replan/:id/accept` | Accept and commit proposed schedule changes |
| `POST` | `/replan/:id/undo` | Undo and revert schedule changes to previous state |
| `POST` | `/replan/trigger` | Trigger manual or drift-based replan analysis |

---

### 7. Calendar Integration (`/calendar`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/calendar/connections` | List connected external calendars |
| `POST` | `/calendar/connect` | Connect Google or Outlook calendar integration |
| `POST` | `/calendar/sync` | Sync external events & detect schedule block collisions |
| `DELETE` | `/calendar/:id` | Disconnect calendar connection |

---

### 8. Reflection & Metrics (`/reflection`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/reflection/metrics?range=week\|month` | Fetch schedule adherence, acceptance, and focus hours |
| `POST` | `/reflection/compute` | Compute and aggregate daily/weekly metrics |

---

### 9. Health & System
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Service uptime, status, and version |

---

## 🧪 Testing & Verification

Run the test suite:
```bash
# Run API & engine integration tests
npm run test:api

# Run TypeScript type check
npm run lint
```

---

## 🎨 Metis Frontend & Quality Automation

### 1. Development Preview Mode (`VITE_METIS_PREVIEW`)
To preview new Metis routes (`/`, `/plan`, `/goals`, `/stats`, `/learned`, `/chat`, `/settings`, `/onboarding`, `/shell`) without authenticating against the backend:

**PowerShell / Windows:**
```powershell
$env:VITE_METIS_PREVIEW="true"; npm run dev
```

**Bash / Linux / macOS:**
```bash
VITE_METIS_PREVIEW=true npm run dev
```

When `VITE_METIS_PREVIEW=true` and running in dev mode (`import.meta.env.DEV`), `ProtectedRoute` is bypassed for Metis screens. In production builds (`npm run build`), `import.meta.env.DEV` compiles to `false` and this preview logic is safely eliminated by dead-code elimination.

---

### 2. Automated Visual Screenshots
Capture desktop and responsive drawer screenshots across routes:
```bash
npm run shots
```
Runs `scripts/screenshot.mjs` using `playwright-core` with system browser channels (`msedge`, falling back to `chrome`) and writes image outputs to `design/checks/`.

---

### 3. Automated Accessibility Audit (Axe-Core)
Audit all 13 Metis preview routes for WCAG and accessibility rule violations:
```bash
npm run a11y
```
Runs `scripts/a11y.mjs` using `@axe-core/playwright` across all preview states, reporting violations grouped by rule ID and element selector. *(Note: isolated from the unit test suite).*

---

### 4. Unit & Component Tests
Run the comprehensive Vitest suite:
```bash
npm run test
```
Executes all 27 test files covering stores, pure selectors, form validations, date safety, and interactive UI states.

---

### 5. Production Build & Linting
Validate type safety and build the minified client bundle:
```bash
# Typecheck
npm run lint

# Production build
npm run build
```

