import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  newGoalFixture,
  TaskSplitTemplatePrimitive,
} from '../mocks/newGoal';
import { formatMinutesToHoursMinutes } from '../lib/metis/formatters';

// NOTE: capacity here is a fixture per scenario and is not connected to the Goals list until the engine exists.

export interface GoalFitEvaluation {
  effortMinutes: number;
  effortFormatted: string;
  adjustedMinutes: number;
  adjustedFormatted: string;
  calibrationFactor: number;
  calibrationPercentOver: number;
  daysUntilTarget: number;
  weeksLeft: number;
  availableMinutes: number;
  availableFormatted: string;
  fits: boolean;
  shortMinutes: number;
  shortFormatted: string;
  spareMinutes: number;
  spareFormatted: string;
  cutoffDisplay: string;
}

export interface SplitTaskItem {
  title: string;
  percent: number;
  durationMinutes: number;
  durationFormatted: string;
}

export interface GoalResolutionOption {
  id: string;
  title: string;
  description: string;
  badge?: string;
  targetDate?: string;
  effortMinutes?: number;
}

/**
 * Pure helper evaluating goal fit against free focus capacity before cutoff date.
 */
// PLACEHOLDER: replaced by the workload engine
export function evaluateGoalFit({
  effortMinutes,
  calibrationFactor,
  freeMinutesPerWeek,
  nowIso,
  targetIso,
}: {
  effortMinutes: number;
  calibrationFactor: number;
  freeMinutesPerWeek: number;
  nowIso: string;
  targetIso: string;
}): GoalFitEvaluation {
  const adjustedMinutes = Math.round(effortMinutes * calibrationFactor);
  const calibrationPercentOver = Math.round((calibrationFactor - 1) * 100);

  const nowDate = new Date(nowIso);
  const targetDate = targetIso
    ? new Date(targetIso.includes('T') ? targetIso : `${targetIso}T17:00:00-07:00`)
    : new Date(NaN);
  const isTargetValid = !isNaN(targetDate.getTime());

  const nowMidnight = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate()).getTime();
  const targetMidnight = isTargetValid
    ? new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate()).getTime()
    : nowMidnight;

  const daysUntilTarget = isTargetValid ? Math.round((targetMidnight - nowMidnight) / (1000 * 60 * 60 * 24)) : 0;
  const weeksLeft = daysUntilTarget > 0 ? daysUntilTarget / 7 : 0;

  const availableMinutes = Math.round(freeMinutesPerWeek * weeksLeft);
  const fits = isTargetValid && daysUntilTarget > 0 && adjustedMinutes <= availableMinutes;
  const shortMinutes = Math.max(0, adjustedMinutes - availableMinutes);
  const spareMinutes = Math.max(0, availableMinutes - adjustedMinutes);

  const cutoffDisplay = isTargetValid
    ? new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'America/Los_Angeles',
      }).format(targetDate)
    : '—';

  return {
    effortMinutes,
    effortFormatted: formatMinutesToHoursMinutes(effortMinutes),
    adjustedMinutes,
    adjustedFormatted: formatMinutesToHoursMinutes(adjustedMinutes),
    calibrationFactor,
    calibrationPercentOver,
    daysUntilTarget,
    weeksLeft,
    availableMinutes,
    availableFormatted: formatMinutesToHoursMinutes(availableMinutes),
    fits,
    shortMinutes,
    shortFormatted: formatMinutesToHoursMinutes(shortMinutes),
    spareMinutes,
    spareFormatted: formatMinutesToHoursMinutes(spareMinutes),
    cutoffDisplay,
  };
}

/**
 * Pure helper calculating the first weekday on or after now + ceil(adjusted / freeMinutesPerWeek x 7) days.
 */
