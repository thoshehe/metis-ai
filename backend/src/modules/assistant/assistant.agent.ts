import { prisma } from '../../core/database/prisma.js';
import { LLMClient, LLMMessage, LLMToolDefinition } from '../../engines/ai/llm.client.js';
import { executeAssistantTool, ASSISTANT_TOOL_DEFINITIONS } from './assistant.tools.js';
import { AssistantContextBuilder, UserIntent } from './assistant.context.js';
import { Logger } from '../../core/logging/logger.js';

export interface AgentExecutionParams {
  userId: string;
  sessionId?: string;
  userMessage: string;
  history: LLMMessage[];
  systemPrompt: string;
  tools?: LLMToolDefinition[];
  maxSteps?: number;
  intent?: UserIntent;
  onStatus?: (status: string) => void;
  onToken?: (token: string) => void;
  onActionCard?: (actionCard: any) => void;
  onArtifact?: (artifact: any) => void;
}

export interface AgentExecutionOutput {
  text: string;
  actionCard?: any;
  artifacts?: any[];
  stepsCount: number;
}

const TOOL_STATUS_MESSAGES: Record<string, string> = {
  getUserProfile: 'Reading profile...',
  getUserContext: 'Checking planning preferences...',
  getProgress: 'Calculating completion & adherence...',
  getCourses: 'Checking enrolled courses...',
  getGoals: 'Checking active goals...',
  getTasks: 'Checking tasks...',
  getSchedule: 'Reading calendar schedule...',
  getReflectionMetrics: 'Analyzing productivity metrics...',
  getMemories: 'Checking stored preferences...',
  createTask: 'Creating task in database...',
  updateTask: 'Updating task details...',
  completeTask: 'Completing task...',
  deleteTask: 'Processing task deletion...',
  createGoal: 'Creating academic goal...',
  updateGoal: 'Updating goal...',
  deleteGoal: 'Processing goal deletion...',
  generateSchedule: 'Running deterministic scheduler engine...',
  replanSchedule: 'Replanning schedule...',
  decomposeGoal: 'Decomposing goal into structured tasks...',
  rememberUserPreference: 'Saving preference to durable memory...',
  forgetUserMemory: 'Removing stored preference...',
  proposeActions: 'Preparing proposed changes for your confirmation...',

  // Phase 3 snake_case tools
  create_task: 'Creating task in database...',
  update_task: 'Updating task details...',
  delete_task: 'Processing task deletion...',
  complete_task: 'Completing task...',
  get_tasks: 'Checking tasks...',
  generate_schedule: 'Running deterministic scheduler engine...',
  get_schedule: 'Reading calendar schedule...',
  get_calendar_events: 'Reading calendar events...',
  reschedule_task: 'Rescheduling task with deterministic scheduler...',
  lock_schedule_block: 'Locking schedule block...',
  unlock_schedule_block: 'Unlocking schedule block...',
  get_planning_context: 'Retrieving planning context...',
  replan_schedule: 'Adapting schedule with deterministic scheduler...',
  mark_task_missed: 'Recording missed session and replanning schedule...',
  get_reflection: 'Analyzing reflection and productivity metrics...',
  get_planning_risks: 'Analyzing planning risks and schedule bottlenecks...',
  create_goal: 'Creating academic goal...',
  get_goals: 'Checking active goals...',
  decompose_goal: 'Decomposing goal into structured tasks...',
  plan_goal: 'Planning goal, decomposing tasks, and evaluating feasibility...',
  get_goal_progress: 'Calculating goal progress and remaining workload...',
};

const READ_TOOL_NAMES = [
  'getUserProfile',
  'getUserContext',
  'getProgress',
  'getCourses',
  'getGoals',
  'get_goals',
  'getTasks',
  'getSchedule',
  'getReflectionMetrics',
  'get_reflection',
  'check_task_fit',
  'get_planning_risks',
  'get_goal_progress',
  'getMemories',
  'get_tasks',
  'get_schedule',
  'get_calendar_events',
  'get_planning_context',
];

/**
 * Returns filtered tools based on classified user intent.
 * When user requests actions, the AI receives direct access to execute real CRUD operations
 * in PostgreSQL (create_task, update_task, complete_task, delete_task, generate_schedule, reschedule_task, etc.)
 * as well as proposeActions for batch proposals.
 */
