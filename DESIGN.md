# Design System Specification (ZeitPlan)

> **Status**: **RESOLVED SPECIFICATION** (Authoritative Implementation Standard)
> **Source**: Derived from the audited 8 Stitch desktop screens and reconciled via the architectural alignment decisions. All resolved decisions in Section 1 override any conflicting legacy tokens from raw screen mocks or the legacy "Calm Counsel" theme.

---

## 1. Resolved Decisions (Authoritative Overrides)

The following decisions are **locked** and govern all UI component implementations, token definitions, and page layouts:

| Area | Decision & Requirement | Implementation Rule |
|---|---|---|
| **Typography** | **Geist** for all headings, body text, labels, and buttons.<br>**JetBrains Mono** **ONLY** for numerals, times, durations, and ticket IDs (`tabular-nums`). | Self-host with `next/font` (or webfont loader). Zero serif fonts; zero Manrope. |
| **Icons** | **lucide-react** only. | Absolutely no Material Symbols or external font icon glyphs. |
| **Border Radius** | Buttons and Inputs: **`8px`** (`rounded-lg`).<br>Cards: **`12px`** (`rounded-xl`).<br>Chips / Badges: **`6px`** (`rounded-md`).<br>Avatars and status dots: **`9999px`** (`rounded-full`). | **Never `0px` (`rounded-none`)** on interactive elements or surfaces. |
| **Surfaces & Cards** | Page Background: **`#FAF9F9`** (`page`).<br>Cards: **`#FFFFFF`** with `1px #E3E2E2` border (`border`). | Pure white elevated cards on soft canvas. |
| **Layout & Shell** | Sidebar: **`240px`** fixed width.<br>Header: **`56px`** height with **`24px`** horizontal padding (`px-6`) and `1px #E3E2E2` bottom border.<br>Page Container: Unified container **`max-w-[1200px]`** with **`32px`** padding (`p-8`).<br>Chat Column: **`720px`** max width (`max-w-[720px]`). | Consistent layout shell across all views; eliminate disparate container widths. |
| **Page Title (H1)** | **`28px / 36px` semibold** (`font-semibold`) on every page. | **`56px`** is reserved **strictly for hero numerals** (e.g. large stat counters in JetBrains Mono). |
| **Colors** | **Neutrals ONLY**. | Delete all `error`, `tertiary`, `*-fixed`, `*-container`, and `darkMode` tokens. Only the 9 pure neutral tokens are used. |
| **Control Borders** | Form controls (inputs, segmented controls, switches) must use **`#747878`** (`control-border`). | Delivers WCAG 3:1 non-text contrast compliance. Decorative borders remain `#E3E2E2`. |
| **Focus Rings** | Every interactive element must get a visible focus ring: **`2px solid black`** with a **`2px white offset`**. | `focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 focus-visible:ring-offset-white`. Never `outline-none` without replacement. |
| **Type Floor** | Minimum allowable font size is **`12px`** (`text-xs`). | **No `10px` or `11px` text** anywhere. |
| **Hatched Pattern** | One single shared component: **`45deg`**, **`1.5px` black line**, **`6px` period**, **transparent background**. | Shared CSS class / SVG pattern geometry across both DOM elements and charts. |
| **Priority Enum** | **`low`** \| **`medium`** \| **`high`**. | No `P1` / `P2` / `P3` labels. |
| **Duration Chips** | **`30m`**, **`1h`**, **`90m`**, **`2h`**, **`Custom`**. | Consistent duration options (`90m` replaces `1h 30m`). |
| **Tooltips** | Accessible floating tooltip component (Radix UI / shadcn). | Never use native HTML `title="..."` attributes for UI help. |
| **Validation Errors** | Monochrome: **`2px black border`**, **`TriangleAlert`** icon, message directly under the field, **`aria-invalid="true"`**, and **`aria-describedby`**. | High-contrast accessible error styling without synthetic colored alerts. |
| **Switch** | Track: **`36x20px`** (`w-9 h-5`), black (`#000000`) when active, `#E3E2E2` when off. White thumb (`#FFFFFF`). Visible "On" / "Off" text label. | Tactile toggle switch with visible text state. |
| **Dynamic Numbers** | All mock numbers are placeholders. | Never hardcode metrics; compute from runtime state and seed models. |
| **Telemetry Cleanup** | Remove engine IDs, model versions (`gpt-4o-deterministic`), latency (`18ms`), memory buffer stats, "telemetry", "dispatch", footers, and diagnostic status bars. | Clean, distraction-free user-facing product experience. |

