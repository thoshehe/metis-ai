import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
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
  ProgressBar,
  SegmentedControl,
  Tooltip,
  LoadingState,
  EmptyState,
  ErrorState,
} from '../../components/metis';
import { useHomeData } from '../../data/home';
import { usePageTitle } from '../../hooks/metis';
import { TriangleAlert, Check, ArrowRight, X } from 'lucide-react';

export const HomePage: React.FC = () => {
  usePageTitle('Home');
  const navigate = useNavigate();

  const {
    status,
    data,
    error,
    onAcceptMove,
    onDismissSuggestion,
    onMarkComplete,
    onReset,
  } = useHomeData();

  const [planView, setPlanView] = useState<'list' | 'timeline'>('list');
  const [detailsOpen, setDetailsOpen] = useState(false);

  // Handle simulation states
  if (status === 'loading') {
    return (
      <MetisShell>
        <div className="space-y-6 max-w-[1200px] mx-auto font-metis-sans">
          <LoadingState label="Loading your daily schedule..." rows={5} />
        </div>
      </MetisShell>
    );
  }

  if (status === 'error') {
    return (
      <MetisShell>
        <div className="space-y-6 max-w-[1200px] mx-auto font-metis-sans">
          <ErrorState
            title="Unable to load schedule"
            message={error || 'An unexpected error occurred while reading your focus plan.'}
            onRetry={onReset}
            retryLabel="Retry"
          />
        </div>
      </MetisShell>
    );
  }

  if (status === 'empty' || !data) {
    return (
      <MetisShell>
        <div className="space-y-6 max-w-[1200px] mx-auto font-metis-sans">
          <EmptyState
            title="No focus tasks scheduled"
            description="Your plan is clear for today. Add a new task to allocate deep focus capacity."
            actionLabel="+ New task"
            onAction={() => navigate('/new-task')}
          />
        </div>
      </MetisShell>
    );
  }

  const {
    user,
    tasksLeftText,
    isAtRisk,
    bannerText,
    currentTask,
    todayFocus,
    weekFocus,
    monthFocus,
    planRows,
    suggestedAction,
  } = data;

  return (
    <MetisShell>
      <div className="space-y-8 font-metis-sans pb-12">
        {/* Page Greeting & Subtitle */}
        <header className="space-y-1">
          <h1 className="text-[28px] leading-[36px] font-semibold text-metis-text tracking-tight">
            {user.greetingFull}
          </h1>
          <p className="text-[15px] leading-[24px] text-metis-text-secondary">
            {tasksLeftText}
          </p>
        </header>

        {/* At-Risk Banner (Text only, Triangle icon or filled dot, role="status") */}
        <section
          role="status"
          aria-live="polite"
          className="p-4 rounded-xl border border-metis-border bg-metis-white flex items-center justify-between"
        >
          <div className="flex items-center gap-3 text-sm font-medium text-metis-text">
            {isAtRisk ? (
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
            <span>{bannerText}</span>
          </div>
        </section>

        {/* Main 2-Column Dashboard Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (Row 1: Now Card, Row 2: Plan Card) */}
          <div className="lg:col-span-7 space-y-6">
            {/* 1. NOW CARD */}
            {currentTask && (
              <Card>
                <CardContent className="p-6 space-y-5">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-metis-text-secondary uppercase tracking-wider">
                      NOW
                    </p>
                    <h2 className="text-[22px] leading-[28px] font-semibold text-metis-text tracking-tight">
                      {currentTask.title}
                    </h2>
                    <p className="text-xs text-metis-text-secondary font-metis-mono tabular-nums">
                      {currentTask.ticketDisplay}
                    </p>
                  </div>

                  {/* Progress Bar (single bar shown once) */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs select-none">
                      <span className="font-semibold text-metis-text-secondary uppercase tracking-wider">
                        PROGRESS
                      </span>
                      <span className="font-semibold font-metis-mono tabular-nums text-metis-text">
                        {currentTask.progressPercent}%
                      </span>
                    </div>
                    <ProgressBar
                      value={currentTask.progressPercent}
                      size="sm"
                      ariaLabel={`Progress for ${currentTask.title}`}
                    />
                  </div>

                  {/* Metrics Row: Planned / Done / Left */}
                  <div className="grid grid-cols-3 gap-4 pt-1">
                    <div className="space-y-1">
                      <p className="text-xs text-metis-text-secondary">Planned</p>
                      <p className="text-xl font-medium font-metis-mono tabular-nums text-metis-text">
                        {currentTask.plannedFormatted}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-metis-text-secondary">Done</p>
                      <p className="text-xl font-medium font-metis-mono tabular-nums text-metis-text">
                        {currentTask.doneFormatted}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-metis-text-secondary">Left</p>
                      <p className="text-xl font-medium font-metis-mono tabular-nums text-metis-text">
                        {currentTask.leftFormatted}
                      </p>
                    </div>
                  </div>

                  {/* Buttons & Details Dialog */}
                  <div className="flex items-center gap-3 pt-2">
                    <Button
                      variant="primary"
                      onClick={() => onMarkComplete(currentTask.id)}
                      leftIcon={<Check className="w-4 h-4 stroke-[2.5]" />}
                    >
                      Mark complete
                    </Button>

                    <Dialog.Root open={detailsOpen} onOpenChange={setDetailsOpen}>
                      <Dialog.Trigger asChild>
                        <Button variant="secondary">
                          Open details
                        </Button>
                      </Dialog.Trigger>
                      <Dialog.Portal>
                        <Dialog.Overlay className="fixed inset-0 bg-black/40 z-50 animate-in fade-in motion-reduce:animate-none" />
                        <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-sm bg-metis-surface rounded-xl border border-metis-divider p-6 z-50 space-y-4 focus-visible:outline-none animate-in fade-in zoom-in-95 motion-reduce:animate-none">
                          <div className="flex items-start justify-between">
                            <div>
                              <Dialog.Title className="text-lg font-semibold text-metis-text">
                                {currentTask.title}
                              </Dialog.Title>
                              <Dialog.Description className="text-xs text-metis-text-secondary font-metis-mono pt-0.5">
                                {currentTask.ticketDisplay}
                              </Dialog.Description>
                            </div>
                            <Dialog.Close asChild>
                              <button
                                type="button"
                                aria-label="Close dialog"
                                className="p-1 rounded-md text-metis-text-secondary hover:text-metis-text hover:bg-metis-surface-subtle metis-focus-ring"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </Dialog.Close>
                          </div>

                          <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-metis-surface-subtle border border-metis-border text-center">
                            <div>
                              <span className="block text-xs text-metis-text-secondary">Planned</span>
                              <span className="text-sm font-semibold font-metis-mono tabular-nums text-metis-text">
                                {currentTask.plannedFormatted}
                              </span>
                            </div>
                            <div>
                              <span className="block text-xs text-metis-text-secondary">Done</span>
                              <span className="text-sm font-semibold font-metis-mono tabular-nums text-metis-text">
                                {currentTask.doneFormatted}
                              </span>
                            </div>
                            <div>
                              <span className="block text-xs text-metis-text-secondary">Left</span>
                              <span className="text-sm font-semibold font-metis-mono tabular-nums text-metis-text">
                                {currentTask.leftFormatted}
                              </span>
                            </div>
                          </div>

                          <div className="flex justify-end pt-2">
                            <Dialog.Close asChild>
                              <Button variant="secondary" size="sm">
                                Close
                              </Button>
                            </Dialog.Close>
                          </div>
                        </Dialog.Content>
                      </Dialog.Portal>
                    </Dialog.Root>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 2. PLAN CARD */}
            <Card>
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-[20px] leading-[28px] font-semibold text-metis-text tracking-tight">
                    Plan
                  </h2>
                  <SegmentedControl<'list' | 'timeline'>
                    value={planView}
                    onChange={setPlanView}
                    options={[
                      { value: 'list', label: 'List' },
                      { value: 'timeline', label: 'Timeline' },
                    ]}
                  />
                </div>

                {/* Plan Content: List or Timeline view */}
                {planView === 'list' ? (
                  <div className="divide-y divide-metis-border pt-2" role="list">
                    {planRows.map((row) => (
                      <div
                        key={row.id}
                        role="listitem"
                        className="py-3 flex items-center justify-between gap-3 text-sm"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {row.statusDot === 'current' ? (
                            <span
                              role="img"
                              aria-label="In progress"
                              className="w-2 h-2 rounded-full bg-metis-black flex-shrink-0"
                            />
                          ) : row.statusDot === 'risk' ? (
                            <TriangleAlert
                              role="img"
                              aria-label="At risk"
                              className="w-3.5 h-3.5 text-metis-text flex-shrink-0 stroke-[2]"
                            />
                          ) : (
                            <span
                              role="img"
                              aria-label="Scheduled"
                              className="w-2 h-2 rounded-full border border-metis-control-border bg-metis-surface-subtle flex-shrink-0"
                            />
                          )}
                          <span className="font-medium text-metis-text truncate">
                            {row.title}
                          </span>
                          {row.pushesPastTarget && (
                            <Tooltip content={row.tooltipText || 'Pushes today past target'}>
                              <span
                                tabIndex={0}
                                className="text-xs font-normal border border-metis-control-border text-metis-text px-2 py-0.5 rounded-md cursor-help metis-focus-ring"
                              >
                                Pushes today past target
                              </span>
                            </Tooltip>
                          )}
                        </div>

                        <span className="text-xs font-metis-mono tabular-nums text-metis-text-secondary whitespace-nowrap flex-shrink-0">
                          {row.timeDisplay}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  /* Timeline view: Simple chronological time presentation */
                  <div className="space-y-4 pt-3 border-l-2 border-metis-border ml-2 pl-4" role="list">
                    {planRows.map((row) => (
                      <div key={row.id} role="listitem" className="space-y-1">
                        <p className="text-xs font-metis-mono tabular-nums text-metis-text-secondary">
                          {row.dateDisplay}
                        </p>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-metis-text">
                            {row.title}
                          </p>
                          {row.pushesPastTarget && (
                            <Tooltip content={row.tooltipText || 'Pushes today past target'}>
                              <span
                                tabIndex={0}
                                className="text-xs border border-metis-control-border text-metis-text px-1.5 py-0.5 rounded cursor-help metis-focus-ring"
                              >
                                Shortfall risk
                              </span>
                            </Tooltip>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-2">
                  <Link
                    to="/plan"
                    className="text-sm font-medium text-metis-text hover:underline inline-flex items-center gap-1 metis-focus-ring rounded"
                  >
                    <span>Open full calendar</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column (Row 1: Today Card, Row 2: Inverted Card) */}
          <div className="lg:col-span-5 space-y-6">
            {/* 3. TODAY CARD */}
            <Card>
              <CardContent className="p-6 space-y-5">
                <p className="text-xs font-semibold text-metis-text-secondary uppercase tracking-wider">
                  TODAY
                </p>

                {/* Hero Numeral: 56px / 64px in JetBrains Mono tabular-nums */}
                <div className="space-y-1">
                  <div className="flex items-baseline gap-2.5 flex-wrap">
                    <span className="text-[56px] leading-[64px] font-medium font-metis-mono tabular-nums tracking-tight text-metis-text">
                      {todayFocus.doneFormatted}
                    </span>
                    <span className="text-sm font-normal text-metis-text-secondary font-metis-sans">
                      of {todayFocus.targetFormatted} focus target
                    </span>
                  </div>

                  {/* One single progress bar for today */}
                  <ProgressBar
                    value={todayFocus.percent}
                    size="md"
                    ariaLabel={`Today focus: ${todayFocus.doneFormatted} of ${todayFocus.targetFormatted}`}
                  />
                </div>

                <hr className="border-t border-metis-border" />

                {/* Sub-metrics: This week & This month */}
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-metis-text-secondary font-medium">{weekFocus.label}</span>
                      <span className="font-metis-mono tabular-nums font-medium text-metis-text">
                        {weekFocus.ratioFormatted}
                      </span>
                    </div>
                    <ProgressBar
                      value={weekFocus.percent}
                      size="sm"
                      ariaLabel={`${weekFocus.label}: ${weekFocus.ratioFormatted}`}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-metis-text-secondary font-medium">{monthFocus.label}</span>
                      <span className="font-metis-mono tabular-nums font-medium text-metis-text">
                        {monthFocus.ratioFormatted}
                      </span>
                    </div>
                    <ProgressBar
                      value={monthFocus.percent}
                      size="sm"
                      ariaLabel={`${monthFocus.label}: ${monthFocus.ratioFormatted}`}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 4. ONE INVERTED CARD ("Suggested next step") */}
            {suggestedAction && (
              <InvertedCard>
                <InvertedCardHeader>
                  <p className="text-xs font-semibold uppercase tracking-wider text-metis-text-inverse-secondary">
                    SUGGESTED NEXT STEP
                  </p>
                  <InvertedCardTitle className="text-lg font-semibold text-metis-white">
                    {suggestedAction.title}
                  </InvertedCardTitle>
                  <InvertedCardDescription className="text-sm text-metis-text-inverse-secondary">
                    {suggestedAction.description}
                  </InvertedCardDescription>
                </InvertedCardHeader>

                <InvertedCardFooter className="pt-4 flex items-center gap-3">
                  <Button
                    variant="inverted-primary"
                    size="sm"
                    onClick={onAcceptMove}
                  >
                    Accept move
                  </Button>
                  <Button
                    variant="inverted-secondary"
                    size="sm"
                    onClick={onDismissSuggestion}
                  >
                    Keep as is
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

