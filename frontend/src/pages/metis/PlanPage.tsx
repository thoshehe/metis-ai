import React from 'react';
import {
  MetisShell,
  Card,
  CardContent,
  InvertedCard,
  InvertedCardHeader,
  InvertedCardTitle,
  InvertedCardDescription,
  InvertedCardFooter,
  Button,
  Chip,
  Tooltip,
  Hatch,
  LoadingState,
  EmptyState,
  ErrorState,
} from '../../components/metis';
import { usePlanData, PositionedBlock } from '../../data/plan';
import { usePageTitle } from '../../hooks/metis';
import { TriangleAlert } from 'lucide-react';

export const PlanPage: React.FC = () => {
  usePageTitle('Plan');

  const { status, data, error, onAcceptMove, onDismissProposal } = usePlanData();

  if (status === 'loading') {
    return (
      <MetisShell>
        <LoadingState label="Loading schedule and focus capacity..." rows={5} />
      </MetisShell>
    );
  }

  if (status === 'empty') {
    return (
      <MetisShell>
        <EmptyState
          title="No tasks planned"
          description="Your calendar and focus schedule are clear for today."
          actionLabel="+ New task"
          onAction={() => {
            window.location.href = '/new-task';
          }}
        />
      </MetisShell>
    );
  }

  if (status === 'error' || !data) {
    return (
      <MetisShell>
        <ErrorState
          title="Unable to load plan"
          message={error || 'Failed to synchronize schedule from calibration engine.'}
          onRetry={() => window.location.reload()}
        />
      </MetisShell>
    );
  }

  const { header, banner, timeline, capacityCard, proposal, scheduledTasks } = data;

  return (
    <MetisShell>
      <div className="space-y-6 max-w-[1200px] mx-auto pb-16">
        {/* Page Title & Subtitle */}
        <header className="space-y-1">
          <h1 className="text-[28px] leading-[36px] font-semibold text-metis-text tracking-tight">
            {header.title}
          </h1>
          <p className="text-[15px] leading-[24px] text-metis-text-secondary">
            {header.subtitle}
          </p>
        </header>

        {/* At-Risk / Fits Banner */}
        <section
          role="status"
          aria-live="polite"
          className="p-4 rounded-xl border border-metis-border bg-metis-white flex items-center justify-between"
        >
          <div className="flex items-center gap-3 text-sm font-medium text-metis-text">
            {banner.isAtRisk ? (
              <TriangleAlert
                aria-hidden="true"
                className="w-4 h-4 text-metis-text flex-shrink-0 stroke-[2]"
              />
            ) : (
              <span
                aria-hidden="true"
                className="w-2 h-2 rounded-full bg-metis-black flex-shrink-0"
              />
            )}
            <span>{banner.text}</span>
          </div>
        </section>

        {/* 2-Column Dashboard Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* ========================================================
              LEFT COLUMN: Timeline Card + Tasks List (lg:col-span-8)
              ======================================================== */}
          <div className="lg:col-span-8 space-y-6">
            <Card>
              <CardContent className="p-6 space-y-6">
                {/* Timeline Header */}
                <div className="space-y-1 border-b border-metis-border pb-4">
                  <span className="text-xs font-semibold uppercase tracking-wider text-metis-text-secondary">
                    TIMELINE
                  </span>
                  <h2 className="text-[20px] leading-[28px] font-semibold text-metis-text tracking-tight">
                    Today's schedule
                  </h2>
                  <p className="text-xs text-metis-text-secondary">
                    Current time: {timeline.nowTimeFormatted} · Working hours 9:00 AM–6:00 PM
                  </p>
                </div>

                {/* Vertical Timeline Canvas */}
                <div className="relative pt-2 pb-6">
                  {/* Left Axis Hour Labels & Horizontal Grid Lines */}
                  <div className="relative h-[480px] w-full">
                    {timeline.hourMarkers.map((marker) => (
                      <div
                        key={marker.timeLabel}
                        style={{ top: `${marker.topPercent}%` }}
                        className="absolute left-0 right-0 flex items-center gap-3 -translate-y-1/2 pointer-events-none"
                      >
                        <span className="w-16 text-right text-xs font-metis-mono tabular-nums text-metis-text-secondary flex-shrink-0 select-none">
                          {marker.timeLabel}
                        </span>
                        <div className="flex-1 border-t border-metis-border" />
                      </div>
                    ))}

                    {/* Timeline Schedule Blocks Container */}
                    <div
                      role="list"
                      aria-label="Timeline schedule blocks"
                      className="absolute left-20 right-0 top-0 bottom-0 pointer-events-auto"
                    >
                      {timeline.positionedBlocks.map((block) => (
                        <TimelineBlockCard key={block.id} block={block} />
                      ))}

                      {/* "Now" Line Indicator (thin solid line across timeline at 2:30 PM) */}
                      <div
                        style={{ top: `${timeline.nowLinePercent}%` }}
                        className="absolute left-0 right-0 -translate-y-1/2 flex items-center z-20 pointer-events-none"
                        aria-hidden="true"
                      >
                        <div className="w-2 h-2 rounded-full bg-metis-black -ml-1 flex-shrink-0" />
                        <div className="flex-1 border-t-2 border-metis-black" />
                        <span className="ml-2 text-xs font-semibold font-metis-mono tabular-nums bg-metis-black text-metis-white px-2 py-0.5 rounded">
                          Now {timeline.nowTimeFormatted}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Timeline Legend */}
                  <div className="flex items-center justify-center gap-6 text-xs text-metis-text-secondary pt-6 border-t border-metis-border flex-wrap">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-metis-track border border-metis-border" />
                      <span>Morning Focus (Completed)</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-metis-black" />
                      <span>In Progress (Ends 3:56 PM)</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm metis-hatch border border-metis-border" />
                      <span>Over-target duration</span>
                    </span>
                  </div>
                </div>

                {/* Scheduled Tasks List */}
                <div className="pt-4 border-t border-metis-border space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-metis-text-secondary">
                    <span>TASKS</span>
                    <span className="font-metis-mono tabular-nums">
                      {scheduledTasks.length} scheduled
                    </span>
                  </div>

                  <div className="divide-y divide-metis-border" role="list">
                    {scheduledTasks.map((t) => (
                      <div
                        key={t.id}
                        role="listitem"
                        tabIndex={0}
                        className="py-3.5 flex items-center justify-between gap-4 text-sm metis-focus-ring rounded-lg px-2"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {t.statusDot === 'current' ? (
                            <span
                              aria-label="In progress"
                              className="w-2 h-2 rounded-full bg-metis-black flex-shrink-0"
                            />
                          ) : t.statusDot === 'risk' ? (
                            <TriangleAlert
                              aria-label="At risk"
                              className="w-3.5 h-3.5 text-metis-text flex-shrink-0 stroke-[2]"
                            />
                          ) : t.statusDot === 'completed' ? (
                            <span
                              aria-label="Completed"
                              className="w-2 h-2 rounded-full bg-metis-control-border flex-shrink-0"
                            />
                          ) : (
                            <span
                              aria-label="Scheduled"
                              className="w-2 h-2 rounded-full border border-metis-control-border bg-metis-surface-subtle flex-shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="font-medium text-metis-text truncate">{t.title}</p>
                            {t.ticketDisplay && (
                              <p className="text-xs text-metis-text-secondary font-metis-mono">
                                {t.ticketDisplay}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-3 flex-shrink-0 text-right">
                          <span className="text-xs text-metis-text-secondary font-metis-mono tabular-nums">
                            {t.timeDisplay}
                          </span>
                          <span className="text-xs font-semibold font-metis-mono tabular-nums text-metis-text">
                            {t.durationDisplay}
                          </span>
                          {t.pushesPastTarget && (
                            <Tooltip content="Pushes today past 6h target">
                              <span
                                tabIndex={0}
                                className="text-xs border border-metis-control-border text-metis-text px-1.5 py-0.5 rounded cursor-help metis-focus-ring"
                              >
                                Pushes today past target
                              </span>
                            </Tooltip>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ========================================================
              RIGHT COLUMN: Capacity Card + Proposal Box (lg:col-span-4)
              ======================================================== */}
          <div className="lg:col-span-4 space-y-6">
            {/* 1. Capacity Side Card ("Today vs target") */}
            <Card>
              <CardContent className="p-6 space-y-5">
                <span className="text-xs font-semibold uppercase tracking-wider text-metis-text-secondary">
                  CAPACITY
                </span>

                {/* Hero Numeral: 56px in JetBrains Mono tabular-nums */}
                <div className="space-y-1">
                  <div className="flex items-baseline gap-2.5 flex-wrap">
                    <span className="text-[56px] leading-[64px] font-medium font-metis-mono tabular-nums tracking-tight text-metis-text">
                      {capacityCard.heroNumeral}
                    </span>
                    <span className="text-sm font-normal text-metis-text-secondary font-metis-sans">
                      of {capacityCard.targetFormatted} focus target logged today
                    </span>
                  </div>

                  {/* Dual-segment Progress Bar: solid target + hatched overage */}
                  <div
                    role="progressbar"
                    aria-label={`Capacity: ${capacityCard.heroNumeral} of ${capacityCard.targetFormatted}`}
                    aria-valuenow={capacityCard.targetPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-3 w-full bg-metis-timeline rounded-full overflow-hidden flex border border-metis-border"
                  >
                    <div
                      style={{ width: `${capacityCard.targetPercent}%` }}
                      className="h-full bg-metis-black transition-all duration-300"
                    />
                    {capacityCard.overagePercent > 0 && (
                      <Hatch
                        style={{ width: `${capacityCard.overagePercent}%` }}
                        className="h-full border-l border-metis-border transition-all duration-300"
                      />
                    )}
                  </div>

                  {/* Caption: "1h 53m over" (derived) */}
                  <p className="text-xs text-metis-text-secondary pt-0.5">
                    <span className="font-metis-mono tabular-nums font-medium text-metis-text">
                      {capacityCard.overageCaption}
                    </span>
                  </p>
                </div>

                {/* Metrics Breakdown */}
                <div className="space-y-3 pt-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-metis-text-secondary">Remaining focus today</span>
                    <span className="font-metis-mono tabular-nums font-semibold text-metis-text">
                      {capacityCard.remainingFocusToday}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-xs text-metis-text-secondary">Planned work remaining</span>
                    <span className="font-metis-mono tabular-nums font-semibold text-metis-text">
                      {capacityCard.plannedWorkRemaining}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-xs text-metis-text-secondary inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm metis-hatch border border-metis-border" />
                      <span>Capacity shortfall</span>
                    </span>
                    <span className="font-metis-mono tabular-nums font-semibold text-metis-text">
                      {capacityCard.overageFormatted}
                    </span>
                  </div>

                  <hr className="border-t border-metis-border my-2" />

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-metis-text-secondary">This week</span>
                    <span className="font-metis-mono tabular-nums font-medium text-metis-text">
                      {capacityCard.weekRatioFormatted}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-metis-text-secondary">This month</span>
                    <span className="font-metis-mono tabular-nums font-medium text-metis-text">
                      {capacityCard.monthRatioFormatted}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 2. Exactly ONE InvertedCard: Rebalance Proposal Box */}
            {proposal && (
              <InvertedCard>
                <InvertedCardHeader>
                  <p className="text-xs font-semibold uppercase tracking-wider text-metis-text-inverse-secondary">
                    REBALANCE TODAY
                  </p>
                  <InvertedCardTitle>{proposal.title}</InvertedCardTitle>
                  <InvertedCardDescription>
                    {proposal.description}
                  </InvertedCardDescription>
                </InvertedCardHeader>
                <InvertedCardFooter className="flex items-center gap-3 pt-3">
                  <Button variant="inverted-primary" onClick={onAcceptMove}>
                    Accept
                  </Button>
                  <Button variant="inverted-secondary" onClick={onDismissProposal}>
                    Dismiss
                  </Button>
                </InvertedCardFooter>
              </InvertedCard>
            )}
          </div>
        </div>
      </div>
    </MetisShell>
  );
};

// Component: Individual positioned block inside the vertical timeline
const TimelineBlockCard: React.FC<{ block: PositionedBlock }> = ({ block }) => {
  const isMorning = block.id === 'block-morning-focus';
  const isLunch = block.id === 'block-lunch';
  const isBuffer = block.id === 'block-buffer';
  const isSprint = block.id === 'task-482';
  const isReview = block.id === 'task-483';

  if (isBuffer) {
    return (
      <div
        style={{
          top: `${block.topPercent}%`,
          height: `${block.heightPercent}%`,
        }}
        aria-label="4-minute buffer"
        className="absolute left-2 right-2 metis-hatch border-x border-metis-border z-10"
      />
    );
  }

  if (isMorning) {
    return (
      <div
        style={{
          top: `${block.topPercent}%`,
          height: `${block.heightPercent}%`,
        }}
        role="listitem"
        tabIndex={0}
        aria-label={`Morning Focus (Done): ${block.startFormatted} to ${block.endFormatted}`}
        className="absolute left-2 right-2 bg-metis-track border border-metis-border rounded-lg p-3 flex flex-col justify-between text-xs metis-focus-ring cursor-default z-10"
      >
        <div className="flex items-center justify-between">
          <span className="font-semibold text-metis-text">Morning Focus</span>
          <Chip variant="subtle" isMono>
            Done
          </Chip>
        </div>
        <span className="font-metis-mono tabular-nums text-metis-text-secondary">
          {block.startFormatted}–{block.endFormatted} ({block.durationFormatted})
        </span>
      </div>
    );
  }

  if (isLunch) {
    return (
      <div
        style={{
          top: `${block.topPercent}%`,
          height: `${block.heightPercent}%`,
        }}
        role="listitem"
        tabIndex={0}
        aria-label={`Lunch: ${block.startFormatted} to ${block.endFormatted}`}
        className="absolute left-2 right-2 bg-metis-surface-subtle border border-metis-border rounded-lg p-3 flex items-center justify-between text-xs metis-focus-ring cursor-default z-10"
      >
        <div className="flex items-center gap-2">
          <span className="font-medium text-metis-text">Lunch</span>
          <Chip variant="outline">Calendar</Chip>
        </div>
        <span className="font-metis-mono tabular-nums text-metis-text-secondary">
          {block.startFormatted}–{block.endFormatted}
        </span>
      </div>
    );
  }

  if (isSprint) {
    return (
      <div
        style={{
          top: `${block.topPercent}%`,
          height: `${block.heightPercent}%`,
        }}
        role="listitem"
        tabIndex={0}
        aria-label={`AI Research Sprint (Now): ${block.startFormatted} to ${block.endFormatted}`}
        className="absolute left-2 right-2 bg-metis-black text-metis-white rounded-lg p-3 flex flex-col justify-between text-xs metis-focus-ring cursor-default z-10"
      >
        <div className="flex items-center justify-between">
          <span className="font-semibold truncate">#482 Sprint</span>
          <span className="font-metis-mono tabular-nums text-xs opacity-90">
            Ends {block.endFormatted}
          </span>
        </div>
        <span className="font-metis-mono tabular-nums opacity-80">
          {block.startFormatted}–{block.endFormatted}
        </span>
      </div>
    );
  }

  if (isReview) {
    return (
      <div
        style={{
          top: `${block.topPercent}%`,
          height: `${block.heightPercent}%`,
        }}
        role="listitem"
        tabIndex={0}
        aria-label={`Model Review: ${block.startFormatted} to ${block.endFormatted}, pushes past target`}
        className="absolute left-2 right-2 bg-metis-white border-2 border-metis-black rounded-lg p-3 flex flex-col justify-between text-xs metis-focus-ring cursor-default z-10"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-metis-text truncate">Model Review</span>
          <Tooltip content="Pushes today past 6h focus target">
            <span className="inline-flex items-center gap-1 text-xs border border-metis-control-border text-metis-text px-1.5 py-0.5 rounded cursor-help flex-shrink-0">
              <TriangleAlert className="w-3 h-3 stroke-[2] text-metis-text" />
              <span>Pushes past target</span>
            </span>
          </Tooltip>
        </div>
        <span className="font-metis-mono tabular-nums text-metis-text-secondary">
          {block.startFormatted}–{block.endFormatted} ({block.durationFormatted})
        </span>
      </div>
    );
  }

  // Fallback generic block
  return (
    <div
      style={{
        top: `${block.topPercent}%`,
        height: `${block.heightPercent}%`,
      }}
      role="listitem"
      tabIndex={0}
      className="absolute left-2 right-2 bg-metis-white border border-metis-border rounded-lg p-3 text-xs metis-focus-ring z-10"
    >
      <span className="font-medium text-metis-text">{block.title}</span>
    </div>
  );
};