export function getFilteredTools(intent?: UserIntent): LLMToolDefinition[] {
  if (!intent || intent === 'CASUAL_CHAT') {
    return [];
  }
  if (intent === 'TASK_FEASIBILITY') {
    return ASSISTANT_TOOL_DEFINITIONS.filter(tool => ['getTasks', 'check_task_fit'].includes(tool.name));
  }
  if (intent === 'PLANNER_READ') {
    return ASSISTANT_TOOL_DEFINITIONS.filter((t) => READ_TOOL_NAMES.includes(t.name));
  }
  // All mutation intents (TASK_MUTATION, GOAL_OPERATION, SCHEDULE_PLAN, MEMORY_OPERATION)
  // receive full access to real CRUD tools and proposeActions.
  return ASSISTANT_TOOL_DEFINITIONS;
}

export class AssistantAgent {
  private static readonly DEFAULT_MAX_STEPS = 8;

  /**
   * Runs the multi-step conversational agent loop.
   * Model reasoning -> Tool calls -> Database execution -> Observation -> Next step / final answer.
   */
  public static async runAgent(params: AgentExecutionParams): Promise<AgentExecutionOutput> {
    const maxSteps = params.maxSteps || this.DEFAULT_MAX_STEPS;
    const resolvedIntent = params.intent || AssistantContextBuilder.classifyIntent(params.userMessage, params.history);
    const prefs = await prisma.userPreferences.findUnique({where:{userId:params.userId},select:{autonomyLevel:true}});
    const mode = prefs?.autonomyLevel ?? 'SUGGEST_ONLY';
    const tools = (params.tools || getFilteredTools(resolvedIntent)).filter(tool =>
      READ_TOOL_NAMES.includes(tool.name) || (mode !== 'MANUAL' && tool.name === 'proposeActions') ||
      (mode === 'AUTO_SCHEDULE' && ['generate_schedule','generateSchedule'].includes(tool.name)));

    const messages: LLMMessage[] = [
      ...params.history,
      { role: 'user', content: params.userMessage },
    ];

    let needsFitResult = resolvedIntent === 'TASK_FEASIBILITY';
    let lastActionCard: any = undefined;
    const artifacts: any[] = [];
    let finalReplyText = '';
    let step = 0;

    const callSignatures = new Map<string, number>();
    let loopCycleDetected = false;

    while (step < maxSteps) {
      step++;
      Logger.debug(`[AssistantAgent] Step ${step}/${maxSteps} for user ${params.userId}`);

      try {
        params.onStatus?.(step === 1 ? 'Thinking...' : 'Reasoning over planner updates...');

        let response;
        if (params.onToken) {
          response = await LLMClient.streamChat({
            systemPrompt: params.systemPrompt,
            messages,
            tools: tools.length > 0 ? tools : undefined,
            onToken: needsFitResult ? () => {} : params.onToken,
          });
        } else {
          response = await LLMClient.chat({
            systemPrompt: params.systemPrompt,
            messages,
            tools: tools.length > 0 ? tools : undefined,
          });
        }

        // Case A: Model returned tool call(s)
        if (response.toolCalls && response.toolCalls.length > 0) {
          const assistantTurn: LLMMessage = {
            role: 'assistant',
            content: response.text || null,
            tool_calls: response.toolCalls.map((tc) => ({
              id: tc.id || `call_${tc.name}_${Date.now()}`,
              type: 'function',
              function: {
                name: tc.name,
                arguments: JSON.stringify(tc.args || {}),
              },
            })),
            rawParts: response.rawMessage?.parts,
          };
          messages.push(assistantTurn);

          // Execute each requested tool in PostgreSQL
          for (const tc of response.toolCalls) {
            const toolCallId = tc.id || `call_${tc.name}_${Date.now()}`;
            const statusLabel = TOOL_STATUS_MESSAGES[tc.name] || `Executing ${tc.name}...`;
            params.onStatus?.(statusLabel);

            const signature = `${tc.name}:${JSON.stringify(tc.args || {})}`;
            const callCount = (callSignatures.get(signature) || 0) + 1;
            callSignatures.set(signature, callCount);

            if (callCount >= 3) {
              Logger.warn(`[AssistantAgent] Detected repeated tool call: ${tc.name}`);
              loopCycleDetected = true;
              break;
            }

            if (!tools.some(tool => tool.name === tc.name)) {
              return {text: mode === 'MANUAL' ? 'Manual mode provides analysis only. Your schedule is unchanged.' :
                'This change requires a reviewed proposal. No changes were applied.', stepsCount:step};
            }
            const execResult = await executeAssistantTool(params.userId, tc.name, tc.args, params.sessionId);

            if (tc.name === 'check_task_fit' && execResult.success) needsFitResult = false;

            if (execResult.actionCard) {
              lastActionCard = execResult.actionCard;
              params.onActionCard?.(lastActionCard);
            }

            // CRITICAL PRODUCT REQUIREMENT: If proposeActions succeeded, STOP THE AGENT LOOP IMMEDIATELY.
            // Do NOT call Gemini again. Do NOT allow Gemini to create another proposal.
            // The proposal is the final output of the mutation-planning stage.
            if (tc.name === 'proposeActions' && execResult.success) {
              finalReplyText =
                execResult.data?.message ||
                "I've prepared the requested changes. Please review and confirm them in the popup to proceed.";
              params.onToken?.(finalReplyText);
              return {
                text: finalReplyText,
                actionCard: lastActionCard,
                artifacts: artifacts.length > 0 ? artifacts : undefined,
                stepsCount: step,
              };
            }

            // Capture schedule artifacts if generated
            if ((tc.name === 'generateSchedule' || tc.name === 'generate_schedule') && execResult.success && execResult.data) {
              const art = {
                type: 'weekly_plan',
                title: 'Optimized Weekly Schedule',
                summary: execResult.data.summary,
                blocksCount: execResult.data.createdBlocks?.length ?? execResult.data.createdBlocksCount ?? 0,
                blocks: execResult.data.createdBlocks,
              };
              artifacts.push(art);
              params.onArtifact?.(art);
            }

            // Construct observation payload for agent reasoning
            const observationPayload = execResult.requiresConfirmation
              ? {
                  requiresConfirmation: true,
                  confirmationToken: execResult.confirmationToken,
                  message: execResult.error || 'User confirmation is required for this destructive action.',
                }
              : execResult.success
              ? { success: true, data: execResult.data }
              : {
                  success: false,
                  error: execResult.errorDetail || {
                    code: execResult.errorCode || 'DATABASE_ERROR',
                    message: execResult.error || 'Operation failed',
                  },
                };

            // Append observation message with tool role & tool_call_id
            messages.push({
              role: 'tool',
              tool_call_id: toolCallId,
              name: tc.name,
              content: JSON.stringify(observationPayload),
            });
          }

          if (loopCycleDetected) {
            finalReplyText = "I noticed a repeated operation cycle and stopped to protect your workspace state. Please let me know how you'd like to adjust this request.";
            break;
          }

          // Continue loop to allow LLM to reason over observations
          continue;
        }

        // Case B: Final answer reached (no tool calls)
        if (needsFitResult) {
          finalReplyText = 'I need a task and a deadline to check the schedule. Which task and cutoff should I use?';
          params.onToken?.(finalReplyText);
          break;
        }
        finalReplyText = response.text || '';
        if (!finalReplyText) {
          finalReplyText = lastActionCard?.applied
            ? `Done. I updated your workspace: ${lastActionCard.title}. ${lastActionCard.whatChanged}`
            : "I have reviewed your request and workspace context.";
        }
        break;
      } catch (err: any) {
        Logger.warn(`[AssistantAgent] Provider or tool step ${step} failed`);

        // Mutation-Safe Recovery: If an action was applied in database, NEVER claim "planner state is unchanged"
        if (lastActionCard?.applied) {
          finalReplyText = `Done. I updated your workspace: ${lastActionCard.title}. ${lastActionCard.whatChanged}`;
          break;
        }

        const isRateLimit =
          err?.message?.includes('429') ||
          err?.message?.includes('rate limit') ||
          err?.message?.includes('RESOURCE_EXHAUSTED');

        finalReplyText = isRateLimit
          ? "The AI service is temporarily rate-limited by its provider quota. Please wait a moment before sending another request."
          : "I couldn't reach the AI service right now. Please check the conversation before retrying.";
        break;
      }
    }

    if (!finalReplyText && step >= maxSteps) {
      finalReplyText = lastActionCard?.applied
        ? `Done. I updated your workspace: ${lastActionCard.title}. ${lastActionCard.whatChanged}`
        : "I processed your request across the allowed reasoning steps. Please check your tasks or schedule for updates.";
    }

    return {
      text: finalReplyText.trim(),
      actionCard: lastActionCard,
      artifacts: artifacts.length > 0 ? artifacts : undefined,
      stepsCount: step,
    };
  }
}

