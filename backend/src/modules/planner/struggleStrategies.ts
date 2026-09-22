import { PrimaryStruggle } from '@prisma/client';

/**
 * StruggleStrategyConfig: Explicit, centralized heuristics for struggle-conditioned planning.
 *
 * NOTE: These are INITIAL HEURISTICS designed to produce concrete, observable behavioral
 * differentiation in task decomposition, pacing, and buffer allocation. They are configurable
 * engineering heuristics, not empirically or medically proven optimal values.
 */
export interface StruggleStrategyConfig {
  /** The struggle enum value, or null for default/unconditioned planning */
  struggle: PrimaryStruggle | null;

  /**
   * Internal review buffer ratio applied during backward deadline derivation.
   * Default is 0.20 (20% review cushion on the total horizon).
   * Procrastination increases this to 0.35 (35%) to derive earlier internal deadlines.
   * Deadline Anxiety sets this to 0.30 (30%) to guarantee visible buffer before target date.
   */
  internalDeadlineBufferRatio: number;

  /**
   * Inter-task schedule buffer in minutes between planned schedule blocks.
   * Standard default is 10 minutes.
   * Deadline Anxiety uses 30 minutes to provide generous visible slack.
   */
  interTaskBufferMinutes: number;

  /**
   * Whether to front-load short starter tasks (<= starterTaskMaxDurationMinutes)
   * to overcome task initiation friction.
   */
  frontloadShortTasks: boolean;

  /**
   * Maximum estimated duration in minutes for a task to qualify as a short starter task.
   */
  starterTaskMaxDurationMinutes: number;

  /**
   * Target duration in minutes for the initial low-friction Quick-Start milestone.
   */
  starterDurationMinutes: number;

  /**
   * Whether to sort tasks by difficulty ramp-up (easier first) to build stamina and rhythm.
   */
  sortByDifficultyRampUp: boolean;

  /**
   * Maximum immediately visible/scheduled tasks in the active planning window.
   * Null indicates no concurrency cap (standard behavior).
   * Executive Dysfunction caps this at 2 immediate tasks to prevent cognitive overload.
   */
  maxImmediateTasks: number | null;

  /**
   * Target step count for structured goal decomposition.
   */
  targetStepCount: number;

  /**
   * Deterministic explanation for pacing decisions (e.g. task deferral).
   */
  pacingReason?: string;
}

/**
 * Standard deterministic planning strategy used as the default and safe fallback
 * for users with no specified struggle, null/undefined, or PrimaryStruggle.OTHER.
 */
export const DEFAULT_PLANNING_STRATEGY: StruggleStrategyConfig = {
  struggle: null,
  internalDeadlineBufferRatio: 0.20,
  interTaskBufferMinutes: 10,
  frontloadShortTasks: false,
  starterTaskMaxDurationMinutes: 35,
  starterDurationMinutes: 20,
  sortByDifficultyRampUp: false,
  maxImmediateTasks: null,
  targetStepCount: 5,
};

/**
 * Centralized strategy configurations keyed by PrimaryStruggle enum.
 */
export const STRUGGLE_STRATEGY_CONFIGS: Record<PrimaryStruggle, StruggleStrategyConfig> = {
  [PrimaryStruggle.PROCRASTINATION]: {
    struggle: PrimaryStruggle.PROCRASTINATION,
    internalDeadlineBufferRatio: 0.35,
    interTaskBufferMinutes: 10,
    frontloadShortTasks: true,
    starterTaskMaxDurationMinutes: 35,
    starterDurationMinutes: 20,
    sortByDifficultyRampUp: false,
    maxImmediateTasks: null,
    targetStepCount: 6,
    pacingReason: 'Added a short Quick-Start step and earlier internal deadline to reduce task initiation friction.',
  },

  [PrimaryStruggle.INCONSISTENT_ENERGY]: {
    struggle: PrimaryStruggle.INCONSISTENT_ENERGY,
    internalDeadlineBufferRatio: 0.20,
    interTaskBufferMinutes: 10,
    frontloadShortTasks: false,
    starterTaskMaxDurationMinutes: 35,
    starterDurationMinutes: 20,
    sortByDifficultyRampUp: true,
    maxImmediateTasks: null,
    targetStepCount: 5,
    pacingReason: 'Structured flexible energy modules to balance cognitive stamina across fluctuating energy levels.',
  },

  [PrimaryStruggle.DEADLINE_ANXIETY]: {
    struggle: PrimaryStruggle.DEADLINE_ANXIETY,
    internalDeadlineBufferRatio: 0.30,
    interTaskBufferMinutes: 30,
    frontloadShortTasks: false,
    starterTaskMaxDurationMinutes: 35,
    starterDurationMinutes: 20,
    sortByDifficultyRampUp: false,
    maxImmediateTasks: null,
    targetStepCount: 5,
    pacingReason: 'Added additional schedule buffer and visible slack to reduce deadline pressure.',
  },

  [PrimaryStruggle.EXECUTIVE_DYSFUNCTION]: {
    struggle: PrimaryStruggle.EXECUTIVE_DYSFUNCTION,
    internalDeadlineBufferRatio: 0.20,
    interTaskBufferMinutes: 10,
    frontloadShortTasks: false,
    starterTaskMaxDurationMinutes: 35,
    starterDurationMinutes: 20,
    sortByDifficultyRampUp: false,
    maxImmediateTasks: 2,
    targetStepCount: 7,
    pacingReason: 'Executive dysfunction pacing: only immediate next 2 actionable tasks scheduled to eliminate overwhelm.',
  },

  /**
   * OTHER: Explicit fallback that mirrors standard deterministic scheduler behavior.
   * Does NOT trigger any specialized heuristic rules.
   */
  [PrimaryStruggle.OTHER]: {
    ...DEFAULT_PLANNING_STRATEGY,
    struggle: PrimaryStruggle.OTHER,
  },
};

/**
 * Deterministically resolves the struggle strategy configuration for a given struggle type.
 *
 * Guaranteed invariants:
 * 1. Given the same primaryStruggle value, returns the exact same strategy configuration.
 * 2. If struggle is null, undefined, OTHER, or unrecognized, safely returns the standard
 *    deterministic DEFAULT_PLANNING_STRATEGY without throwing or crashing.
 * 3. Never delegates strategy determination to an LLM.
 */
export function resolveStruggleStrategy(struggle?: PrimaryStruggle | string | null): StruggleStrategyConfig {
  if (!struggle || typeof struggle !== 'string') {
    return DEFAULT_PLANNING_STRATEGY;
  }
  return STRUGGLE_STRATEGY_CONFIGS[struggle as PrimaryStruggle] ?? DEFAULT_PLANNING_STRATEGY;
}
