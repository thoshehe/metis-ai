import { useState, useMemo, useEffect } from 'react';
import {
  newTaskFixture,
  NewTaskScenarioFixture,
  ProjectPrimitive,
  DependencyPrimitive,
  OtherOptionPrimitive,
  ResolutionOptionPrimitive,
} from '../mocks/newTask';
import {
  formatMinutesToHoursMinutes,
  formatIsoTime,
  formatIsoDate,
} from '../lib/metis/formatters';
import { usePlanStore } from './store';

export interface FitEvaluationInput {
  estimateMinutes: number;
  calibrationFactor: number;
  freeFocusMinutes: number;
}

export interface FitEvaluationResult {
  estimateMinutes: number;
  adjustedMinutes: number;
  freeFocusMinutes: number;
  shortfallMinutes: number;
  fits: boolean;
  estimateFormatted: string;
  adjustedFormatted: string;
  freeFocusFormatted: string;
  shortfallFormatted: string;
  allocationPercent: number; // e.g. 15.6
  availablePercent: number; // e.g. 58
  deficitPercent: number; // e.g. 42
  calibrationFactor: number;
}

/**
 * Pure fit evaluation calculation.
 * PLACEHOLDER: replaced by the workload engine
 */
export function evaluateFit(input: FitEvaluationInput): FitEvaluationResult {
  const adjustedMinutes = Math.round(input.estimateMinutes * input.calibrationFactor);
  const shortfallMinutes = Math.max(0, adjustedMinutes - input.freeFocusMinutes);
  const fits = shortfallMinutes === 0;

  // Capacity bar percentages
  const totalScale = Math.max(adjustedMinutes, input.freeFocusMinutes);
  const availablePercent =
    totalScale > 0 ? Math.round((input.freeFocusMinutes / totalScale) * 100) : 100;
  const deficitPercent = Math.max(0, 100 - availablePercent);

  // Focus budget runway allocation percentage
  const rawAllocation =
    input.freeFocusMinutes > 0 ? (adjustedMinutes / input.freeFocusMinutes) * 100 : 100;
  const allocationPercent = Number(rawAllocation.toFixed(1));

  return {
    estimateMinutes: input.estimateMinutes,
    adjustedMinutes,
    freeFocusMinutes: input.freeFocusMinutes,
    shortfallMinutes,
    fits,
    estimateFormatted: formatMinutesToHoursMinutes(input.estimateMinutes),
    adjustedFormatted: formatMinutesToHoursMinutes(adjustedMinutes),
    freeFocusFormatted: formatMinutesToHoursMinutes(input.freeFocusMinutes),
    shortfallFormatted: formatMinutesToHoursMinutes(shortfallMinutes),
    allocationPercent,
    availablePercent,
    deficitPercent,
    calibrationFactor: input.calibrationFactor,
  };
}

export interface UseNewTaskDataReturn {
  // Scenario & Projects
  scenario: 'fits' | 'shortfall';
  projects: ProjectPrimitive[];
  // Form State
  title: string;
  setTitle: (val: string) => void;
  titleError: string | null;
  projectId: string;
  setProjectId: (val: string) => void;
  priority: 'low' | 'medium' | 'high';
  setPriority: (val: 'low' | 'medium' | 'high') => void;
  estimateMinutes: number;
  setEstimateMinutes: (mins: number) => void;
  isCustomDuration: boolean;
  setIsCustomDuration: (val: boolean) => void;
  customMinutesInput: string;
  setCustomMinutesInput: (val: string) => void;
  customDurationError: string | null;
  deadlineIso: string;
  setDeadlineIso: (val: string) => void;
  deadlineFormatted: string;
  deadlinePolicy: 'hard' | 'flexible';
  setDeadlinePolicy: (val: 'hard' | 'flexible') => void;
  dependencies: DependencyPrimitive[];
  removeDependency: (id: string) => void;
  notes: string;
  setNotes: (val: string) => void;
  // Fit calculation (live reactive)
  evaluation: FitEvaluationResult;
  proposedSlotFormatted: string;
  calendarConflicts: number;
  metisSays: [string, string];
  otherOptions: OtherOptionPrimitive[];
  resolutionOptions: ResolutionOptionPrimitive[];
  selectedOptionId: string | null;
  setSelectedOptionId: (id: string | null) => void;
  isGoogleConnected: boolean;
  isManualMode: boolean;
  // Submission & Actions
  submissionFeedback: string | null;
  handleConfirmSlot: () => boolean;
  handleApplyResolution: () => boolean;
  handleKeepAnyway: () => boolean;
  handleCancel: () => void;
}

