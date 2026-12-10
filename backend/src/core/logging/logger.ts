export interface AIRequestLog {
  timestamp: string;
  userId: string;
  prompt: string;
  toolsSelected: string[];
  toolArguments?: Record<string, unknown>;
  toolExecutionDurationMs?: number;
  toolResultSuccess?: boolean;
  toolError?: string;
  finalResponsePreview?: string;
}

export interface SchedulerLog {
  timestamp: string;
  userId: string;
  tasksCount: number;
  placedCount: number;
  unplacedCount: number;
  qualityScore: number;
  factors: { name: string; impact: number }[];
  durationMs: number;
}

export class Logger {
  public static logAIRequest(log: AIRequestLog): void {
    const jsonStr = JSON.stringify({
      level: 'INFO',
      type: 'AI_AGENT_INTERACTION',
      tools: log.toolsSelected,
      durationMs: log.toolExecutionDurationMs,
      success: log.toolResultSuccess,
    });
    console.log(`🤖 [AI_LOGGER] ${jsonStr}`);
  }

  public static logSchedulerExecution(log: SchedulerLog): void {
    const jsonStr = JSON.stringify({
      level: 'INFO',
      type: 'DETERMINISTIC_SCHEDULER',
      ...log,
    });
    console.log(`⏱️ [SCHEDULER_LOGGER] ${jsonStr}`);
  }

  public static info(message: string, meta?: Record<string, unknown>): void {
    console.log(`ℹ️ [INFO] ${message}`, meta ? JSON.stringify(meta) : '');
  }

  public static debug(message: string, meta?: Record<string, unknown>): void {
    console.debug(`🔍 [DEBUG] ${message}`, meta ? JSON.stringify(meta) : '');
  }

  public static warn(message: string, meta?: Record<string, unknown>): void {
    console.warn(`⚠️ [WARN] ${message}`, meta ? JSON.stringify(meta) : '');
  }

  public static error(message: string, error?: unknown): void {
    console.error(`❌ [ERROR] ${message}`, error instanceof Error ? error.stack : error);
  }
}