---

## 2. Definitive Color Palette (Pure Neutral Tokens)

The application adheres to an austere, high-contrast monochrome design system:

```javascript
// tailwind.config.js - colors
colors: {
  black: "#000000",
  white: "#FFFFFF",
  page: "#FAF9F9",            // Canvas page background
  "surface-subtle": "#F4F3F3", // Insets, hover fills, sunken wells
  track: "#EEEEED",           // Progress bar tracks, timeline background
  border: "#E3E2E2",          // Decorative borders, card borders, dividers
  "control-border": "#747878",// Form controls, inputs, switches (3:1 contrast)
  text: "#1A1C1C",            // Primary high-contrast ink
  "text-secondary": "#5E5E5E" // Supporting copy, captions, timestamps
}
```

### Contrast & Border Strategy
- **Interactive Control Borders (`#747878`)**: Applied to single-line text inputs, textareas, selects, segmented control boundaries, and switches. Guarantees WCAG 2.1 AA 3:1 minimum contrast against `#FFFFFF` and `#FAF9F9`.
- **Decorative Borders (`#E3E2E2`)**: Applied to cards, table hairlines, top bar border-b, and sidebar border-r.
- **Active / Focused Borders (`#000000`)**: Applied to active tabs, checked option cards, and active focus-visible rings.

---

## 3. Typography & Type Scale

### Font Families
- **Primary Interface Font**: `Geist` (weights: `400` Regular, `500` Medium, `600` SemiBold)
  - Applied to: All page headers, section titles, card headings, body copy, form labels, tooltips, and button text.
- **Data & Numerical Font**: `JetBrains Mono` (weights: `400` Regular, `500` Medium, `600` SemiBold)
  - Applied **strictly** to: Numerals, times, dates, countdowns, durations, percentages, and ticket IDs (e.g. `#482`). Always with `font-variant-numeric: tabular-nums` (`tabular-nums`).

### Type Scale (12px Floor)

| Scale Token | Font Family | Size / Line Height | Weight | Letter Spacing | Usage |
|---|---|---|---|---|---|
| **`display-hero`** | `JetBrains Mono` | `56px / 64px` | `500` Medium | `-0.02em` | **Hero numerals only** (e.g. Focus time `4h 42m`) |
| **`h1` (Page Title)** | `Geist` | `28px / 36px` | `600` SemiBold | `-0.01em` | Primary top-level title on every screen |
| **`h2` (Card Title)** | `Geist` | `20px / 28px` | `600` SemiBold | `0` | Major card headings, section headers |
| **`h3` (Subheading)** | `Geist` | `16px / 24px` | `600` SemiBold | `0` | Sub-card headers, modal titles |
| **`body-default`** | `Geist` | `15px / 24px` | `400` Regular | `0` | Standard paragraph copy, chat messages |
| **`body-strong`** | `Geist` | `15px / 24px` | `600` SemiBold | `0` | Emphasized body text, active list items |
| **`label-strong`** | `Geist` | `13px / 18px` | `600` SemiBold | `0` | Button labels, form field labels, table headers |
| **`label-default`** | `Geist` | `13px / 18px` | `400` Regular | `0` | Secondary button labels, helper labels |
| **`caption`** | `Geist` / `Mono` | `12px / 16px` | `400` or `500` | `0` | Minimum type floor. Timestamp metadata, tags |

*(Rule: No typography below 12px is permitted. All prior 10px and 11px micro-text must be rendered at 12px).*

---