export function useNewTaskData(): UseNewTaskDataReturn {
  // Scenario determination from dev-only query param ?state=fits|shortfall (default 'fits')
  const searchParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const stateQuery = import.meta.env.DEV ? searchParams?.get('state') : null;
  const scenario: 'fits' | 'shortfall' = stateQuery === 'shortfall' ? 'shortfall' : 'fits';
  const isValidationState = stateQuery === 'validation' || stateQuery === 'error';

  const fixture: NewTaskScenarioFixture = newTaskFixture[scenario];

  // NOTE: capacity is fixed per scenario until the engine exists.
  const [planStore] = usePlanStore();
  const freeFocusMinutes = fixture.freeFocusMinutes;
  const calibrationFactor = planStore.learnedSignals.calibration
    ? fixture.calibrationFactor
    : 1.0;

  // Form states
  const [title, setTitle] = useState(isValidationState ? '' : fixture.initialTitle);
  const [titleError, setTitleError] = useState<string | null>(
    isValidationState ? 'Task title is required' : null
  );

  const [projectId, setProjectId] = useState(fixture.projectId);
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>(fixture.priority);

  const [estimateMinutes, setEstimateMinutes] = useState(fixture.estimateMinutes);
  const [isCustomDuration, setIsCustomDuration] = useState(
    ![30, 60, 90, 120].includes(fixture.estimateMinutes)
  );
  const [customMinutesInput, setCustomMinutesInput] = useState(
    ![30, 60, 90, 120].includes(fixture.estimateMinutes)
      ? String(fixture.estimateMinutes)
      : ''
  );
  const [customDurationError, setCustomDurationError] = useState<string | null>(null);

  const [deadlineIso, setDeadlineIso] = useState(fixture.deadlineIso);
  const [deadlinePolicy, setDeadlinePolicy] = useState<'hard' | 'flexible'>(
    fixture.deadlinePolicy
  );

  const [dependencies, setDependencies] = useState<DependencyPrimitive[]>(fixture.dependencies);
  const [notes, setNotes] = useState(fixture.initialNotes);

  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(
    scenario === 'shortfall' ? 'res-move-deadline' : null
  );

  const [submissionFeedback, setSubmissionFeedback] = useState<string | null>(null);

  // Sync state if scenario changes (e.g. dev navigation between ?state=fits and ?state=shortfall)
  useEffect(() => {
    setTitle(isValidationState ? '' : fixture.initialTitle);
    setTitleError(isValidationState ? 'Task title is required' : null);
    setProjectId(fixture.projectId);
    setPriority(fixture.priority);
    setEstimateMinutes(fixture.estimateMinutes);
    const isCustom = ![30, 60, 90, 120].includes(fixture.estimateMinutes);
    setIsCustomDuration(isCustom);
    setCustomMinutesInput(isCustom ? String(fixture.estimateMinutes) : '');
    setCustomDurationError(null);
    setDeadlineIso(fixture.deadlineIso);
    setDeadlinePolicy(fixture.deadlinePolicy);
    setDependencies(fixture.dependencies);
    setNotes(fixture.initialNotes);
    setSelectedOptionId(scenario === 'shortfall' ? 'res-move-deadline' : null);
    setSubmissionFeedback(null);
  }, [scenario, isValidationState]);

  // Live evaluation
  const evaluation = useMemo(() => {
    return evaluateFit({
      estimateMinutes,
      calibrationFactor,
      freeFocusMinutes,
    });
  }, [estimateMinutes, calibrationFactor, freeFocusMinutes]);

  const removeDependency = (id: string) => {
    setDependencies((prev) => prev.filter((d) => d.id !== id));
  };

  // Form validation
  const validateForm = (): boolean => {
    let isValid = true;
    if (!title.trim()) {
      setTitleError('Task title is required');
      isValid = false;
    } else {
      setTitleError(null);
    }

    if (isCustomDuration) {
      const num = parseInt(customMinutesInput, 10);
      if (isNaN(num) || num <= 0) {
        setCustomDurationError('Please enter a valid duration in minutes');
        isValid = false;
      } else {
        setCustomDurationError(null);
      }
    } else {
      setCustomDurationError(null);
    }

    return isValid;
  };

  // Submission actions
  const handleConfirmSlot = (): boolean => {
    if (!validateForm()) return false;
    setSubmissionFeedback(
      `Slot reserved for "${title}": ${evaluation.adjustedFormatted} on calendar.`
    );
    return true;
  };

  const handleApplyResolution = (): boolean => {
    if (!validateForm()) return false;
    if (!selectedOptionId) return false;
    const selectedOpt = fixture.resolutionOptions?.find((o) => o.id === selectedOptionId);
    setSubmissionFeedback(
      `Resolution applied: "${selectedOpt?.title ?? 'Updated plan'}" confirmed.`
    );
    return true;
  };

  const handleKeepAnyway = (): boolean => {
    if (!validateForm()) return false;
    setSubmissionFeedback(
      `Task "${title}" saved as at-risk (overage ${evaluation.shortfallFormatted}).`
    );
    return true;
  };

  const handleCancel = () => {
    // Reset form to fixture defaults
    setTitle(fixture.initialTitle);
    setTitleError(null);
    setEstimateMinutes(fixture.estimateMinutes);
    setSubmissionFeedback(null);
  };

  // Derived formatted strings
  const deadlineFormatted = `${formatIsoDate(deadlineIso)}, ${formatIsoTime(deadlineIso)}`;
  const proposedSlotFormatted = fixture.proposedSlot
    ? `${formatIsoDate(fixture.proposedSlot.startIso)}, ${formatIsoTime(fixture.proposedSlot.startIso)}–${formatIsoTime(fixture.proposedSlot.endIso)}`
    : 'None available before deadline';

  return {
    scenario,
    projects: newTaskFixture.projects,
    title,
    setTitle: (val: string) => {
      setTitle(val);
      if (val.trim()) setTitleError(null);
    },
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
    setCustomMinutesInput: (val: string) => {
      setCustomMinutesInput(val);
      const parsed = parseInt(val, 10);
      if (!isNaN(parsed) && parsed > 0) {
        setEstimateMinutes(parsed);
        setCustomDurationError(null);
      }
    },
    customDurationError,
    deadlineIso,
    setDeadlineIso,
    deadlineFormatted,
    deadlinePolicy,
    setDeadlinePolicy,
    dependencies,
    removeDependency,
    notes,
    setNotes,
    evaluation,
    proposedSlotFormatted,
    calendarConflicts: fixture.calendarConflicts,
    metisSays: fixture.metisSays,
    otherOptions: fixture.otherOptions || [],
    resolutionOptions: fixture.resolutionOptions || [],
    selectedOptionId,
    setSelectedOptionId,
    isGoogleConnected: planStore.settings?.googleCalendarConnected ?? true,
    isManualMode: planStore.settings?.autonomyMode === 'manual',
    submissionFeedback,
    handleConfirmSlot,
    handleApplyResolution,
    handleKeepAnyway,
    handleCancel,
  };
}