// PLACEHOLDER: replaced by the workload engine
export function dateWhenItFits(
  nowIso: string,
  adjustedMinutes: number,
  freeMinutesPerWeek: number
): { isoDate: string; dateDisplay: string; daysAddedFromTarget: (targetIso: string) => number } {
  if (freeMinutesPerWeek <= 0) {
    return {
      isoDate: '',
      dateDisplay: '',
      daysAddedFromTarget: () => 0,
    };
  }

  const daysNeeded = Math.ceil((adjustedMinutes / freeMinutesPerWeek) * 7);
  const dateMatch = nowIso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const nowYear = dateMatch ? parseInt(dateMatch[1], 10) : 2024;
  const nowMonth = dateMatch ? parseInt(dateMatch[2], 10) - 1 : 9;
  const nowDay = dateMatch ? parseInt(dateMatch[3], 10) : 24;

  const targetDate = new Date(Date.UTC(nowYear, nowMonth, nowDay, 12, 0, 0));
  targetDate.setUTCDate(targetDate.getUTCDate() + daysNeeded);

  // If Saturday (6), advance 2 days to Monday. If Sunday (0), advance 1 day to Monday.
  const dayOfWeek = targetDate.getUTCDay();
  if (dayOfWeek === 6) {
    targetDate.setUTCDate(targetDate.getUTCDate() + 2);
  } else if (dayOfWeek === 0) {
    targetDate.setUTCDate(targetDate.getUTCDate() + 1);
  }

  const year = targetDate.getUTCFullYear();
  const month = String(targetDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(targetDate.getUTCDate()).padStart(2, '0');
  const isoDate = `${year}-${month}-${day}`;

  const dateDisplay = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'America/Los_Angeles',
  }).format(targetDate);

  const daysAddedFromTarget = (targetIso: string) => {
    const origMatch = targetIso.match(/^(\d{4})-(\d{2})-(\d{2})/);
    const origYear = origMatch ? parseInt(origMatch[1], 10) : 2024;
    const origMonth = origMatch ? parseInt(origMatch[2], 10) - 1 : 10;
    const origDay = origMatch ? parseInt(origMatch[3], 10) : 15;
    const origUtc = Date.UTC(origYear, origMonth, origDay, 12, 0, 0);
    return Math.max(0, Math.round((targetDate.getTime() - origUtc) / (1000 * 60 * 60 * 24)));
  };

  return {
    isoDate,
    dateDisplay,
    daysAddedFromTarget,
  };
}

/**
 * Pure helper calculating the maximum raw effort that fits available capacity.
 * maxEffortThatFits = floor(available / factor)
 */
// PLACEHOLDER: replaced by the workload engine
export function maxEffortThatFits(
  availableMinutes: number,
  calibrationFactor: number
): number {
  if (calibrationFactor <= 0) return 0;
  return Math.floor(availableMinutes / calibrationFactor);
}

/**
 * Pure helper distributing adjusted minutes across task templates using largest-remainder rounding.
 * Sum of returned durations matches adjustedMinutes exactly.
 */
// PLACEHOLDER: replaced by the workload engine
export function splitTasks(
  adjustedMinutes: number,
  templates: TaskSplitTemplatePrimitive[]
): SplitTaskItem[] {
  if (adjustedMinutes <= 0) {
    return templates.map((t) => ({
      title: t.title,
      percent: t.percent,
      durationMinutes: 0,
      durationFormatted: '0m',
    }));
  }

  const items = templates.map((t, idx) => {
    const raw = (adjustedMinutes * t.percent) / 100;
    const floor = Math.floor(raw);
    const remainder = raw - floor;
    return {
      idx,
      title: t.title,
      percent: t.percent,
      floor,
      remainder,
    };
  });

  const totalFloor = items.reduce((sum, item) => sum + item.floor, 0);
  const diff = adjustedMinutes - totalFloor;

  // Distribute remaining minutes to largest remainders
  const sorted = [...items].sort((a, b) => b.remainder - a.remainder);
  for (let i = 0; i < diff; i++) {
    const target = sorted[i % sorted.length];
    items[target.idx].floor += 1;
  }

  return items.map((item) => ({
    title: item.title,
    percent: item.percent,
    durationMinutes: item.floor,
    durationFormatted: formatMinutesToHoursMinutes(item.floor),
  }));
}

