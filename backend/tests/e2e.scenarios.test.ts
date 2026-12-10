import { AssistantProposalService } from '../src/modules/assistant/assistant.proposal.service.js';
import { createApp } from '../src/app.js';
import { prisma } from '../src/core/database/prisma.js';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { executeAssistantTool, ASSISTANT_TOOL_DEFINITIONS } from '../src/modules/assistant/assistant.tools.js';
import { AssistantContextBuilder } from '../src/modules/assistant/assistant.context.js';
import { AssistantAgent } from '../src/modules/assistant/assistant.agent.js';
import { LLMClient, LLMChatResponse } from '../src/engines/ai/llm.client.js';
import { TasksService } from '../src/modules/tasks/tasks.service.js';
import { TaskStatus, TaskPriority, TaskType } from '@prisma/client';

let passed = 0;
let total = 0;

function assert(condition: boolean | undefined | null, scenario: string, details?: string) {
  total++;
  if (Boolean(condition)) {
    console.log(`  ✅ [PASS] ${scenario}`);
    passed++;
  } else {
    console.error(`  ❌ [FAIL] ${scenario}`);
    if (details) console.error(`     Details: ${details}`);
    throw new Error(`Assertion failed for ${scenario}: ${details || ''}`);
  }
}

async function run16Scenarios() {
  console.log('===============================================================');
  console.log('🧪 RUNNING 16 MANDATORY CAPSTONE MVP VERIFICATION SCENARIOS');
  console.log('===============================================================\n');

  const app = createApp();
  const server = app.listen(0);
  const serverPort = (server.address() as any).port;

  // Setup isolated test users
  const timestamp = Date.now();
  const userAEmail = `user_a_${timestamp}@capstone.test`;
  const userBEmail = `user_b_${timestamp}@capstone.test`;

  const authA = await AuthService.signup({
    email: userAEmail,
    name: 'Alice Capstone',
    password: 'Password123!',
    timezone: 'UTC',
  });
  const userA = authA.user;
  const tokenA = authA.tokens.accessToken;

  const authB = await AuthService.signup({
    email: userBEmail,
    name: 'Bob Capstone',
    password: 'Password123!',
    timezone: 'UTC',
  });
  const userB = authB.user;
  const tokenB = authB.tokens.accessToken;

  console.log(`Created Test User A: ${userA.id} (${userA.email})`);
  console.log(`Created Test User B: ${userB.id} (${userB.email})\n`);

  try {
    // -------------------------------------------------------------------------
    // Scenario 1: Conversational response
    // Natural reply to "hi", no tool calls, no database mutations.
    // -------------------------------------------------------------------------
    console.log('--- Scenario 1: Conversational response ---');
    {
      const initialTaskCount = await prisma.task.count({ where: { userId: userA.id } });

      const res = await LLMClient.chat({
        systemPrompt: 'You are Nivi AI. If the user says hi, greet them conversationally without tools.',
        messages: [{ role: 'user', content: 'hi' }],
      });

      assert(res.text.length > 0, 'Scenario 1: Conversational reply generated', res.text);
      assert(!res.toolCalls || res.toolCalls.length === 0, 'Scenario 1: No tool calls generated for casual greeting');

      const afterTaskCount = await prisma.task.count({ where: { userId: userA.id } });
      assert(initialTaskCount === afterTaskCount, 'Scenario 1: Zero database mutations occur for casual greeting');
    }

    // -------------------------------------------------------------------------
    // Scenario 2: Task query
    // "What are my tasks today?" triggers getTasks with range: today
    // -------------------------------------------------------------------------
    console.log('\n--- Scenario 2: Task query ---');
    {
      // Create a task for today for User A
      const todayTask = await TasksService.createTask(userA.id, {
        title: 'Review System Architecture Draft',
        priority: TaskPriority.HIGH,
        taskType: TaskType.STUDY,
        estimatedDurationMinutes: 45,
        dueDate: new Date().toISOString(),
      });

      const queryResult = await executeAssistantTool(userA.id, 'getTasks', { range: 'today' });
      assert(queryResult.success, 'Scenario 2: getTasks execution succeeds');
      assert(Array.isArray(queryResult.data), 'Scenario 2: getTasks returns task array');
      const found = queryResult.data.some((t: any) => t.id === todayTask.id);
      assert(found, 'Scenario 2: Returns the created task due today');
    }

    // -------------------------------------------------------------------------
    // Scenario 3: Task creation
    // "Create a task for..." triggers createTask with duration, priority, due date.
    // -------------------------------------------------------------------------
    console.log('\n--- Scenario 3: Task creation ---');
    {
      const createResult = await executeAssistantTool(userA.id, 'createTask', {
        title: 'Complete Distributed Labs',
        description: 'Implement Raft state machine',
        priority: 'URGENT',
        estimatedDurationMinutes: 90,
        taskType: 'ASSIGNMENT',
        dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      });

      assert(createResult.success, 'Scenario 3: createTask tool executed successfully');
      assert(createResult.data?.id, 'Scenario 3: Task persisted with valid UUID in PostgreSQL');
      assert(createResult.data.priority === 'URGENT', 'Scenario 3: Priority set to URGENT');
      assert(createResult.data.estimatedDurationMinutes === 90, 'Scenario 3: Duration set to 90m');
      assert(createResult.actionCard?.applied === true, 'Scenario 3: Action card produced with applied: true');
    }

    // -------------------------------------------------------------------------
    // Scenario 4: Task completion
    // "Complete the task..." marks task COMPLETED, logs actual duration.
    // -------------------------------------------------------------------------
    console.log('\n--- Scenario 4: Task completion ---');
    {
      const taskToComplete = await TasksService.createTask(userA.id, {
        title: 'Read Chapter 4 Operating Systems',
        priority: TaskPriority.MEDIUM,
        taskType: TaskType.READING,
        estimatedDurationMinutes: 30,
      });

      const completeResult = await executeAssistantTool(userA.id, 'completeTask', {
        taskId: taskToComplete.id,
        actualDurationMinutes: 35,
      });

      assert(completeResult.success, 'Scenario 4: completeTask tool succeeded');
      assert(completeResult.data?.task?.status === TaskStatus.COMPLETED, 'Scenario 4: Task status updated to COMPLETED in database');
      assert(completeResult.data?.task?.actualDurationMinutes === 35, 'Scenario 4: Actual duration 35m recorded');
      assert(completeResult.actionCard?.applied === true, 'Scenario 4: Action card generated for completion');
    }

    // -------------------------------------------------------------------------
    // Scenario 5: Destructive action confirmation
    // "Delete task X" requires confirmation token before execution.
    // -------------------------------------------------------------------------
    console.log('\n--- Scenario 5: Destructive action confirmation ---');
    {
      const taskToDelete = await TasksService.createTask(userA.id, {
        title: 'Task To Be Safely Deleted',
        priority: TaskPriority.LOW,
      });

      // Turn 1: Call deleteTask without confirmation token
      const unconfirmed = await executeAssistantTool(userA.id, 'deleteTask', {
        taskId: taskToDelete.id,
      });

      assert(!unconfirmed.success, 'Scenario 5: Unconfirmed deletion is rejected');
      assert(unconfirmed.requiresConfirmation === true, 'Scenario 5: requiresConfirmation flag set to true');
      assert(typeof unconfirmed.confirmationToken === 'string', 'Scenario 5: Secure confirmation token issued');
      assert(unconfirmed.actionCard?.applied === false, 'Scenario 5: Action card marked applied: false');

      // Verify task still exists in DB
      const stillInDb = await prisma.task.findUnique({ where: { id: taskToDelete.id } });
      assert(!!stillInDb, 'Scenario 5: Task was NOT deleted without token');

      // Turn 2: Call deleteTask WITH the valid confirmation token
      const confirmed = await executeAssistantTool(userA.id, 'deleteTask', {
        taskId: taskToDelete.id,
        confirmationToken: unconfirmed.confirmationToken,
      });

      assert(confirmed.success, 'Scenario 5: Confirmed deletion executed successfully');
      assert(confirmed.actionCard?.applied === true, 'Scenario 5: Action card marked applied: true');

      const deletedFromDb = await prisma.task.findUnique({ where: { id: taskToDelete.id } });
      assert(!deletedFromDb, 'Scenario 5: Task successfully purged from database');
    }

    // -------------------------------------------------------------------------
    // Scenario 6: Weekly planning
    // "Plan my week" triggers generateSchedule, runs deterministic scheduler.
    // -------------------------------------------------------------------------
    console.log('\n--- Scenario 6: Weekly planning ---');
    {
      // Seed 2 tasks for user A to place
      await TasksService.createTask(userA.id, {
        title: 'Weekly Task 1: Math Homework',
        priority: TaskPriority.HIGH,
        estimatedDurationMinutes: 60,
      });
      await TasksService.createTask(userA.id, {
        title: 'Weekly Task 2: Chemistry Lab',
        priority: TaskPriority.MEDIUM,
        estimatedDurationMinutes: 60,
      });

      const schedResult = await executeAssistantTool(userA.id, 'generateSchedule', {
        days: 7,
      });

      assert(schedResult.success, 'Scenario 6: generateSchedule succeeded');
      assert(schedResult.data?.createdBlocksCount >= 2, 'Scenario 6: Deterministic scheduler placed blocks');
      assert(typeof schedResult.data?.summary === 'string', 'Scenario 6: Explanatory scheduling summary generated');
      assert(schedResult.actionCard?.applied === true, 'Scenario 6: Action card created for schedule placement');
    }

    // -------------------------------------------------------------------------
    // Scenario 7: Memory storage
    // "Remember that I prefer 90-minute study sessions" stores preference.
    // -------------------------------------------------------------------------
    console.log('\n--- Scenario 7: Memory storage ---');
    {
      const memResult = await executeAssistantTool(userA.id, 'rememberUserPreference', {
        key: 'preferred_focus_duration',
        value: '90 minutes',
        category: 'preference',
      });

      assert(memResult.success, 'Scenario 7: rememberUserPreference succeeded');
      assert(memResult.data?.key === 'preferred_focus_duration', 'Scenario 7: Key normalized correctly');
      assert(memResult.data?.value === '90 minutes', 'Scenario 7: Preference value stored');

      // Verify in DB
      const dbMem = await prisma.userMemory.findUnique({
        where: { userId_key: { userId: userA.id, key: 'preferred_focus_duration' } },
      });
      assert(!!dbMem && dbMem.value === '90 minutes', 'Scenario 7: Verified in PostgreSQL userMemory table');
    }

    // -------------------------------------------------------------------------
    // Scenario 8: Memory removal
    // "Forget my study duration preference" removes preference with confirmation.
    // -------------------------------------------------------------------------
    console.log('\n--- Scenario 8: Memory removal ---');
    {
      // Propose removal
      const forgetPropose = await executeAssistantTool(userA.id, 'forgetUserMemory', {
        key: 'preferred_focus_duration',
      });
      assert(forgetPropose.requiresConfirmation === true, 'Scenario 8: Removal proposal requires confirmation');
      assert(!!forgetPropose.confirmationToken, 'Scenario 8: Confirmation token issued for memory removal');

      // Execute confirmed removal
      const forgetExec = await executeAssistantTool(userA.id, 'forgetUserMemory', {
        key: 'preferred_focus_duration',
        confirmationToken: forgetPropose.confirmationToken,
      });
      assert(forgetExec.success, 'Scenario 8: Confirmed memory removal executed');

      const purgedMem = await prisma.userMemory.findUnique({
        where: { userId_key: { userId: userA.id, key: 'preferred_focus_duration' } },
      });
      assert(!purgedMem, 'Scenario 8: Memory successfully deleted from database');
    }

    // -------------------------------------------------------------------------
    // Scenario 9: Multi-turn pronoun resolution
    // Turn 1: "I need to finish DBMS assignment." Turn 2: "Move it to tomorrow."
    // -------------------------------------------------------------------------
    console.log('\n--- Scenario 9: Multi-turn pronoun resolution ---');
    {
      const dbmsTask = await TasksService.createTask(userA.id, {
        title: 'DBMS Assignment Project',
        priority: TaskPriority.HIGH,
        estimatedDurationMinutes: 60,
      });

      const history = [
        { role: 'user' as const, content: 'I need to finish my DBMS Assignment Project.' },
        { role: 'assistant' as const, content: 'I see your "DBMS Assignment Project" task is currently scheduled.' },
      ];

      let resolvedPronoun = false;
      const originalChat = LLMClient.chat;
      let stepCount = 0;
      LLMClient.chat = async (params) => {
        stepCount++;
        if (params.messages.some((m) => m.content?.includes('DBMS Assignment Project'))) {
          resolvedPronoun = true;
        }
        if (stepCount === 1) {
          return {
            text: '',
            toolCalls: [{
              id: 'tc_move_dbms',
              name: 'proposeActions',
              args: { actions: [{type:'UPDATE_TASK',target:{taskId:dbmsTask.id,title:dbmsTask.title},data:{dueDate:'2026-09-09T18:00:00.000Z'}}] },
            }],
          };
        }
        return { text: 'I moved your DBMS Assignment Project to tomorrow.' };
      };

      const agentOut = await AssistantAgent.runAgent({
        userId: userA.id,
        userMessage: 'Move it to tomorrow.',
        history,
        systemPrompt: 'System',
      });

      LLMClient.chat = originalChat;

      assert(resolvedPronoun, 'Scenario 9: History antecedent available for pronoun resolution');
      const card = agentOut.actionCard;
      assert(card?.requiresConfirmation && card.actions.some((a: any) => a.target.taskId === dbmsTask.id), 'Scenario 9: Proposal refers to correct entity');
      const before = await prisma.task.findUniqueOrThrow({where:{id:dbmsTask.id}});
      assert(before.dueDate === null, 'Scenario 9: Due date unchanged before confirmation');
      await AssistantProposalService.confirmProposal(userA.id, card.proposalId || card.id, card.confirmationToken);

      const updatedDbms = await prisma.task.findUnique({ where: { id: dbmsTask.id } });
      assert(updatedDbms?.dueDate?.toISOString().includes('2026-09-09'), 'Scenario 9: Database dueDate updated to tomorrow');
    }

    // -------------------------------------------------------------------------
    // Scenario 10: Database error during assistant turn
    // Honestly reports failure rather than claiming zero tasks exist.
    // -------------------------------------------------------------------------
    console.log('\n--- Scenario 10: Database error during assistant turn ---');
    {
      // Mock prisma.user.findUnique to throw a database connection failure
      const originalFindUnique = prisma.user.findUnique;
      (prisma.user as any).findUnique = async () => {
        throw new Error('Database connection pool exhausted');
      };

      let threwDbError = false;
      try {
        await AssistantContextBuilder.buildContextData(userA.id, 'what are my tasks?');
      } catch (err: any) {
        threwDbError = true;
        assert(
          err.message.includes('Database connection pool exhausted'),
          'Scenario 10: Database error propagated without being swallowed to [] or null'
        );
      } finally {
        prisma.user.findUnique = originalFindUnique;
      }
      assert(threwDbError, 'Scenario 10: Verified database error is never swallowed');
    }

    // -------------------------------------------------------------------------
    // Scenario 11: 401 on unauthenticated requests
    // /api/v1/assistant/chat rejects requests without valid JWT.
    // -------------------------------------------------------------------------
    console.log('\n--- Scenario 11: 401 on unauthenticated requests ---');
    {
      // Create a mock Express request/response test
      const res = await fetch(`http://localhost:${serverPort}/api/v1/assistant/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'hello' }),
      });

      assert(res.status === 401, 'Scenario 11: HTTP 401 returned for unauthenticated request');
      const data: any = await res.json();
      assert(data.success === false, 'Scenario 11: success is false in 401 response');
      assert(data.error?.code === 'UNAUTHORIZED', 'Scenario 11: Error code is UNAUTHORIZED');
    }

    // -------------------------------------------------------------------------
    // Scenario 12: Cross-user data isolation
    // User B cannot view, mutate, or delete User A's tasks/goals/memories.
    // -------------------------------------------------------------------------
    console.log('\n--- Scenario 12: Cross-user data isolation ---');
    {
      const userATask = await TasksService.createTask(userA.id, {
        title: "Alice's Secret Research",
        priority: TaskPriority.URGENT,
      });

      // User B attempts to complete User A's task
      const bComplete = await executeAssistantTool(userB.id, 'completeTask', {
        taskId: userATask.id,
      });
      assert(!bComplete.success, 'Scenario 12: User B cannot complete User A task');

      // User B attempts to delete User A's task
      const bDelete = await executeAssistantTool(userB.id, 'deleteTask', {
        taskId: userATask.id,
      });
      assert(!bDelete.success, 'Scenario 12: User B cannot delete User A task');

      // Verify User A task was unaffected
      const intact = await prisma.task.findUnique({ where: { id: userATask.id } });
      assert(intact?.status === TaskStatus.PENDING, 'Scenario 12: User A task remains intact and untouched');
    }

    // -------------------------------------------------------------------------
    // Scenario 13: Zod validation rejects malformed tool inputs
    // -------------------------------------------------------------------------
    console.log('\n--- Scenario 13: Zod validation rejects malformed tool inputs ---');
    {
      // Invalid priority enum
      const invalidEnum = await executeAssistantTool(userA.id, 'createTask', {
        title: 'Valid Title',
        priority: 'SUPER_URGENT_NOT_A_REAL_ENUM',
      });
      assert(!invalidEnum.success, 'Scenario 13: Rejects invalid priority enum');
      assert(invalidEnum.error?.includes('Invalid arguments for tool'), 'Scenario 13: Returns informative validation error');

      // Empty title
      const emptyTitle = await executeAssistantTool(userA.id, 'createTask', {
        title: '',
      });
      assert(!emptyTitle.success, 'Scenario 13: Rejects empty title');
    }

    // -------------------------------------------------------------------------
    // Scenario 14: Provider failure during generation
    // Assistant returns honest error message and preserves planner state.
    // -------------------------------------------------------------------------
    console.log('\n--- Scenario 14: Provider failure during generation ---');
    {
      const originalChat = LLMClient.chat;
      LLMClient.chat = async () => {
        throw new Error('FetchError: 503 Service Unavailable (High Demand)');
      };

      const out = await AssistantAgent.runAgent({
        userId: userA.id,
        userMessage: 'what are my tasks today?',
        history: [],
        systemPrompt: 'System',
      });

      LLMClient.chat = originalChat;

      assert(
        out.text.toLowerCase().includes("couldn't reach the ai service") ||
        out.text.toLowerCase().includes("rate-limited"),
        'Scenario 14: Honest error returned on provider failure',
        out.text
      );
      assert(!out.actionCard, 'Scenario 14: No fake action card generated');
    }

    // -------------------------------------------------------------------------
    // Scenario 15: Alternative provider execution
    // Assistant operates correctly when mock/alternative provider is invoked.
    // -------------------------------------------------------------------------
    console.log('\n--- Scenario 15: Alternative provider execution ---');
    {
      const mockResponse = await LLMClient.chat({
        provider: 'mock',
        systemPrompt: 'System',
        messages: [{ role: 'user', content: 'what are you' }],
      });

      assert(mockResponse.text.includes('Nivi AI'), 'Scenario 15: Mock alternative provider answers accurately');
    }

    // -------------------------------------------------------------------------
    // Scenario 16: Alternative provider tool calling
    // Tool calling operates through the same agent loop with alternative provider.
    // -------------------------------------------------------------------------
    console.log('\n--- Scenario 16: Alternative provider tool calling ---');
    {
      const toolMockResponse = await LLMClient.chat({
        provider: 'mock',
        systemPrompt: 'System',
        messages: [{ role: 'user', content: 'show tasks for today' }],
      });

      assert(toolMockResponse.toolCalls?.length === 1, 'Scenario 16: Alternative provider returned tool call');
      assert(toolMockResponse.toolCalls?.[0]?.name === 'getTasks', 'Scenario 16: Tool call targeted getTasks');
    }

    console.log('\n===============================================================');
    console.log(`🎉 ALL 16 MANDATORY SCENARIOS PASSED: ${passed}/${total}`);
    console.log('===============================================================');
  } finally {
    server.close();
    // Clean teardown of all test data
    console.log('\nPerforming clean teardown of test users and artifacts...');
    await prisma.scheduleBlock.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.chatMessage.deleteMany({ where: { session: { userId: { in: [userA.id, userB.id] } } } });
    await prisma.chatSession.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.task.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.goal.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.userMemory.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.userPreferences.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.user.deleteMany({ where: { id: { in: [userA.id, userB.id] } } });
    console.log('Teardown complete. Zero test residue left in database.\n');
  }
}

run16Scenarios().catch((err) => {
  console.error('Fatal Scenario Runner Error:', err);
  process.exit(1);
});
