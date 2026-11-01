import React, { useState } from 'react';
import {
  MetisShell,
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  InvertedCard,
  InvertedCardHeader,
  InvertedCardTitle,
  InvertedCardDescription,
  InvertedCardContent,
  InvertedCardDivider,
  InvertedCardFooter,
  Input,
  Select,
  Textarea,
  SegmentedControl,
  Chip,
  DurationChipGroup,
  ProgressBar,
  Switch,
  Hatch,
  HatchPattern,
  Tooltip,
  FormError,
  EmptyState,
  LoadingState,
  ErrorState,
} from '../../components/metis';
import { usePageTitle } from '../../hooks/metis';
import {
  Search,
  Plus,
  Sparkles,
  Check,
  ArrowRight,
  Info,
  Calendar,
} from 'lucide-react';

export const ComponentsPreview: React.FC = () => {
  usePageTitle('Components Preview');

  // Interactive state demos
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [duration, setDuration] = useState('90m');
  const [inputValue, setInputValue] = useState('Quarterly Strategy Review');
  const [inputError, setInputError] = useState('Task duration exceeds remaining daily capacity');
  const [progress, setProgress] = useState(68);
  const [isLoading, setIsLoading] = useState(false);

  // Phase 1c states
  const [autoSchedule, setAutoSchedule] = useState(true);
  const [bufferProtection, setBufferProtection] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  return (
    <MetisShell>
      <div className="space-y-10 pb-16 font-metis-sans">
        {/* Page Title */}
        <div className="space-y-1">
          <h1 className="text-[28px] leading-[36px] font-semibold text-metis-text tracking-tight">
            Design Primitives Preview (Phase 1b & 1c)
          </h1>
          <p className="text-[15px] leading-[24px] text-metis-text-secondary">
            Core form, display, and state primitives adhering strictly to DESIGN.md Section 1 resolved decisions.
          </p>
        </div>

        {/* 1. BUTTONS */}
        <section className="space-y-4">
          <h2 className="text-[20px] leading-[28px] font-semibold text-metis-text">
            1. Buttons
          </h2>
          <Card>
            <CardContent className="pt-6 space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-metis-text-secondary uppercase tracking-wider">
                  Variants
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="primary" leftIcon={<Plus className="w-4 h-4 stroke-[2.5]" />}>
                    Primary Action
                  </Button>
                  <Button variant="secondary">
                    Secondary Action
                  </Button>
                  <Button variant="ghost">
                    Ghost Action
                  </Button>
                  <Button
                    variant="primary"
                    isLoading={isLoading}
                    onClick={() => {
                      setIsLoading(true);
                      setTimeout(() => setIsLoading(false), 1500);
                    }}
                  >
                    {isLoading ? 'Processing...' : 'Click to Load'}
                  </Button>
                  <Button variant="primary" disabled>
                    Disabled
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-metis-text-secondary uppercase tracking-wider">
                  Sizes (Strict 12px Floor)
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <Button size="sm">Small (h-8)</Button>
                  <Button size="md">Default (h-10)</Button>
                  <Button size="lg">Large (h-11)</Button>
                  <Button size="icon" aria-label="Add item">
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* 2. INVERTED CARD (Max 1 per viewport rule) */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[20px] leading-[28px] font-semibold text-metis-text">
              2. Inverted Insight Card (Strict Limit: 1 Per Viewport)
            </h2>
            <span className="text-xs font-metis-mono tabular-nums text-metis-text-secondary bg-metis-surface-subtle border border-metis-border px-2 py-0.5 rounded-md">
              bg-black text-white
            </span>
          </div>

          <InvertedCard>
            <InvertedCardHeader>
              <div className="flex items-center gap-2 text-xs font-metis-mono text-metis-text-inverse-secondary">
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI SCHEDULE RECOMMENDATION</span>
              </div>
              <InvertedCardTitle>
                Move 45m buffer to prevent evening spillover
              </InvertedCardTitle>
              <InvertedCardDescription>
                Metis detected a potential 38-minute deficit before your 5:00 PM team sync. We can adjust non-critical focus blocks now.
              </InvertedCardDescription>
            </InvertedCardHeader>

            <InvertedCardContent>
              <div className="p-3 bg-white/5 border border-white/10 rounded-lg text-xs font-metis-mono space-y-1">
                <div className="flex justify-between text-white/90">
                  <span>Current free buffer:</span>
                  <span className="tabular-nums font-semibold">12m</span>
                </div>
                <div className="flex justify-between text-white/90">
                  <span>Projected shortfall:</span>
                  <span className="tabular-nums font-semibold">-38m</span>
                </div>
              </div>
            </InvertedCardContent>

            <InvertedCardDivider />

            <InvertedCardFooter>
              <span className="text-xs text-metis-text-inverse-secondary">No data modified yet</span>
              <div className="flex items-center gap-2">
                <Button variant="inverted-secondary" size="sm">
                  Dismiss
                </Button>
                <Button variant="inverted-primary" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                  Apply Schedule
                </Button>
              </div>
            </InvertedCardFooter>
          </InvertedCard>
        </section>

        {/* 3. SWITCH (Phase 1c: 36x20, visible On/Off text, keyboard Space/Enter) */}
        <section className="space-y-4">
          <h2 className="text-[20px] leading-[28px] font-semibold text-metis-text">
            3. Switch Controls (Tactile Toggle with Visible Text)
          </h2>
          <Card>
            <CardHeader>
              <CardTitle>Scheduling Preferences</CardTitle>
              <CardDescription>
                Track is 36x20px with black on, border off, 16px white thumb, visible text state, role="switch", and Space/Enter support.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Switch
                label="Auto-schedule incoming tasks"
                description="Automatically allocate focus blocks into free calendar windows"
                checked={autoSchedule}
                onChange={setAutoSchedule}
              />
              <hr className="border-t border-metis-border" />
              <Switch
                label="Buffer protection lock"
                description="Keep minimum 15m buffer between meetings and deep work"
                checked={bufferProtection}
                onChange={setBufferProtection}
              />
              <hr className="border-t border-metis-border" />
              <Switch
                label="Experimental workload calibration"
                description="Locked while historical evidence is below 20 completed tasks"
                checked={false}
                onChange={() => {}}
                disabled
              />
            </CardContent>
          </Card>
        </section>

        {/* 4. FORM CONTROLS & MONOCHROME VALIDATION */}
        <section className="space-y-4">
          <h2 className="text-[20px] leading-[28px] font-semibold text-metis-text">
            4. Form Controls & Monochrome Validation
          </h2>
          <Card>
            <CardHeader>
              <CardTitle>Task Information</CardTitle>
              <CardDescription>
                Inputs feature control-border borders (WCAG 3:1 non-text contrast), 8px radius, and standalone FormError validation.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Task Title"
                  required
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  helperText="Clear, actionable task summary"
                />

                <Input
                  label="Search Focus Tickets"
                  leftElement={<Search className="w-4 h-4" />}
                  placeholder="Filter by ticket ID or name..."
                  isMono
                />
              </div>

              {/* Validation error example */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Estimated Duration (Minutes)"
                  required
                  isMono
                  value="240"
                  error={inputError}
                  onChange={() => setInputError('')}
                />

                <Select
                  label="Project Scope"
                  options={[
                    { value: 'zeitplan', label: 'ZeitPlan Frontend Modernization' },
                    { value: 'backend', label: 'Workload Engine Calibration' },
                    { value: 'research', label: 'AI Optimization Benchmarks' },
                  ]}
                  helperText="Determines capacity pool"
                />
              </div>

              <Textarea
                label="Task Notes / Context"
                placeholder="Add acceptance criteria or relevant links..."
                rows={3}
                helperText="Markdown syntax is supported"
              />

              {/* Standalone FormError demo */}
              <div className="p-4 bg-metis-surface-subtle border border-metis-border rounded-lg space-y-2">
                <p className="text-xs font-semibold text-metis-text-secondary uppercase tracking-wider">
                  Standalone FormError Primitive
                </p>
                <FormError message="Global validation alert: Plan contains 1 unscheduled high-priority item" />
              </div>
            </CardContent>
            <CardFooter>
              <span className="text-xs text-metis-text-secondary">Draft auto-saved to workspace</span>
              <Button variant="primary" size="sm">
                Save Task
              </Button>
            </CardFooter>
          </Card>
        </section>

        {/* 5. TOOLTIPS (Phase 1c: Radix UI, Hover + Keyboard Focus) */}
        <section className="space-y-4">
          <h2 className="text-[20px] leading-[28px] font-semibold text-metis-text">
            5. Accessible Tooltips (Radix UI Primitive)
          </h2>
          <Card>
            <CardContent className="pt-6 space-y-4">
              <p className="text-sm text-metis-text-secondary">
                Accessible floating tooltips triggered on pointer hover and keyboard focus. Minimum 12px text floor.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <Tooltip content="Estimated accuracy based on 26 completed tasks in this project">
                  <Button variant="secondary" size="sm" leftIcon={<Info className="w-3.5 h-3.5" />}>
                    Accuracy Info (Hover or Tab)
                  </Button>
                </Tooltip>

                <Tooltip content="Synchronized with primary Google Calendar PDT (UTC-7)">
                  <Button variant="ghost" size="sm" leftIcon={<Calendar className="w-3.5 h-3.5" />}>
                    Calendar Sync Status
                  </Button>
                </Tooltip>

                <Tooltip content="High evidence rating: Variance < 12%">
                  <Chip variant="subtle" isMono>
                    89% Confidence
                  </Chip>
                </Tooltip>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* 6. SEGMENTED CONTROL & CHIPS */}
        <section className="space-y-4">
          <h2 className="text-[20px] leading-[28px] font-semibold text-metis-text">
            6. Segmented Controls & Duration Chips
          </h2>
          <Card>
            <CardContent className="pt-6 space-y-6">
              {/* Priority Selector (Strict low | medium | high enum) */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-metis-text">
                  Priority Selector (Strict `low` | `medium` | `high` Enum)
                </p>
                <SegmentedControl
                  value={priority}
                  onChange={setPriority}
                  options={[
                    { value: 'low', label: 'Low' },
                    { value: 'medium', label: 'Medium' },
                    { value: 'high', label: 'High' },
                  ]}
                />
              </div>

              {/* Duration Chips (Strict 30m, 1h, 90m, 2h, Custom) */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-metis-text">
                  Duration Chips (Strict `30m`, `1h`, `90m`, `2h`, `Custom` Options)
                </p>
                <DurationChipGroup
                  value={duration}
                  onChange={setDuration}
                />
              </div>

              {/* Static Badges */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-metis-text-secondary uppercase tracking-wider">
                  Static Badges (Strict 6px Radius, 12px Floor)
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Chip variant="subtle" icon={<Check className="w-3 h-3 text-metis-text" />}>
                    On Track
                  </Chip>
                  <Chip variant="solid" isMono>
                    {`#${482}`}
                  </Chip>
                  <Chip variant="outline" isMono>
                    1h 26m left
                  </Chip>
                  <Chip variant="selectable">
                    Geist Selectable
                  </Chip>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* 7. PROGRESS BARS & HATCH PATTERNS (CSS + SVG) */}
        <section className="space-y-4">
          <h2 className="text-[20px] leading-[28px] font-semibold text-metis-text">
            7. Progress Bars & Hatched Pattern (.metis-hatch & SVG &lt;pattern&gt;)
          </h2>
          <Card>
            <CardContent className="pt-6 space-y-6">
              <div className="space-y-2">
                <ProgressBar
                  label={`#${482} AI Research Sprint`}
                  value={progress}
                  showLabel
                  size="md"
                />
                <div className="flex items-center gap-2 pt-2">
                  <Button size="sm" variant="secondary" onClick={() => setProgress((p) => Math.max(0, p - 10))}>
                    -10%
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setProgress((p) => Math.min(100, p + 10))}>
                    +10%
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-metis-text">
                  Progress with Buffer and Hatched Deficit / Overage (.metis-hatch)
                </p>
                <ProgressBar
                  label="Daily Focus Allocation (6h Planned / 45m Shortfall)"
                  value={60}
                  bufferValue={15}
                  overageValue={25}
                  valueLabel="60% done · 25% deficit"
                  size="lg"
                />
              </div>

              {/* Shared SVG Hatch Pattern Demo for Charts */}
              <div className="space-y-2 pt-2">
                <p className="text-xs font-semibold text-metis-text">
                  Shared SVG &lt;pattern&gt; Component (for Recharts & SVG timelines)
                </p>
                <div className="p-4 border border-metis-border rounded-lg bg-metis-surface-subtle">
                  <svg className="w-full h-10 rounded-md" aria-label="SVG Hatch Pattern Demo">
                    <defs>
                      <HatchPattern id="preview-hatch-pattern" />
                    </defs>
                    <rect x="0" y="0" width="60%" height="100%" fill="currentColor" className="text-metis-black" />
                    <rect x="60%" y="0" width="20%" height="100%" fill="currentColor" className="text-metis-control-border" />
                    <rect x="80%" y="0" width="20%" height="100%" fill="url(#preview-hatch-pattern)" className="stroke-metis-border" strokeWidth="0.5" />
                  </svg>
                  <div className="flex justify-between text-xs font-metis-mono text-metis-text-secondary mt-2">
                    <span>Filled (Solid Black)</span>
                    <span>Buffer (Control Border)</span>
                    <span>Deficit (HatchPattern SVG)</span>
                  </div>
                </div>
              </div>

              {/* React Hatch container wrapper */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-metis-text">
                  React &lt;Hatch&gt; Container Wrapper
                </p>
                <Hatch className="w-full h-8 rounded-md border border-metis-border flex items-center justify-center">
                  <span className="text-xs font-semibold bg-metis-white px-2 py-0.5 rounded shadow-sm text-metis-text">
                    Deficit Zone (45° / 1.5px / 6px)
                  </span>
                </Hatch>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* 8. APPLICATION & FEEDBACK STATES */}
        <section className="space-y-4">
          <h2 className="text-[20px] leading-[28px] font-semibold text-metis-text">
            8. Application States (Empty, Loading Skeleton, Error with Retry)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Empty State */}
            <EmptyState
              title="No active tasks today"
              description="Your focus schedule is open. Add a new task to check realism against available capacity."
              actionLabel="+ Create task"
              onAction={() => alert('Add task clicked')}
            />

            {/* Loading State (Skeleton) */}
            <LoadingState label="Loading schedule metrics..." rows={3} />

            {/* Error State with Retry */}
            <ErrorState
              title="Unable to sync workload"
              message={`Failed to connect to calibration engine. Retried: ${retryCount} times.`}
              onRetry={() => setRetryCount((c) => c + 1)}
              retryLabel="Try Again"
            />
          </div>
        </section>
      </div>
    </MetisShell>
  );
};