## 4. Spacing, Geometry & Radii

### Spacing Scale
Adheres to an 8px/4px modular grid:
- `space-2xs`: `2px` (`0.125rem`)
- `space-xs`: `4px` (`0.25rem`)
- `space-sm`: `8px` (`0.5rem`)
- `space-md`: `12px` (`0.75rem`)
- `space-lg`: `16px` (`1rem`)
- `space-xl`: `24px` (`1.5rem`)
- `space-2xl`: `32px` (`2rem`)
- `space-3xl`: `48px` (`3rem`)

### Border Radius Rules (Strictly Non-Zero)
- **Buttons & Inputs**: `8px` (`rounded-lg`)
- **Cards & Modals**: `12px` (`rounded-xl`)
- **Chips & Segmented Toggles**: `6px` (`rounded-md`)
- **Avatars & Indicator Dots**: `9999px` (`rounded-full`)
- **Prohibition**: Never use `0px` (`rounded-none`).

---

## 5. Layout Shell & Viewport System

### Shell Dimensions
- **Sidebar (`aside`)**: Fixed width **`240px`**, `fixed left-0 top-0 h-full bg-white border-r border-[#E3E2E2] z-50`.
- **Top Bar (`header`)**: Fixed height **`56px`**, `fixed top-0 left-[240px] right-0 bg-white border-b border-[#E3E2E2] px-6 z-40 flex items-center justify-between`.
- **Main Viewport Wrapper**: `pl-[240px] pt-[56px] min-h-screen bg-[#FAF9F9]`.
- **Page Container**: Unified container bounded to **`max-w-[1200px] mx-auto p-8`**.
- **Chat Interface Column**: Constrained reading column bounded to **`max-w-[720px] mx-auto`**.

---

## 6. Shared Hatched Pattern Specification

The hatched pattern represents **schedule overages, capacity shortfalls, risk buffers, and deficits**. It is implemented as a single, shared, unified definition:

### CSS repeating-linear-gradient
```css
.hatch-pattern {
  background-image: repeating-linear-gradient(
    45deg,
    #000000,
    #000000 1.5px,
    transparent 1.5px,
    transparent 6px
  );
}
```

### SVG Pattern (For Charts & Visualizers)
```html
<pattern
  id="shared-diagonal-hatch"
  width="6"
  height="6"
  patternTransform="rotate(45 0 0)"
  patternUnits="userSpaceOnUse"
>
  <line x1="0" y1="0" x2="0" y2="6" stroke="#000000" stroke-width="1.5" />
</pattern>
```

---

## 7. Component Inventory & State Guidelines

### 1. Buttons
- **Primary Button**:
  - Style: `h-10 px-4 bg-black text-white rounded-lg font-medium text-sm flex items-center justify-center gap-2 hover:bg-[#5E5E5E] transition-colors focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 focus-visible:ring-offset-white`
- **Secondary / Outline Button**:
  - Style: `h-10 px-4 bg-white text-black border border-[#747878] rounded-lg font-medium text-sm hover:bg-[#F4F3F3] transition-colors focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2`
- **Inverted Card Primary Button (on black background)**:
  - Style: `h-9 px-4 bg-white text-black rounded-lg font-medium text-sm hover:bg-[#F4F3F3] transition-colors`
- **Inverted Card Secondary Button (on black background)**:
  - Style: `h-9 px-4 bg-transparent text-white border border-white rounded-lg font-medium text-sm hover:bg-white/10 transition-colors`

### 2. Segmented Controls
- Container: `inline-flex p-1 bg-[#F4F3F3] border border-[#747878] rounded-lg gap-1`
- Active Option: `px-3 py-1 bg-black text-white rounded-md text-xs font-semibold shadow-sm`
- Inactive Option: `px-3 py-1 bg-transparent text-[#5E5E5E] rounded-md text-xs font-medium hover:text-black transition-colors`

### 3. Priority Selector
- Segmented control with strictly 3 enum options:
  - `Low` (`low`)
  - `Medium` (`medium`)
  - `High` (`high`)
