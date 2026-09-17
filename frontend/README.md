# ZeitPlan — Frontend UI & Design System

A playful, warm, illustrative wellness-styled React + TypeScript application for the ZeitPlan AI Planning & Scheduling Assistant.

## 🛠 Tech Stack

- **Framework:** React 18 (function components & hooks only)
- **Language:** TypeScript (strict mode, zero `any`)
- **Build Tool:** Vite
- **Styling:** Tailwind CSS + custom CSS variables
- **Routing:** React Router v6
- **Data Fetching:** TanStack React Query v5
- **Animation:** Framer Motion (page transitions, card staggered entrances, task-completion bounces)
- **Icons & Illustrations:** Custom typed `<BlobCharacter />` SVG components + Lucide React
- **Forms & Validation:** React Hook Form + Zod

---

## 🎨 Design System Token Mapping

The visual system uses soft pastel fields with functional meaning:

| Token Variable | Tailwind Class | Hex Value | Semantic Meaning |
|---|---|---|---|
| `--bg-cream` | `bg-bg-cream` | `#F5F1EC` | Base app background |
| `--mint` | `bg-mint` | `#C8EAD1` | Calm / on-track states, completed tasks |
| `--lavender` | `bg-lavender` | `#D9CFF2` | AI-suggested / flexible blocks |
| `--peach` | `bg-peach` | `#F7D9B8` | Energy / effort indicators, stat tiles |
| `--coral` | `bg-coral` | `#F4A896` | Urgent, overdue, needs-review |
| `--sky` | `bg-sky` | `#B9E0F0` | Fixed / calendar-synced events |
| `--ink` | `bg-ink`, `text-ink` | `#1E1E1E` | Primary text, primary buttons |
| `--white` | `bg-white` | `#FFFFFF` | Floating cards on top of tinted background |

### Token Pipeline
1. `src/index.css`: Defines root CSS custom properties and Google Fonts (`Fredoka` & `Plus Jakarta Sans`).
2. `tailwind.config.ts`: Extends colors, font families, and border radii (`rounded-3xl`, `rounded-full`).
3. `src/components/ui/`: Reusable components consume tokens directly via typed props (`variant="mint"`, `variant="lavender"`).

---

## 📁 Folder Structure

```
frontend/
├── index.html                  # HTML entry point with Google Fonts
├── vite.config.ts              # Vite configuration + proxy to backend (localhost:4000)
├── tailwind.config.ts          # Extended design token configuration
├── src/
│   ├── index.css               # Design tokens & base layer
│   ├── main.tsx                # App bootstrap with QueryClient & Router
│   ├── App.tsx                 # Route declarations & AnimatePresence
│   ├── types/                  # Typed domain models (User, Goal, Task, ScheduleBlock, ReplanEvent)
│   ├── lib/
│   │   ├── api.ts              # Typed API client with JWT storage & mock fallback
│   │   ├── queryClient.ts      # React Query client
│   │   └── utils.ts            # Formatting helpers & cn()
│   ├── hooks/                  # React Query resource hooks (useGoals, useTasks, useSchedule, etc.)
│   ├── components/
│   │   ├── ui/                 # Reusable design system library (BlobCharacter, Card, PillButton, StatTile...)
│   │   └── layout/             # Header, AppLayout, BottomNav
│   └── pages/                  # All 9 application screens
```

---

## 🚀 Running Locally

```bash
# Install frontend dependencies
npm install

# Start Vite dev server (runs on http://localhost:3000)
npm run dev

# Build production bundle
npm run build

# Type check
npm run lint
```