export interface UseNewGoalDataReturn {
  title: string;
  setTitle: (value: string) => void;
  titleError: string | null;
  targetDate: string;
  setTargetDate: (value: string) => void;
  dateError: string | null;
  effortHours: string;
  setEffortHours: (value: string) => void;
  effortError: string | null;
  evaluation: GoalFitEvaluation;
  resolutionOptions: GoalResolutionOption[];
  selectedOptionId: string | null;
  setSelectedOptionId: (id: string | null) => void;
  tasks: SplitTaskItem[];
  isTasksExpanded: boolean;
  setIsTasksExpanded: (value: boolean | ((prev: boolean) => boolean)) => void;
  submissionFeedback: string | null;
  handleCreatePlan: () => void;
  handleKeepAnyway: () => void;
  handleApplySelectedOption: () => void;
  handleCancel: () => void;
}

/**
 * Data hook for NewGoalPage with live derivation and scenario simulations.
 */
export function useNewGoalData(): UseNewGoalDataReturn {
  const navigate = useNavigate();

  // Dev simulation query param: ?state=fits|shortfall|validation
  const searchParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const stateOverride = import.meta.env.DEV ? searchParams?.get('state') : null;

  // Initialize initial form state based on scenario
  const isValidationState = stateOverride === 'validation';
  const isShortfallState = stateOverride === 'shortfall';

  const [title, setTitle] = useState<string>(
    isValidationState ? '' : newGoalFixture.defaultGoal.title
  );
  const [targetDate, setTargetDate] = useState<string>(
    newGoalFixture.defaultGoal.targetDate
  );
  const [effortHours, setEffortHours] = useState<string>(
    isValidationState ? '600' : String(newGoalFixture.defaultGoal.effortMinutes / 60)
  );

  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [isTasksExpanded, setIsTasksExpanded] = useState<boolean>(false);
  const [submissionFeedback, setSubmissionFeedback] = useState<string | null>(null);

  // Free minutes per week from scenario
  const freeMinutesPerWeek = isShortfallState
    ? newGoalFixture.scenarios.shortfall.freeMinutesPerWeek
    : newGoalFixture.scenarios.fits.freeMinutesPerWeek;

  // Parse numeric effort
  const parsedEffortHours = parseFloat(effortHours);
  const validEffortMinutes =
    !isNaN(parsedEffortHours) && parsedEffortHours > 0
      ? Math.round(parsedEffortHours * 60)
      : newGoalFixture.defaultGoal.effortMinutes;

  // Live evaluation
  const evaluation = useMemo(() => {
    return evaluateGoalFit({
      effortMinutes: validEffortMinutes,
      calibrationFactor: newGoalFixture.calibrationFactor,
      freeMinutesPerWeek,
      nowIso: newGoalFixture.mockNowIso,
      targetIso: targetDate,
    });
  }, [validEffortMinutes, freeMinutesPerWeek, targetDate]);

  // Task breakdown from splitTasks
  const tasks = useMemo(() => {
    return splitTasks(evaluation.adjustedMinutes, newGoalFixture.taskSplitTemplates);
  }, [evaluation.adjustedMinutes]);

  // Derived resolution options for shortfall
  const resolutionOptions: GoalResolutionOption[] = useMemo(() => {
    if (evaluation.fits) return [];

    // Option 1: Move date to dateWhenItFits
    const fitDate = dateWhenItFits(
      newGoalFixture.mockNowIso,
      evaluation.adjustedMinutes,
      freeMinutesPerWeek
    );
    const addedDays = fitDate.daysAddedFromTarget(targetDate);
    const opt1: GoalResolutionOption = {
      id: 'move-date',
      title: `Move the date to ${fitDate.dateDisplay}`,
      description: `Adds ${addedDays} days to give you the ${evaluation.shortFormatted} you need.`,
      badge: `+${addedDays}d`,
      targetDate: fitDate.isoDate,
    };

    // Option 2: Reduce scope to maxEffortThatFits
    const maxMinutes = maxEffortThatFits(
      evaluation.availableMinutes,
      newGoalFixture.calibrationFactor
    );
    const maxFormatted = formatMinutesToHoursMinutes(maxMinutes);
    const opt2: GoalResolutionOption = {
      id: 'reduce-scope',
      title: `Reduce scope to about ${maxFormatted} of work`,
      description: `Fits the ${evaluation.availableFormatted} of free focus time available before ${evaluation.cutoffDisplay}.`,
      badge: `-${formatMinutesToHoursMinutes(evaluation.effortMinutes - maxMinutes)}`,
      effortMinutes: maxMinutes,
    };

    // Option 3: Pause 'Ship Metis v1 beta' (frees 11h 40m = 700m a week)
    const pausedFreedWeekly = 700; // 11h 40m per week from evaluateGoals
    const combinedWeekly = freeMinutesPerWeek + pausedFreedWeekly;
    const combinedAvailable = Math.round(combinedWeekly * evaluation.weeksLeft);
    const pauseSpare = Math.max(0, combinedAvailable - evaluation.adjustedMinutes);
    const pauseSpareFormatted = formatMinutesToHoursMinutes(pauseSpare);

    const opt3: GoalResolutionOption = {
      id: 'pause-goal',
      title: "Pause 'Ship Metis v1 beta'",
      description: `Frees 11h 40m a week, leaving ${pauseSpareFormatted} of spare focus time before ${evaluation.cutoffDisplay}.`,
      badge: '+11h 40m/wk',
    };

    return [opt1, opt2, opt3];
  }, [evaluation, freeMinutesPerWeek, targetDate]);

  // Form Validations
  const titleError = useMemo(() => {
    if (title.trim().length === 0) {
      return 'Goal title is required.';
    }
    return null;
  }, [title]);

  const dateError = useMemo(() => {
    if (!targetDate) {
      return 'Target date is required.';
    }
    if (evaluation.daysUntilTarget <= 0) {
      return 'Target date must be in the future.';
    }
    return null;
  }, [targetDate, evaluation.daysUntilTarget]);

  const effortError = useMemo(() => {
    if (isNaN(parsedEffortHours) || parsedEffortHours <= 0) {
      return 'Estimated effort must be greater than 0.';
    }
    if (parsedEffortHours > 500) {
      return 'Estimated effort cannot exceed 500 hours.';
    }
    return null;
  }, [parsedEffortHours]);

  const hasFormErrors = Boolean(titleError || dateError || effortError);

  // Actions
  const handleCreatePlan = () => {
    if (hasFormErrors) return;
    setSubmissionFeedback(`Plan created for '${title.trim()}'.`);
  };

  const handleKeepAnyway = () => {
    if (hasFormErrors) return;
    setSubmissionFeedback(`Goal '${title.trim()}' saved as at-risk.`);
  };

  const handleApplySelectedOption = () => {
    if (hasFormErrors || !selectedOptionId) return;
    const selected = resolutionOptions.find((o) => o.id === selectedOptionId);
    if (selected?.targetDate) {
      setTargetDate(selected.targetDate);
    }
    if (selected?.effortMinutes) {
      setEffortHours(String(Math.round((selected.effortMinutes / 60) * 10) / 10));
    }
    setSubmissionFeedback(`Applied '${selected?.title}'. Plan created.`);
  };

  const handleCancel = () => {
    navigate('/goals');
  };

  return {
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
    tasks,
    isTasksExpanded,
    setIsTasksExpanded,
    submissionFeedback,
    handleCreatePlan,
    handleKeepAnyway,
    handleApplySelectedOption,
    handleCancel,
  };
}