- *No `P1` / `P2` / `P3` nomenclature*.

### 4. Duration Chips
- Five discrete pill options:
  - `30m`
  - `1h`
  - `90m`
  - `2h`
  - `Custom`
- Unselected: `px-3 py-1.5 bg-white border border-[#747878] text-black rounded-md text-xs font-medium hover:bg-[#F4F3F3]`
- Selected: `px-3 py-1.5 bg-black border border-black text-white rounded-md text-xs font-semibold`

### 5. Switch Component
- Dimensions: Track is **`36px × 20px`** (`w-9 h-5`), rounded-full (`rounded-full`).
- Active Track (On): `bg-black` with visible `"On"` label beside it.
- Inactive Track (Off): `bg-[#E3E2E2]` with visible `"Off"` label beside it.
- Thumb: `w-4 h-4 rounded-full bg-white shadow-sm transition-transform`.

### 6. Form Fields & Validation
- Standard Field:
  - Container: `flex flex-col gap-1.5`
  - Label: `text-xs font-semibold text-[#1A1C1C]`
  - Input: `h-10 px-3 bg-white border border-[#747878] rounded-lg text-sm text-[#1A1C1C] focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 focus-visible:outline-none`
- Validation Error State:
  - Input: `border-2 border-black`
  - Error Message: Placed directly below the field.
  - Icon: `TriangleAlert` (Lucide icon) in black.
  - Accessibility: `aria-invalid="true"` and `aria-describedby="[field-id]-error"`.

### 7. Inverted Insight Card
- Exactly **one** inverted dark card permitted per viewport for primary AI recommendations / actions.
- Container: `bg-black text-white border border-black rounded-xl p-6 flex flex-col justify-between`.
- Title: `text-lg font-semibold text-white`.
- Supporting Text: `text-sm text-[#E3E2E2]`.
- Divider: `border-t border-[#474646]`.

### 8. Tooltips
- Built via Radix UI / shadcn accessible primitives.
- Dark fill (`bg-black text-white text-xs rounded-md px-2.5 py-1.5 shadow-md`).
- Triggered on keyboard focus and pointer hover.

---

## 8. Screen Asset Manifest

The 8 desktop reference screenshots have been captured from the Stitch workspace and saved locally:

| File Path | Original Stitch Screen ID | Screen Title |
|---|---|---|
| [`design/screens/home.png`](./local-path/folder%20of%20all/ZeitPlan/design/screens/home.png) | `f6f72590394c413e8b9d85ffa1a59f17` | Home Dashboard |
| [`design/screens/new-task-shortfall.png`](./local-path/folder%20of%20all/ZeitPlan/design/screens/new-task-shortfall.png) | `eb910a21d4f440b590a14a28b72104bf` | New Task - Schedule Shortfall |
| [`design/screens/new-task-fits.png`](./local-path/folder%20of%20all/ZeitPlan/design/screens/new-task-fits.png) | `e16bfa364e2f45a69493d943a4feaa3d` | New Task & Realism Check |
| [`design/screens/plan.png`](./local-path/folder%20of%20all/ZeitPlan/design/screens/plan.png) | `11ccef29c6204cce8fc95ba80b104273` | Plan - Schedule & Timeline |
| [`design/screens/goals.png`](./local-path/folder%20of%20all/ZeitPlan/design/screens/goals.png) | `04f554a14fff4631adce1db32519f3cf` | Goals |
| [`design/screens/stats.png`](./local-path/folder%20of%20all/ZeitPlan/design/screens/stats.png) | `9eb3295bd3b34adc9e3d0afefb947d57` | Stats |
| [`design/screens/learned.png`](./local-path/folder%20of%20all/ZeitPlan/design/screens/learned.png) | `12585e18fd664283802ac3effef026b4` | What Metis learned |
| [`design/screens/chat.png`](./local-path/folder%20of%20all/ZeitPlan/design/screens/chat.png) | `1ba5b042190643b3a66714b5b2a52b8f` | AI Chat |
