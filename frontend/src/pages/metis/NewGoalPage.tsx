import React from 'react';
import {
  MetisShell,
  Card,
  CardContent,
  Button,
  Input,
  Chip,
  ProgressBar,
  Tooltip,
} from '../../components/metis';
import { useNewGoalData } from '../../data/newGoal';
import { usePageTitle } from '../../hooks/metis';
import {
  Check,
  Info,
  TriangleAlert,
  ChevronDown,
} from 'lucide-react';

export const NewGoalPage: React.FC = () => {
  usePageTitle('New goal');

  const {
    title,
    setTitle,
    titleError,
    targetDate,
    setTargetDate,
    dateError,
    effortHours,
    setEffortHours,
    effortError,
    evaluation,
    resolutionOptions,
    selectedOptionId,
    setSelectedOptionId,
    isManualMode,
    tasks,
    isTasksExpanded,
    setIsTasksExpanded,
    submissionFeedback,
    handleCreatePlan,
    handleKeepAnyway,
    handleApplySelectedOption,
    handleCancel,
  } = useNewGoalData();

  return (
    <MetisShell>
      <div className="space-y-6 max-w-[1200px] mx-auto pb-20">
        {/* Single Page Title (H1) and Subtitle */}
        <header className="space-y-1">
          <h1 className="text-[28px] leading-[36px] font-semibold text-metis-text tracking-tight">
            New goal
          </h1>
          <p className="text-[15px] leading-[24px] text-metis-text-secondary">
            Evaluate schedule fit and define key milestones.
          </p>
        </header>

        {/* Polite Notification Feedback Banner */}
        {submissionFeedback && (
          <div
            role="status"
            aria-live="polite"
            className="p-4 rounded-xl border border-metis-border bg-metis-white flex items-center justify-between"
          >
            <div className="flex items-center gap-3 text-sm font-medium text-metis-text">
              <Check className="w-4 h-4 text-metis-black flex-shrink-0 stroke-[2.5]" />
              <span>{submissionFeedback}</span>
            </div>
            <button
              type="button"
              onClick={handleCancel}
              className="text-xs text-metis-text-secondary hover:text-metis-text underline metis-focus-ring rounded"
            >
              Back to goals
            </button>
          </div>
        )}

        {/* 2-Column Form & Verification Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* ========================================================
              LEFT COLUMN: Goal Input Form (lg:col-span-7)
              ======================================================== */}
          <div className="lg:col-span-7 space-y-6">
            <Card>
              <CardContent className="p-6 space-y-6">
                {/* 1. Goal Title (Required, inline FormError) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="new-goal-title"
                      className="block text-xs font-semibold uppercase tracking-wider text-metis-text select-none"
                    >
                      Goal
                    </label>
                    <span className="text-xs text-metis-text-secondary">Required</span>
                  </div>
                  <Input
                    id="new-goal-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Prepare conference talk"
                    error={titleError ?? undefined}
                    aria-required="true"
                  />
                </div>

                {/* 2. Target Date (Date input) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="new-goal-target-date"
                      className="block text-xs font-semibold uppercase tracking-wider text-metis-text select-none"
                    >
                      Target date
                    </label>
                    <span className="text-xs text-metis-text-secondary font-metis-mono">
                      {evaluation.daysUntilTarget > 0 ? `${evaluation.daysUntilTarget} days left` : ''}
                    </span>
                  </div>
                  <Input
                    id="new-goal-target-date"
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    isMono
                    error={dateError ?? undefined}
                    helperText="Capacity is evaluated up to this target cutoff"
                  />
                </div>

                {/* 3. Estimated Effort in Hours (Numeric input, positive <= 500) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="new-goal-effort-hours"
                      className="block text-xs font-semibold uppercase tracking-wider text-metis-text select-none"
                    >
                      Estimated effort in hours
                    </label>
                    <span className="text-xs text-metis-text-secondary">
                      Max 500h
                    </span>
                  </div>
                  <Input
                    id="new-goal-effort-hours"
                    type="number"
                    min="1"
                    max="500"
                    step="1"
                    isMono
                    value={effortHours}
                    onChange={(e) => setEffortHours(e.target.value)}
                    placeholder="e.g. 20"
                    error={effortError ?? undefined}
                    helperText="Historical calibration factor 1.08 applied automatically (~8% overrun)"
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ========================================================
              RIGHT COLUMN: Verification & Scenarios (lg:col-span-5)
              ======================================================== */}
          <div className="lg:col-span-5 space-y-6" aria-live="polite">
            {/* 1. Verdict Banner */}
            {evaluation.fits ? (
              <div className="p-4 rounded-xl border border-metis-border bg-metis-white flex items-center justify-between">
                <div className="flex items-center gap-2.5 text-base font-semibold text-metis-text">
                  <span
                    className="w-2.5 h-2.5 rounded-full bg-metis-black flex-shrink-0"
                    aria-hidden="true"
                  />
                  <span>Fits your plan</span>
                </div>
                <span className="text-xs font-semibold uppercase tracking-wider text-metis-text-secondary">
                  Live verification
                </span>
              </div>
            ) : (
              <div className="p-4 rounded-xl border border-metis-border bg-metis-white space-y-1">
                <div className="flex items-center gap-2.5 text-base font-semibold text-metis-text">
                  <TriangleAlert
                    className="w-4 h-4 text-metis-text flex-shrink-0 stroke-[2]"
                    aria-hidden="true"
                  />
                  <span>Not realistic as set</span>
                </div>
                <p className="text-xs text-metis-text-secondary">
                  Requested effort exceeds projected focus time before {evaluation.cutoffDisplay}.
                </p>
              </div>
            )}

            {/* 2. Calculated Metrics Box */}
            <Card>
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-metis-border pb-3">
                  <span className="text-xs font-semibold uppercase tracking-wider text-metis-text">
                    Calculated
                  </span>
                  <span className="text-xs text-metis-text-secondary font-metis-sans">
                    Deterministic capacity
                  </span>
                </div>

                <div className="space-y-3.5 text-sm divide-y divide-metis-border">
                  {/* Row 1: Estimate -> Adjusted */}
                  <div className="pt-2 first:pt-0 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-metis-text">
                        Your estimate{' '}
                        <span className="font-metis-mono tabular-nums">
                          {evaluation.effortFormatted}
                        </span>{' '}
                        → adjusted{' '}
                        <span className="font-metis-mono tabular-nums">
                          {evaluation.adjustedFormatted}
                        </span>
                      </span>
                      <Tooltip content="Calibration factor 1.08 applied based on historical completion velocity (~8% overrun)">
                        <button
                          type="button"
                          aria-label="Calibration details"
                          className="text-metis-text-secondary hover:text-metis-text metis-focus-ring rounded p-0.5"
                        >
                          <Info className="w-3.5 h-3.5" />
                        </button>
                      </Tooltip>
                    </div>
                    {evaluation.calibrationFactor > 1.0 && (
                      <p className="text-xs text-metis-text-secondary font-metis-sans">
                        (your tasks run ~8% over)
                      </p>
                    )}
                  </div>

                  {/* Row 2: Free Focus Time before Cutoff */}
                  <div className="pt-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-metis-text-secondary">
                        Free focus time before {evaluation.cutoffDisplay}
                      </span>
                      <Tooltip content="Total focus blocks projected before target date">
                        <button
                          type="button"
                          aria-label="Free focus time details"
                          className="text-metis-text-secondary hover:text-metis-text metis-focus-ring rounded p-0.5"
                        >
                          <Info className="w-3.5 h-3.5" />
                        </button>
                      </Tooltip>
                    </div>
                    <p className="text-sm font-semibold font-metis-mono tabular-nums text-metis-text">
                      {evaluation.availableFormatted}
                    </p>
                  </div>

                  {/* Row 3: Spare or Short by */}
                  <div className="pt-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-metis-text-secondary">
                        {evaluation.fits ? 'Spare focus time' : 'Short by'}
                      </span>
                      <Tooltip content={evaluation.fits ? 'Unallocated capacity cushion' : 'Capacity deficit requiring date or scope adjustment'}>
                        <button
                          type="button"
                          aria-label={evaluation.fits ? 'Spare focus time details' : 'Deficit details'}
                          className="text-metis-text-secondary hover:text-metis-text metis-focus-ring rounded p-0.5"
                        >
                          <Info className="w-3.5 h-3.5" />
                        </button>
                      </Tooltip>
                    </div>
                    <p className="text-sm font-semibold font-metis-mono tabular-nums text-metis-text">
                      {evaluation.fits ? evaluation.spareFormatted : evaluation.shortFormatted}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 3. Shortfall Section: Capacity Bar & Resolution Options */}
            {!evaluation.fits && (
              <div className="space-y-4">
                {/* Capacity Bar with Hatch Segment */}
                <div className="space-y-2 p-4 rounded-xl border border-metis-border bg-metis-white">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-metis-text-secondary font-medium">Capacity Runway</span>
                    <span className="font-metis-mono tabular-nums text-metis-text">
                      {evaluation.availableFormatted} of {evaluation.adjustedFormatted}
                    </span>
                  </div>
                  <ProgressBar
                    value={evaluation.availableMinutes}
                    max={evaluation.adjustedMinutes}
                    overageValue={evaluation.shortMinutes}
                    ariaLabel={`Capacity runway: ${evaluation.availableFormatted} available, ${evaluation.shortFormatted} short`}
                  />
                  <div className="flex items-center justify-between text-xs text-metis-text-secondary pt-0.5">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-metis-black" />
                      <span>Available ({evaluation.availableFormatted})</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm border border-metis-border bg-transparent" />
                      <span>Short ({evaluation.shortFormatted})</span>
                    </span>
                  </div>
                </div>

                {/* Resolution Options: 3 Selectable Cards (hidden in manual mode) */}
                {!isManualMode && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-metis-text">
                      <span>Choose how to resolve it</span>
                      <span className="text-metis-text-secondary font-normal font-metis-sans">
                        3 options
                      </span>
                    </div>

                    <div className="space-y-2.5" role="radiogroup" aria-label="Resolution options">
                      {resolutionOptions.map((res) => {
                        const isSelected = selectedOptionId === res.id;
                        return (
                          <div
                            key={res.id}
                            role="radio"
                            aria-checked={isSelected}
                            tabIndex={0}
                            onClick={() => setSelectedOptionId(res.id)}
                            onKeyDown={(e) => {
                              if (e.key === ' ' || e.key === 'Enter') {
                                e.preventDefault();
                                setSelectedOptionId(res.id);
                              }
                            }}
                            className={`p-4 rounded-xl border transition-colors cursor-pointer metis-focus-ring space-y-2 ${
                              isSelected
                                ? 'border-metis-black bg-metis-white'
                                : 'border-metis-border bg-metis-white hover:bg-metis-surface-subtle'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-start gap-3">
                                <span
                                  className={`w-4 h-4 mt-0.5 rounded-full border flex items-center justify-center flex-shrink-0 ${
                                    isSelected
                                      ? 'border-metis-black bg-metis-black'
                                      : 'border-metis-control-border bg-metis-white'
                                  }`}
                                >
                                  {isSelected && (
                                    <span className="w-1.5 h-1.5 rounded-full bg-metis-white" />
                                  )}
                                </span>
                                <div className="space-y-1">
                                  <p className="text-sm font-semibold text-metis-text">{res.title}</p>
                                  <p className="text-xs text-metis-text-secondary leading-relaxed">
                                    {res.description}
                                  </p>
                                </div>
                              </div>
                              {res.badge && (
                                <Chip variant="subtle" className="flex-shrink-0">
                                  {res.badge}
                                </Chip>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 4. Collapsible Tasks Preview (Both Fits & Shortfall) */}
            <div className="p-4 rounded-xl border border-metis-border bg-metis-white space-y-3">
              <button
                type="button"
                aria-expanded={isTasksExpanded}
                onClick={() => setIsTasksExpanded((prev) => !prev)}
                className="w-full flex items-center justify-between text-left text-xs font-semibold text-metis-text hover:text-metis-black metis-focus-ring rounded-lg p-0.5"
              >
                <span>Preview the 4 tasks Metis will create</span>
                <ChevronDown
                  className={`w-4 h-4 text-metis-text-secondary transition-transform duration-200 ${
                    isTasksExpanded ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {isTasksExpanded && (
                <div className="pt-2 space-y-2.5 border-t border-metis-border text-xs">
                  {tasks.map((task, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between py-1 border-b border-metis-border last:border-b-0"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-metis-black" aria-hidden="true" />
                        <span className="text-metis-text font-medium">{task.title}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-metis-text-secondary font-metis-mono tabular-nums">
                          {task.percent}%
                        </span>
                        <span className="font-metis-mono tabular-nums font-semibold text-metis-text">
                          {task.durationFormatted}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Quiet guarantee line */}
            <p className="text-xs text-metis-text-secondary select-none text-center">
              Nothing is added to your plan until you confirm.
            </p>
          </div>
        </div>

        {/* ========================================================
            STICKY ACTION BAR: Spanning full content width
            ======================================================== */}
        <footer className="sticky bottom-0 z-30 bg-metis-page border-t border-metis-border py-4 px-8 -mx-8 -mb-20 mt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-metis-text-secondary select-none">
            Nothing is added to your plan until you confirm.
          </p>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            {evaluation.fits ? (
              <>
                <Button variant="secondary" onClick={handleCancel}>
                  Cancel
                </Button>
                <Button variant="primary" onClick={handleCreatePlan}>
                  Create plan
                </Button>
              </>
            ) : (
              <>
                <Button variant="secondary" onClick={handleCancel}>
                  Cancel
                </Button>
                <Button variant="secondary" onClick={handleKeepAnyway}>
                  Keep anyway (marked at risk)
                </Button>
                {!isManualMode && (
                  <Button
                    variant="primary"
                    onClick={handleApplySelectedOption}
                    disabled={!selectedOptionId}
                  >
                    Apply selected option
                  </Button>
                )}
              </>
            )}
          </div>
        </footer>
      </div>
    </MetisShell>
  );
};

