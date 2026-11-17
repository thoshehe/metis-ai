import React from 'react';
import {
  MetisShell,
  Card,
  CardContent,
  Button,
  Input,
  Select,
  Textarea,
  SegmentedControl,
  DurationChipGroup,
  Chip,
  Tooltip,
  Hatch,
} from '../../components/metis';
import { useNewTaskData } from '../../data/newTask';
import { usePageTitle } from '../../hooks/metis';
import { formatIsoDate, formatIsoTime } from '../../lib/metis/formatters';
import {
  TriangleAlert,
  Info,
  Calendar,
  X,
  Sparkles,
  ArrowRight,
  Check,
} from 'lucide-react';

export const NewTaskPage: React.FC = () => {
  usePageTitle('New task');

  const {
    projects,
    title,
    setTitle,
    titleError,
    projectId,
    setProjectId,
    priority,
    setPriority,
    estimateMinutes,
    setEstimateMinutes,
    isCustomDuration,
    setIsCustomDuration,
    customMinutesInput,
    setCustomMinutesInput,
    customDurationError,
    deadlineFormatted,
    deadlinePolicy,
    setDeadlinePolicy,
    dependencies,
    removeDependency,
    notes,
    setNotes,
    evaluation,
    proposedSlotFormatted,
    calendarConflicts,
    isGoogleConnected,
    isManualMode,
    metisSays,
    otherOptions,
    resolutionOptions,
    selectedOptionId,
    setSelectedOptionId,
    submissionFeedback,
    handleConfirmSlot,
    handleApplyResolution,
    handleKeepAnyway,
    handleCancel,
  } = useNewTaskData();

  // Mapping duration in minutes to preset string
  const durationPresetValue = useMemoPreset(estimateMinutes, isCustomDuration);

  const handleDurationPresetChange = (preset: string) => {
    if (preset === 'Custom') {
      setIsCustomDuration(true);
      if (!customMinutesInput) {
        setCustomMinutesInput(String(estimateMinutes));
      }
    } else {
      setIsCustomDuration(false);
      const mins = presetToMinutes(preset);
      setEstimateMinutes(mins);
      setCustomMinutesInput(String(mins));
    }
  };

  return (
    <MetisShell>
      <div className="space-y-6 max-w-[1200px] mx-auto pb-20">
        {/* Single Page Title (H1) and Subtitle */}
        <header className="space-y-1">
          <h1 className="text-[28px] leading-[36px] font-semibold text-metis-text tracking-tight">
            New task
          </h1>
          <p className="text-[15px] leading-[24px] text-metis-text-secondary">
            Evaluate schedule fit and reserve a focus slot.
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
              Dismiss
            </button>
          </div>
        )}

        {/* 2-Column Form & Verification Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* ========================================================
              LEFT COLUMN: Task Input Form (lg:col-span-7)
              ======================================================== */}
          <div className="lg:col-span-7 space-y-6">
            <Card>
              <CardContent className="p-6 space-y-6">
                {/* 1. Task Title (Required, inline FormError) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="new-task-title"
                      className="block text-xs font-semibold uppercase tracking-wider text-metis-text select-none"
                    >
                      Task title
                    </label>
                    <span className="text-xs text-metis-text-secondary">Required</span>
                  </div>
                  <Input
                    id="new-task-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Draft architecture RFC for distributed indexer"
                    error={titleError ?? undefined}
                    aria-required="true"
                  />
                </div>

                {/* 2. Project Select */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="new-task-project"
                    className="block text-xs font-semibold uppercase tracking-wider text-metis-text select-none"
                  >
                    Project
                  </label>
                  <Select
                    id="new-task-project"
                    value={projectId}
                    onChange={(e) => setProjectId(e.target.value)}
                    options={projects.map((p) => ({ value: p.id, label: p.name }))}
                  />
                </div>

                {/* 3. Priority (low | medium | high) */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-metis-text select-none">
                    Priority
                  </label>
                  <SegmentedControl<'low' | 'medium' | 'high'>
                    value={priority}
                    onChange={setPriority}
                    options={[
                      { value: 'low', label: 'Low' },
                      { value: 'medium', label: 'Medium' },
                      { value: 'high', label: 'High' },
                    ]}
                  />
                </div>

                {/* 4. Estimated Time */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-metis-text select-none">
                      Estimated time
                    </label>
                    <span className="text-xs text-metis-text-secondary">
                      Historical heuristic: Active
                    </span>
                  </div>
                  <DurationChipGroup
                    value={durationPresetValue}
                    onChange={handleDurationPresetChange}
                  />

                  {/* Custom minutes numeric input (revealed when Custom chip is active) */}
                  {isCustomDuration && (
                    <div className="pt-2 space-y-1.5">
                      <label
                        htmlFor="new-task-custom-minutes"
                        className="block text-xs font-medium text-metis-text-secondary"
                      >
                        Duration in minutes
                      </label>
                      <Input
                        id="new-task-custom-minutes"
                        type="number"
                        min="1"
                        step="1"
                        isMono
                        value={customMinutesInput}
                        onChange={(e) => setCustomMinutesInput(e.target.value)}
                        placeholder="e.g. 180"
                        error={customDurationError ?? undefined}
                      />
                    </div>
                  )}

                  <p className="text-xs text-metis-text-secondary pt-0.5">
                    Suggested 90m. Your last 4 similar tasks averaged 1h 41m.
                  </p>
                </div>

                {/* 5. Deadline & Schedule Policy */}
                <div className="space-y-2">
                  <label
                    htmlFor="new-task-deadline"
                    className="block text-xs font-semibold uppercase tracking-wider text-metis-text select-none"
                  >
                    Deadline &amp; schedule policy
                  </label>
                  {/* NOTE: capacity is fixed per scenario until the engine exists. */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                    <div className="sm:col-span-7">
                      <Input
                        id="new-task-deadline"
                        value={deadlineFormatted}
                        readOnly
                        isMono
                        leftElement={<Calendar className="w-4 h-4 text-metis-text-secondary" />}
                        className="bg-metis-surface-subtle cursor-default"
                        helperText="Capacity is calculated up to this deadline cutoff"
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <SegmentedControl<'hard' | 'flexible'>
                        value={deadlinePolicy}
                        onChange={setDeadlinePolicy}
                        options={[
                          { value: 'hard', label: 'Hard' },
                          { value: 'flexible', label: 'Flexible' },
                        ]}
                      />
                    </div>
                  </div>
                </div>

                {/* 6. Depends on */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-metis-text select-none">
                    Depends on
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {dependencies.map((dep) => (
                      <span
                        key={dep.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs bg-metis-surface-subtle border border-metis-control-border text-metis-text font-medium"
                      >
                        <span className="font-metis-mono tabular-nums">#{dep.ticketId}</span>
                        <span>{dep.title}</span>
                        <button
                          type="button"
                          onClick={() => removeDependency(dep.id)}
                          aria-label={`Remove dependency ${dep.title}`}
                          className="p-0.5 hover:text-metis-black text-metis-text-secondary rounded metis-focus-ring"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                {/* 7. Notes & verification criteria */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="new-task-notes"
                      className="block text-xs font-semibold uppercase tracking-wider text-metis-text select-none"
                    >
                      Notes &amp; verification criteria
                    </label>
                    <span className="text-xs text-metis-text-secondary">Markdown accepted</span>
                  </div>
                  <Textarea
                    id="new-task-notes"
                    rows={4}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Enter context, goals, or verification criteria..."
                  />
                  <p className="text-xs text-metis-text-secondary">
                    3 contextual constraints detected by Metis analyzer
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ========================================================
              RIGHT COLUMN: Fit Verification & Scenarios (lg:col-span-5)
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
                  <span>Doesn't fit before your deadline</span>
                </div>
                <p className="text-xs text-metis-text-secondary">
                  Deterministic capacity check failed for requested cutoff.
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
                  <span className="text-xs text-metis-text-secondary">
                    Deterministic logic
                  </span>
                </div>

                <div className="space-y-3.5 text-sm divide-y divide-metis-border">
                  {/* Row 1: Estimate -> Adjusted */}
                  <div className="pt-2 first:pt-0 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-metis-text">
                        Your estimate{' '}
                        <span className="font-metis-mono tabular-nums">
                          {evaluation.estimateFormatted}
                        </span>{' '}
                        → Adjusted{' '}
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

                  {/* Row 2: Proposed Slot */}
                  <div className="pt-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-metis-text-secondary">Proposed slot</span>
                      <Tooltip content="Deep focus window scheduled with minimum 15m transition buffer">
                        <button
                          type="button"
                          aria-label="Proposed slot details"
                          className="text-metis-text-secondary hover:text-metis-text metis-focus-ring rounded p-0.5"
                        >
                          <Info className="w-3.5 h-3.5" />
                        </button>
                      </Tooltip>
                    </div>
                    <p className="text-sm font-semibold font-metis-mono tabular-nums text-metis-text">
                      {proposedSlotFormatted}
                    </p>
                  </div>

                  {/* Row 3: Calendar Conflicts */}
                  <div className="pt-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-metis-text-secondary">Calendar conflicts</span>
                      <Tooltip content={isGoogleConnected ? "Cross-referenced against Google Calendar primary calendar" : "Google Calendar is not connected"}>
                        <button
                          type="button"
                          aria-label="Calendar conflicts details"
                          className="text-metis-text-secondary hover:text-metis-text metis-focus-ring rounded p-0.5"
                        >
                          <Info className="w-3.5 h-3.5" />
                        </button>
                      </Tooltip>
                    </div>
                    {isGoogleConnected ? (
                      <>
                        <p className="text-sm font-semibold font-metis-mono tabular-nums text-metis-text">
                          {calendarConflicts}
                        </p>
                        <p className="text-xs text-metis-text-secondary font-metis-sans">
                          Verified with Google Calendar (synced 2m ago)
                        </p>
                      </>
                    ) : (
                      <p className="text-sm font-semibold text-metis-text">
                        Not checked · Google Calendar is not connected
                      </p>
                    )}
                  </div>

                  {/* Row 4: Focus Runway / Capacity */}
                  <div className="pt-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-metis-text-secondary">Focus budget runway</span>
                      <Tooltip content="Total uninterrupted blocks available before deadline cutoff">
                        <button
                          type="button"
                          aria-label="Focus budget details"
                          className="text-metis-text-secondary hover:text-metis-text metis-focus-ring rounded p-0.5"
                        >
                          <Info className="w-3.5 h-3.5" />
                        </button>
                      </Tooltip>
                    </div>
                    <p className="text-sm font-medium text-metis-text">
                      Free focus time before deadline:{' '}
                      <span className="font-semibold font-metis-mono tabular-nums">
                        {evaluation.freeFocusFormatted}
                      </span>
                    </p>
                    <p className="text-xs text-metis-text-secondary">
                      This task utilizes{' '}
                      <span className="font-metis-mono tabular-nums">
                        {evaluation.adjustedFormatted}
                      </span>{' '}
                      ({evaluation.allocationPercent}% allocation)
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 3. "Metis says" Recommendation Box */}
            <div className="p-4 rounded-xl bg-metis-surface-subtle border border-metis-border space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-metis-text">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Metis says</span>
              </div>
              <div className="space-y-1.5 text-xs leading-relaxed text-metis-text">
                <p>{metisSays[0]}</p>
                <p>{metisSays[1]}</p>
              </div>
            </div>

            {/* 4. Scenario-Specific Section: Fits vs Shortfall */}
            {evaluation.fits ? (
              /* FITS SCENARIO: Other Options & Timeline Preview */
              <div className="space-y-4">
                {!isManualMode && (
                  <div className="space-y-2">
                    <span className="block text-xs font-semibold uppercase tracking-wider text-metis-text">
                      Other options
                    </span>
                    <div className="space-y-2" role="radiogroup" aria-label="Alternative slots">
                      {otherOptions.map((opt) => {
                        const isSelected = selectedOptionId === opt.id;
                        return (
                          <div
                            key={opt.id}
                            role="radio"
                            aria-checked={isSelected}
                            tabIndex={0}
                            onClick={() => setSelectedOptionId(opt.id)}
                            onKeyDown={(e) => {
                              if (e.key === ' ' || e.key === 'Enter') {
                                e.preventDefault();
                                setSelectedOptionId(opt.id);
                              }
                            }}
                            className={`p-3 rounded-lg border transition-colors cursor-pointer metis-focus-ring flex items-center justify-between gap-3 ${
                              isSelected
                                ? 'border-metis-black bg-metis-white'
                                : 'border-metis-border bg-metis-white hover:bg-metis-surface-subtle'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                                  isSelected
                                    ? 'border-metis-black bg-metis-black'
                                    : 'border-metis-control-border bg-metis-white'
                                }`}
                              >
                                {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-metis-white" />}
                              </span>
                              <div className="space-y-0.5">
                                <p className="text-xs font-semibold font-metis-mono tabular-nums text-metis-text">
                                  {formatIsoDate(opt.startIso)} · {formatIsoTime(opt.startIso)}–
                                  {formatIsoTime(opt.endIso)}
                                </p>
                                <p className="text-xs text-metis-text-secondary">{opt.alignmentNote}</p>
                              </div>
                            </div>
                            <span
                              className={`text-xs px-2 py-0.5 rounded border inline-flex items-center gap-1 ${
                                opt.isAfterDeadline
                                  ? 'border-metis-control-border text-metis-text font-medium'
                                  : 'border-metis-border text-metis-text-secondary font-normal'
                              }`}
                            >
                              {opt.isAfterDeadline && (
                                <TriangleAlert className="w-3 h-3 stroke-[2] text-metis-text" />
                              )}
                              <span>{opt.tag}</span>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Day-Preview Timeline Strip with Hatch buffer */}
                <div className="p-4 rounded-xl border border-metis-border bg-metis-white space-y-3">
                  <div className="flex items-center justify-between text-xs text-metis-text-secondary font-medium">
                    <span className="uppercase tracking-wider">Friday Timeline Preview</span>
                    <span className="font-metis-mono">Oct 25</span>
                  </div>

                  {/* Hour markers */}
                  <div className="grid grid-cols-6 text-xs text-metis-text-secondary font-metis-mono text-center">
                    <span>9 AM</span>
                    <span>10 AM</span>
                    <span>11 AM</span>
                    <span>12 PM</span>
                    <span>1 PM</span>
                    <span>2 PM</span>
                  </div>

                  {/* Strip visualization with Hatch buffer */}
                  <div className="h-8 w-full bg-metis-timeline rounded-lg flex items-center overflow-hidden border border-metis-border">
                    {/* Free spacer before 9:30 */}
                    <div className="w-[8%]" />
                    {/* Proposed slot block */}
                    <div className="w-[32%] h-full bg-metis-black text-metis-white text-xs font-medium flex items-center justify-center truncate px-1 select-none">
                      Draft RFC
                    </div>
                    {/* Hatch buffer segment (10m) */}
                    <Hatch
                      role="img"
                      aria-label="10m buffer"
                      className="w-[10%] h-full border-x border-metis-border"
                    />
                    {/* Open time */}
                    <div className="w-[20%]" />
                    {/* Calendar event */}
                    <div className="w-[25%] h-full bg-metis-border text-metis-text text-xs flex items-center justify-center font-medium select-none truncate px-1">
                      Sync
                    </div>
                    <div className="w-[5%]" />
                  </div>

                  {/* Legend */}
                  <div className="flex items-center justify-center gap-4 text-xs text-metis-text-secondary pt-1 flex-wrap">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-metis-black" />
                      <span>Proposed slot</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm metis-hatch border border-metis-border" />
                      <span>10m Buffer</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-metis-border" />
                      <span>Calendar events</span>
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              /* SHORTFALL SCENARIO: Capacity Bar & Exactly 3 Resolution Cards */
              <div className="space-y-4">
                {/* Deficit Capacity Bar with Hatch Deficit */}
                <div className="p-4 rounded-xl border border-metis-border bg-metis-white space-y-3">
                  <div className="flex items-center justify-between text-xs text-metis-text">
                    <span className="font-medium">
                      {evaluation.freeFocusFormatted} Available ({evaluation.availablePercent}%)
                    </span>
                    <span className="font-medium font-metis-mono tabular-nums">
                      {evaluation.shortfallFormatted} Shortfall ({evaluation.deficitPercent}%)
                    </span>
                  </div>

                  {/* Two-segment Capacity Bar: Solid Available + Hatched Shortfall */}
                  <div
                    role="progressbar"
                    aria-label={`Available capacity ${evaluation.availablePercent} percent, deficit ${evaluation.deficitPercent} percent`}
                    aria-valuenow={evaluation.availablePercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-3 w-full bg-metis-timeline rounded-full overflow-hidden flex border border-metis-border"
                  >
                    <div
                      style={{ width: `${evaluation.availablePercent}%` }}
                      className="h-full bg-metis-black transition-all duration-300"
                    />
                    <Hatch
                      style={{ width: `${evaluation.deficitPercent}%` }}
                      className="h-full border-l border-metis-border transition-all duration-300"
                    />
                  </div>

                  {/* Legend */}
                  <div className="flex items-center gap-4 text-xs text-metis-text-secondary pt-0.5">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-metis-black" />
                      <span>Available focus block</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm metis-hatch border border-metis-border" />
                      <span>Required capacity deficit</span>
                    </span>
                  </div>
                </div>

                {/* Exactly 3 Selectable Resolution Cards (hidden in manual mode) */}
                {!isManualMode && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-metis-text">
                      <span>Choose how to resolve it</span>
                      <span className="text-metis-text-secondary font-normal font-metis-sans">
                        3 deterministic scenarios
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

                            {/* Specific Shifts list if move_tasks */}
                            {res.shifts && res.shifts.length > 0 && (
                              <div className="pl-7 pt-1 space-y-1 border-t border-metis-border text-xs text-metis-text font-metis-mono">
                                {res.shifts.map((shift, idx) => (
                                  <p key={idx} className="tabular-nums">
                                    {shift}
                                  </p>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ========================================================
            STICKY ACTION BAR: full width at bottom of content
            ======================================================== */}
        <footer className="sticky bottom-0 z-30 bg-metis-page border-t border-metis-border py-4 px-8 -mx-8 -mb-20 mt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-metis-text-secondary select-none">
            Nothing is added to your calendar until you confirm.
          </p>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            {evaluation.fits ? (
              <>
                <Button variant="secondary" onClick={handleCancel}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  onClick={handleConfirmSlot}
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                >
                  Confirm slot
                </Button>
              </>
            ) : (
              <>
                <Button variant="secondary" onClick={handleCancel}>
                  Cancel
                </Button>
                <Button
                  variant="secondary"
                  onClick={handleKeepAnyway}
                  leftIcon={<TriangleAlert className="w-3.5 h-3.5 stroke-[2]" />}
                >
                  Keep anyway (marked at risk)
                </Button>
                {!isManualMode && (
                  <Button
                    variant="primary"
                    onClick={handleApplyResolution}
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

// Helper: map minutes to preset duration chip string
function useMemoPreset(minutes: number, isCustom: boolean): string {
  if (isCustom) return 'Custom';
  if (minutes === 30) return '30m';
  if (minutes === 60) return '1h';
  if (minutes === 90) return '90m';
  if (minutes === 120) return '2h';
  return 'Custom';
}

function presetToMinutes(preset: string): number {
  switch (preset) {
    case '30m':
      return 30;
    case '1h':
      return 60;
    case '90m':
      return 90;
    case '2h':
      return 120;
    default:
      return 90;
  }
}
