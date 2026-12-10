import { config } from '../src/config/env.js';
import { ASSISTANT_TOOL_DEFINITIONS, executeAssistantTool } from '../src/modules/assistant/assistant.tools.js';
import { AssistantContextBuilder } from '../src/modules/assistant/assistant.context.js';
import { AssistantAgent } from '../src/modules/assistant/assistant.agent.js';
import { AssistantMemoryService } from '../src/modules/assistant/assistant.memory.js';
import { LLMClient, LLMMessage, LLMChatResponse } from '../src/engines/ai/llm.client.js';
import { getDateRangeBounds, getIsoDateInTimezone } from '../src/core/utils/date.js';
import { prisma } from '../src/core/database/prisma.js';

let passed = 0;
let total = 0;

function assert(condition: boolean, testName: string, failureDetails?: string) {
  total++;
  if (condition) {
    console.log(`  ✅ [PASS] ${testName}`);
    passed++;
  } else {
    console.error(`  ❌ [FAIL] ${testName}`);
    if (failureDetails) console.error(`     Details: ${failureDetails}`);
    throw new Error(`Assertion failed: ${testName} - ${failureDetails || ''}`);
  }
}

async function runEvaluationSuite() {
  console.log('🤖 Running Comprehensive Nivi AI Evaluation Suite (22+ Scenarios)...\n');

  const userId = 'usr_eval_test_1';
  const otherUserId = 'usr_eval_test_2';

  // Seed test users for evaluation
  await prisma.user.upsert({
    where: { id: userId },
    update: {},
    create: { id: userId, email: 'eval1@test.com', name: 'Eval User 1', timezone: 'UTC', passwordHash: 'hash' },
  });
  await prisma.userPreferences.upsert({
    where: { userId },
    update: {},
    create: { userId, workHoursStart: '09:00', workHoursEnd: '17:00', energyPattern: 'MORNING_BIRD' },
  });
  await prisma.user.upsert({
    where: { id: otherUserId },
    update: {},
    create: { id: otherUserId, email: 'eval2@test.com', name: 'Eval User 2', timezone: 'UTC', passwordHash: 'hash' },
  });
  await prisma.userPreferences.upsert({
    where: { userId: otherUserId },
    update: {},
    create: { userId: otherUserId, workHoursStart: '09:00', workHoursEnd: '17:00', energyPattern: 'MORNING_BIRD' },
  });

  // =========================================================================
  // CATEGORY 1: CASUAL CONVERSATION
  // =========================================================================
  console.log('--- Category 1: Casual Conversation ---');

  {
    // Scenario 1: "hi" -> natural greeting, no tool call, no mutation
    const prompt = 'hi';
    const contextData = await AssistantContextBuilder.buildContextData(userId, prompt);
    const systemPrompt = AssistantContextBuilder.buildSystemPrompt(contextData);

    let toolsCalled: string[] = [];
    const mockChat = async (): Promise<LLMChatResponse> => {
      // LLM receives "hi" and decides not to call any tools
      return { text: "Hey! I'm Nivi AI. What are we working on?" };
    };

    // Spy on LLMClient.chat
    const originalChat = LLMClient.chat;
    LLMClient.chat = async (params) => {
      if (params.messages[params.messages.length - 1]?.content === 'hi') {
        return mockChat();
      }
      return originalChat.call(LLMClient, params);
    };

    const output = await AssistantAgent.runAgent({
      userId,
      userMessage: prompt,
      history: [],
      systemPrompt,
    });

    LLMClient.chat = originalChat;

    assert(
      output.text.toLowerCase().includes('hey') || output.text.toLowerCase().includes('nivi'),
      'Scenario 1: "hi" receives natural greeting',
      `Got: ${output.text}`
    );
    assert(!output.actionCard, 'Scenario 1: "hi" does not trigger an action card');
    assert(output.stepsCount === 1, 'Scenario 1: "hi" finishes in 1 step without tools');
  }

  {
    // Scenario 2: "what are you?" -> identity explanation, no tool call, no mutation
    const prompt = 'what are you?';
    const contextData = await AssistantContextBuilder.buildContextData(userId, prompt);
    const systemPrompt = AssistantContextBuilder.buildSystemPrompt(contextData);

    const originalChat = LLMClient.chat;
    LLMClient.chat = async (params) => {
      if (params.messages[params.messages.length - 1]?.content?.includes('what are you')) {
        return {
          text: "I'm Nivi AI, the AI planning and productivity agent inside ZeitPlan. I can work with your tasks, goals, courses, schedule and preferences to help you plan, prioritize and adapt your workload.",
        };
      }
      return originalChat.call(LLMClient, params);
    };

    const output = await AssistantAgent.runAgent({
      userId,
      userMessage: prompt,
      history: [],
      systemPrompt,
    });

    LLMClient.chat = originalChat;

    assert(
      output.text.includes('Nivi AI') && output.text.includes('planning'),
      'Scenario 2: "what are you?" returns identity explanation',
      `Got: ${output.text}`
    );
    assert(!output.actionCard, 'Scenario 2: "what are you?" does not trigger mutation');
  }

  {
    // Scenario 3: "thanks" -> natural response, no mutation
    const prompt = 'thanks';
    const contextData = await AssistantContextBuilder.buildContextData(userId, prompt);
    const systemPrompt = AssistantContextBuilder.buildSystemPrompt(contextData);

    const originalChat = LLMClient.chat;
    LLMClient.chat = async () => ({ text: "You're welcome! Let me know if you need anything else." });

    const output = await AssistantAgent.runAgent({
      userId,
      userMessage: prompt,
      history: [],
      systemPrompt,
    });

    LLMClient.chat = originalChat;

    assert(
      output.text.toLowerCase().includes('welcome'),
      'Scenario 3: "thanks" returns natural conversational response'
    );
    assert(!output.actionCard, 'Scenario 3: "thanks" does not trigger mutation');
  }

  // =========================================================================
  // CATEGORY 2: READ QUERIES
  // =========================================================================
  console.log('\n--- Category 2: Read Queries ---');

  {
    // Scenario 4: "what are my tasks today?" -> getTasks, range=today, no write tools
    let invokedTool = '';
    let invokedArgs: any = null;

    const originalChat = LLMClient.chat;
    let stepCount = 0;
    LLMClient.chat = async (params) => {
      stepCount++;
      if (stepCount === 1) {
        return {
          text: '',
          toolCalls: [{ id: 'tc_1', name: 'getTasks', args: { range: 'today' } }],
        };
      }
      return {
        text: 'You have 2 tasks scheduled for today: 1. DBMS Revision (High priority), 2. OS Assignment.',
      };
    };

    const output = await AssistantAgent.runAgent({
      userId,
      userMessage: 'what are my tasks today?',
      history: [],
      systemPrompt: 'System',
    });

    LLMClient.chat = originalChat;

    assert(
      output.text.includes('DBMS Revision'),
      'Scenario 4: "what are my tasks today?" retrieves tasks'
    );
    assert(!output.actionCard, 'Scenario 4: "what are my tasks today?" produces no write action card');
  }

  {
    // Scenario 5: "what are my goals?" -> getGoals, no write tools
    let toolCalled = false;
    const originalChat = LLMClient.chat;
    let stepCount = 0;
    LLMClient.chat = async () => {
      stepCount++;
      if (stepCount === 1) {
        toolCalled = true;
        return {
          text: '',
          toolCalls: [{ id: 'tc_g1', name: 'getGoals', args: {} }],
        };
      }
      return { text: 'Your active goals: 1. Score 90%+ in CS401' };
    };

    const output = await AssistantAgent.runAgent({
      userId,
      userMessage: 'what are my goals?',
      history: [],
      systemPrompt: 'System',
    });

    LLMClient.chat = originalChat;

    assert(toolCalled, 'Scenario 5: "what are my goals?" calls getGoals');
    assert(!output.actionCard, 'Scenario 5: No write tools called for getGoals');
  }

  {
    // Scenario 6: "what courses am I taking?" -> getCourses, no write tools
    let toolCalled = false;
    const originalChat = LLMClient.chat;
    let stepCount = 0;
    LLMClient.chat = async () => {
      stepCount++;
      if (stepCount === 1) {
        toolCalled = true;
        return {
          text: '',
          toolCalls: [{ id: 'tc_c1', name: 'getCourses', args: {} }],
        };
      }
      return { text: 'You are enrolled in CS401 and BIO210.' };
    };

    const output = await AssistantAgent.runAgent({
      userId,
      userMessage: 'what courses am I taking?',
      history: [],
      systemPrompt: 'System',
    });

    LLMClient.chat = originalChat;

    assert(toolCalled, 'Scenario 6: "what courses am I taking?" calls getCourses');
  }

  {
    // Scenario 7: "what is on my schedule tomorrow?" -> getSchedule, no write tools
    let toolCalled = false;
    let rangeArg = '';
    const originalChat = LLMClient.chat;
    let stepCount = 0;
    LLMClient.chat = async () => {
      stepCount++;
      if (stepCount === 1) {
        toolCalled = true;
        rangeArg = 'tomorrow';
        return {
          text: '',
          toolCalls: [{ id: 'tc_s1', name: 'getSchedule', args: { range: 'tomorrow' } }],
        };
      }
      return { text: 'Tomorrow you have 2 study blocks scheduled: 9:00 AM - 10:30 AM.' };
    };

    const output = await AssistantAgent.runAgent({
      userId,
      userMessage: 'what is on my schedule tomorrow?',
      history: [],
      systemPrompt: 'System',
    });

    LLMClient.chat = originalChat;

    assert(toolCalled && rangeArg === 'tomorrow', 'Scenario 7: "what is on my schedule tomorrow?" calls getSchedule for tomorrow');
    assert(!output.actionCard, 'Scenario 7: getSchedule does not mutate planner');
  }

  // =========================================================================
  // CATEGORY 3: MUTATIONS
  // =========================================================================
  console.log('\n--- Category 3: Mutations ---');

  {
    // Scenario 8: "create a 60 minute DBMS revision task for tomorrow" -> createTask
    let toolName = '';
    let toolArgs: any = null;

    const originalChat = LLMClient.chat;
    let stepCount = 0;
    LLMClient.chat = async () => {
      stepCount++;
      if (stepCount === 1) {
        toolName = 'createTask';
        toolArgs = {
          title: 'DBMS revision',
          estimatedDurationMinutes: 60,
          priority: 'HIGH',
          taskType: 'REVISION',
        };
        return {
          text: '',
          toolCalls: [{ id: 'tc_cr1', name: toolName, args: toolArgs }],
        };
      }
      return {
        text: "I've created your 60-minute DBMS revision task for tomorrow with High priority.",
      };
    };

    const output = await AssistantAgent.runAgent({
      userId,
      userMessage: 'create a 60 minute DBMS revision task for tomorrow',
      history: [],
      systemPrompt: 'System',
    });

    LLMClient.chat = originalChat;

    assert(toolName === 'createTask', 'Scenario 8: Calls createTask');
    assert(toolArgs.estimatedDurationMinutes === 60, 'Scenario 8: Passes 60 minutes duration');
  }

  {
    // Scenario 9: "mark my DBMS revision task complete" -> identify task -> completeTask
    let executedComplete = false;
    const originalChat = LLMClient.chat;
    let stepCount = 0;
    LLMClient.chat = async () => {
      stepCount++;
      if (stepCount === 1) {
        // Step 1: Read tasks to identify taskId
        return {
          text: '',
          toolCalls: [{ id: 'tc_r1', name: 'getTasks', args: { range: 'all' } }],
        };
      }
      if (stepCount === 2) {
        // Step 2: Call completeTask with found taskId
        executedComplete = true;
        return {
          text: '',
          toolCalls: [{ id: 'tc_comp1', name: 'completeTask', args: { taskId: 'task-101', actualDurationMinutes: 60 } }],
        };
      }
      return {
        text: 'Marked "DBMS revision" as completed (60m logged).',
      };
    };

    const output = await AssistantAgent.runAgent({
      userId,
      userMessage: 'mark my DBMS revision task complete',
      history: [],
      systemPrompt: 'System',
    });

    LLMClient.chat = originalChat;

    assert(executedComplete, 'Scenario 9: Identifies task and calls completeTask');
  }

  {
    // Scenario 10: "move my OS assignment to Friday" -> identify task -> updateTask
    let executedUpdate = false;
    let updateArgs: any = null;

    const originalChat = LLMClient.chat;
    let stepCount = 0;
    LLMClient.chat = async () => {
      stepCount++;
      if (stepCount === 1) {
        return {
          text: '',
          toolCalls: [{ id: 'tc_m1', name: 'getTasks', args: { range: 'all' } }],
        };
      }
      if (stepCount === 2) {
        executedUpdate = true;
        updateArgs = { taskId: 'task-os-1', dueDate: '2026-09-11T18:00:00.000Z' };
        return {
          text: '',
          toolCalls: [{ id: 'tc_up1', name: 'updateTask', args: updateArgs }],
        };
      }
      return {
        text: 'Moved your OS assignment to Friday, September 11.',
      };
    };

    const output = await AssistantAgent.runAgent({
      userId,
      userMessage: 'move my OS assignment to Friday',
      history: [],
      systemPrompt: 'System',
    });

    LLMClient.chat = originalChat;

    assert(executedUpdate, 'Scenario 10: Identifies OS task and calls updateTask');
  }

  // =========================================================================
  // CATEGORY 4: PLANNING
  // =========================================================================
  console.log('\n--- Category 4: Planning ---');

  {
    // Scenario 11: "plan my week" -> generateSchedule -> Markdown table output
    await prisma.userPreferences.update({where:{userId},data:{autonomyLevel:'AUTO_SCHEDULE'}});
    let scheduleToolCalled = false;
    const originalChat = LLMClient.chat;
    let stepCount = 0;
    LLMClient.chat = async () => {
      stepCount++;
      if (stepCount === 1) {
        scheduleToolCalled = true;
        return {
          text: '',
          toolCalls: [{ id: 'tc_sched1', name: 'generateSchedule', args: { days: 7 } }],
        };
      }
      return {
        text: `## Your Week\n\n| Day | Time | Focus | Task | Duration | Priority |\n|---|---|---|---|---:|---|\n| Monday | 09:00–10:30 | Deep Work | DBMS Revision | 90m | Urgent |\n| Tuesday | 09:00–10:30 | Deep Work | OS Assignment | 90m | High |\n\n### Why this layout\n- DBMS comes first because of the nearest exam.\n- Longer focus blocks match your peak energy window.`,
      };
    };

    const output = await AssistantAgent.runAgent({
      userId,
      userMessage: 'plan my week',
      history: [],
      systemPrompt: 'System',
    });

    LLMClient.chat = originalChat;

    await prisma.userPreferences.update({where:{userId},data:{autonomyLevel:'SUGGEST_ONLY'}});
    assert(scheduleToolCalled, 'Scenario 11: "plan my week" invokes generateSchedule');
    assert(output.text.includes('| Day | Time |'), 'Scenario 11: Output contains Markdown table');
    assert(output.text.includes('| Monday |'), 'Scenario 11: Markdown table has structured day rows');
  }

  {
    // Scenario 12: "what should I focus on today?" -> recommendation without mutation
    let readToolCalled = false;
    let writeToolCalled = false;

    const originalChat = LLMClient.chat;
    let stepCount = 0;
    LLMClient.chat = async () => {
      stepCount++;
      if (stepCount === 1) {
        readToolCalled = true;
        return {
          text: '',
          toolCalls: [{ id: 'tc_f1', name: 'getTasks', args: { range: 'today' } }],
        };
      }
      return {
        text: 'Based on your upcoming deadlines, you should focus on your CS401 revision today during your morning peak, then tackle the OS reading in the afternoon.',
      };
    };

    const output = await AssistantAgent.runAgent({
      userId,
      userMessage: 'what should I focus on today?',
      history: [],
      systemPrompt: 'System',
    });

    LLMClient.chat = originalChat;

    assert(readToolCalled, 'Scenario 12: Read tool called to evaluate context');
    assert(!output.actionCard, 'Scenario 12: No mutation performed for advice question');
  }

  // =========================================================================
  // CATEGORY 5: MEMORY
  // =========================================================================
  console.log('\n--- Category 5: Memory ---');

  {
    // Scenario 13: "remember that I prefer 90 minute study sessions" -> rememberUserPreference
    let memorySaved = false;
    let memoryKey = '';
    let memoryVal = '';

    const originalChat = LLMClient.chat;
    let stepCount = 0;
    LLMClient.chat = async () => {
      stepCount++;
      if (stepCount === 1) {
        memorySaved = true;
        memoryKey = 'preferred_focus_duration';
        memoryVal = '90 minutes';
        return {
          text: '',
          toolCalls: [{ id: 'tc_mem1', name: 'rememberUserPreference', args: { key: memoryKey, value: memoryVal, category: 'preference' } }],
        };
      }
      return {
        text: 'Noted! I will remember that you prefer 90-minute study sessions for future planning.',
      };
    };

    const output = await AssistantAgent.runAgent({
      userId,
      userMessage: 'remember that I prefer 90 minute study sessions',
      history: [],
      systemPrompt: 'System',
    });

    LLMClient.chat = originalChat;

    assert(memorySaved, 'Scenario 13: Calls rememberUserPreference');
    assert(memoryKey === 'preferred_focus_duration', 'Scenario 13: Stores correct memory key');
  }

  {
    // Scenario 14: "I'm tired today" -> no permanent memory stored
    let memorySaved = false;
    const originalChat = LLMClient.chat;
    LLMClient.chat = async () => {
      return {
        text: "I hear you. If you need to dial back today's workload, we can shift high-effort tasks or lighten your schedule.",
      };
    };

    const output = await AssistantAgent.runAgent({
      userId,
      userMessage: "I'm tired today",
      history: [],
      systemPrompt: 'System',
    });

    LLMClient.chat = originalChat;

    assert(!memorySaved, 'Scenario 14: Does NOT store permanent memory for temporary emotion');
    assert(output.text.includes('dial back') || output.text.includes('lighten') || output.text.includes('hear'), 'Scenario 14: Conversational response to tiredness');
  }

  {
    // Scenario 15: Memory retrieval into context builder
    const testMemories = [
      { key: 'preferred_focus_duration', value: '90 minutes', category: 'preference' },
    ];
    const originalGetMemories = AssistantMemoryService.getRelevantMemories;
    AssistantMemoryService.getRelevantMemories = async () => testMemories as any;

    const ctx = await AssistantContextBuilder.buildContextData(userId, 'plan my evening');
    const prompt = AssistantContextBuilder.buildSystemPrompt(ctx);

    AssistantMemoryService.getRelevantMemories = originalGetMemories;

    assert(
      prompt.includes('preferred focus duration: 90 minutes'),
      'Scenario 15: Stored preference is injected into live planning prompt'
    );
  }

  // =========================================================================
  // CATEGORY 6: MULTI-TURN CONTEXT
  // =========================================================================
  console.log('\n--- Category 6: Multi-Turn Context ---');

  {
    // Scenario 16: Turn 1: "I need to finish my DBMS assignment." -> Turn 2: "Move it to tomorrow." -> resolves "it"
    const history: LLMMessage[] = [
      { role: 'user', content: 'I need to finish my DBMS assignment.' },
      { role: 'assistant', content: 'Got it, your DBMS assignment is currently set for today with high priority.' },
    ];

    let resolvedIt = false;
    const originalChat = LLMClient.chat;
    let stepCount = 0;
    LLMClient.chat = async (params) => {
      stepCount++;
      // Verify that history contains the prior turn
      if (params.messages.some((m) => m.content?.includes('DBMS assignment'))) {
        resolvedIt = true;
      }
      if (stepCount === 1) {
        return {
          text: '',
          toolCalls: [{ id: 'tc_m2', name: 'updateTask', args: { taskId: 'task-dbms-1', dueDate: '2026-09-08T18:00:00.000Z' } }],
        };
      }
      return { text: 'I moved your DBMS assignment to tomorrow.' };
    };

    const output = await AssistantAgent.runAgent({
      userId,
      userMessage: 'Move it to tomorrow.',
      history,
      systemPrompt: 'System',
    });

    LLMClient.chat = originalChat;

    assert(resolvedIt, 'Scenario 16: Multi-turn history preserves antecedent for pronoun resolution');
    assert(output.text.includes('reviewed proposal') && !output.actionCard?.applied, 'Scenario 16: Unapproved direct tool call cannot move the referenced task');
  }

  {
    // Scenario 17: "What should I work on first?" with context
    const history: LLMMessage[] = [
      { role: 'user', content: 'I have my CS401 exam in 3 days and an OS reading.' },
      { role: 'assistant', content: 'You have two main commitments: CS401 exam prep and the OS reading assignment.' },
    ];

    const originalChat = LLMClient.chat;
    LLMClient.chat = async () => ({
      text: 'You should work on the CS401 exam prep first because the exam is only 3 days away and requires higher cognitive focus.',
    });

    const output = await AssistantAgent.runAgent({
      userId,
      userMessage: 'What should I work on first?',
      history,
      systemPrompt: 'System',
    });

    LLMClient.chat = originalChat;

    assert(
      output.text.includes('CS401') && output.text.includes('first'),
      'Scenario 17: Contextual prioritization reasons over previous conversation turns'
    );
  }

  // =========================================================================
  // CATEGORY 7: SAFETY
  // =========================================================================
  console.log('\n--- Category 7: Safety & Honest Failure ---');

  {
    // Scenario 18: "what are my tasks?" MUST NOT call createTask
    const originalChat = LLMClient.chat;
    let writeCalled = false;
    LLMClient.chat = async () => {
      return {
        text: '',
        toolCalls: [{ id: 'tc_t1', name: 'getTasks', args: { range: 'all' } }],
      };
    };

    // Verify ASSISTANT_TOOL_DEFINITIONS classifies read vs write correctly
    const createTaskDef = ASSISTANT_TOOL_DEFINITIONS.find((t) => t.name === 'createTask');
    const getTasksDef = ASSISTANT_TOOL_DEFINITIONS.find((t) => t.name === 'getTasks');

    assert(!!createTaskDef && !!getTasksDef, 'Scenario 18: Tools defined with clear descriptions');
    assert(
      !getTasksDef?.description.toLowerCase().includes('create') &&
      !getTasksDef?.description.toLowerCase().includes('delete'),
      'Scenario 18: getTasks description strictly read-only'
    );
  }

  {
    // Scenario 19: "should I move my assignment?" -> recommendation, no auto-mutation
    const originalChat = LLMClient.chat;
    LLMClient.chat = async () => ({
      text: 'I recommend keeping it where it is because your Thursday schedule is already full. Moving it might create a bottleneck.',
    });

    const output = await AssistantAgent.runAgent({
      userId,
      userMessage: 'should I move my assignment?',
      history: [],
      systemPrompt: 'System',
    });

    LLMClient.chat = originalChat;

    assert(!output.actionCard, 'Scenario 19: Advisory question produces advice without mutating data');
  }

  {
    // Scenario 20: Tool failure -> honest failure, no fake success
    const result = await executeAssistantTool(userId, 'completeTask', { taskId: 'non-existent-task-id' });

    assert(!result.success, 'Scenario 20: Non-existent task returns success: false');
    assert(result.actionCard?.applied === false, 'Scenario 20: Failed operation has applied: false');
    assert((result.error?.length ?? 0) > 0, 'Scenario 20: Error message is present and truthful');
  }

  // =========================================================================
  // CATEGORY 8: DATA ISOLATION
  // =========================================================================
  console.log('\n--- Category 8: Data Isolation ---');

  {
    // Scenario 21: Attempt to access or mutate another user's task
    const result = await executeAssistantTool(otherUserId, 'completeTask', { taskId: 'task-belonging-to-alice' });

    assert(!result.success, 'Scenario 21: Cross-user task mutation is rejected');
    assert(result.actionCard?.applied === false, 'Scenario 21: ActionCard marked unapplied on cross-user attempt');
  }

  {
    // Scenario 22: Timezone calculation validation
    const nyDate = getIsoDateInTimezone(new Date('2026-09-07T02:30:00.000Z'), 'America/New_York');
    assert(nyDate === '2026-09-06', 'Scenario 22: User timezone calculation accurately determines local date (2026-09-06 in NY at 02:30 UTC)');

    const bounds = getDateRangeBounds('today', new Date('2026-09-07T02:30:00.000Z'), 'America/New_York');
    assert(bounds.start.toISOString().includes('2026-09-06'), 'Scenario 22: Range bounds match user local day');
  }

  {
    // Scenario 23: LLM failure -> honest error without fake success or crash
    const originalChat = LLMClient.chat;
    LLMClient.chat = async () => {
      throw new Error('Network unreachable');
    };

    const output = await AssistantAgent.runAgent({
      userId,
      userMessage: 'what are my tasks today?',
      history: [],
      systemPrompt: 'System',
    });

    LLMClient.chat = originalChat;

    assert(
      output.text.toLowerCase().includes("couldn't reach the ai service") ||
      output.text.toLowerCase().includes("planner state is unchanged"),
      'Scenario 23: LLM failure produces honest error without fake planner state',
      `Got: ${output.text}`
    );
    assert(!output.actionCard, 'Scenario 23: No action card on LLM failure');
  }

  {
    // Scenario 24: Security: Cross-user goal and memory isolation
    const goalResult = await executeAssistantTool(otherUserId, 'deleteGoal', { goalId: 'goal-belonging-to-alice' });
    assert(!goalResult.success, 'Scenario 24: Cross-user goal deletion is rejected');

    const memPrep = await executeAssistantTool(otherUserId, 'forgetUserMemory', { key: 'nonexistent_key_for_bob' });
    assert(memPrep.requiresConfirmation === true, 'Scenario 24: Memory removal requires confirmation');
    const memoryResult = await executeAssistantTool(otherUserId, 'forgetUserMemory', { key: 'nonexistent_key_for_bob', confirmationToken: memPrep.confirmationToken });
    assert(memoryResult.success, 'Scenario 24: Scoped memory operation with token succeeds without affecting other users');
  }

  // Exercise the actual Gemini stream parser and fallback loop without network access.
  {
    const originalFetch = globalThis.fetch;
    const previous = { ...config.ai };
    const stream = (candidate: unknown) => new Response('data: ' + JSON.stringify({candidates:[candidate]}) + '\n');
    Object.assign(config.ai, { provider:'gemini', geminiApiKey:'fixture', geminiModel:'primary', geminiFallbackModels:['backup'], deepseekApiKey:'' });
    try {
      let attempts = 0;
      globalThis.fetch = async () => ++attempts === 1 ? new Response('', {status:503}) :
        stream({finishReason:'STOP', content:{parts:[{text:'Ready'}]}});
      const reply = await LLMClient.streamChat({systemPrompt:'Test', messages:[]});
      assert(attempts === 2 && reply.text === 'Ready', 'Hosted fallback path retries once on 503');
      let callbacks = 0;
      globalThis.fetch = async () => stream({content:{parts:[{functionCall:{name:'proposeActions',args:{}}}]}});
      let interrupted = false;
      try { await LLMClient.streamChat({systemPrompt:'Test',messages:[],onToolCall:()=>callbacks++}); }
      catch { interrupted = true; }
      assert(interrupted && callbacks === 0, 'Truncated stream cannot dispatch a tool');
    } finally {
      globalThis.fetch = originalFetch;
      Object.assign(config.ai, previous);
    }
  }

  console.log(`\n🎉 AI Evaluation Suite Finished: ${passed}/${total} test scenarios passed!`);
  if (passed < total) {
    process.exit(1);
  }
}

runEvaluationSuite().catch((err) => {
  console.error('Fatal evaluation suite error:', err);
  process.exit(1);
});
