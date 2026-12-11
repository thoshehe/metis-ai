# Metis — Frontend Application

The React + TypeScript + Tailwind CSS client for **Metis**, an adaptive planning and scheduling system with the **Nivi** AI assistant.

> **Status:** Actively in development. The redesigned Metis monochrome UI supports both authenticated live backend flows (schedule, goals, Nivi chat, proposals, reflection, settings) and a development-only preview mode (`VITE_METIS_PREVIEW=true`) backed by local mock selectors. Legacy routes remain isolated under `/legacy/*` during ongoing migration.

## Tech Stack

- **Framework:** React 18 + TypeScript (strict mode)
- **Build Tool:** Vite 6
- **Styling:** Tailwind CSS 3 + scoped `.metis-app` / `metis-*` neutral tokens
- **Typography:** `@fontsource-variable/geist` (UI) & `@fontsource-variable/jetbrains-mono` (numerals, durations, times with `tabular-nums`)
- **Icons & Primitives:** `lucide-react`, Radix UI (`@radix-ui/react-dialog`, `@radix-ui/react-dropdown-menu`, `@radix-ui/react-tooltip`)
- **Routing & State:** React Router v6, TanStack React Query v5, React Hook Form + Zod
- **Testing & Quality:** Vitest, Testing Library, `@axe-core/playwright`

## Design System (Monochromatic Neutral Palette)

The Metis UI uses a pure neutral palette defined in `frontend/tailwind.config.ts`:

| Token | Hex | Usage |
|---|---|---|
| `metis-black` | `#000000` | Primary actions, active indicators, single inverted insight card |
| `metis-white` | `#FFFFFF` | Elevated cards, sidebar, header |
| `metis-page` | `#FAF9F9` | Page canvas background |
| `metis-surface-subtle` | `#F4F3F3` | Insets, hover fills, active nav background |
| `metis-border` | `#E3E2E2` | Card borders, dividers, shell hairlines |
| `metis-control-border` | `#747878` | Form inputs, switches, segmented controls (WCAG 3:1 contrast) |
| `metis-text` | `#1A1C1C` | Primary ink |
| `metis-text-secondary` | `#5E5E5E` | Captions, metadata, supporting copy |

## Running Locally

```bash
# From workspace root
npm install

# Run frontend dev server (http://localhost:3000, proxies /api -> http://127.0.0.1:4000)
npm run dev:frontend

# Optional: preview Metis screens with local fixtures without backend login (DEV only)
VITE_METIS_PREVIEW=true npm run dev:frontend

# Typecheck, test, and build
npm run lint --prefix frontend
npm run test --prefix frontend
npm run build --prefix frontend
```
