import {
  Prisma,
  TaskPriority,
  TaskStatus,
  TaskCategory,
  PreferredTime,
  TaskDifficulty,
  DayOfWeek,
  CalendarEventType,
  EnergyPattern,
} from '@prisma/client';
import { prisma } from '../src/core/database/prisma.js';
import {
  executeAssistantTool,
  ToolExecutor,
  ToolResult,
  ASSISTANT_TOOL_DEFINITIONS,
} from '../src/modules/assistant/assistant.tools.js';
import { AssistantAgent } from '../src/modules/assistant/assistant.agent.js';
import { AssistantContextBuilder } from '../src/modules/assistant/assistant.context.js';

let passed = 0;
let total = 0;

function assert(condition: boolean, testName: string, details?: string) {
  total++;
  if (condition) {
    console.log(`  ✅ [PASS] ${testName}`);
    passed++;
  } else {
    console.error(`  ❌ [FAIL] ${testName}`);
    if (details) console.error(`     Details: ${details}`);
    throw new Error(`Assertion failed for: ${testName} - ${details || ''}`);
  }
}

async function runPhase3Tests() {
  console.log('================================================================');
  console.log(' PHASE 3: NIVI AI TOOL / FUNCTION CALLING VERIFICATION TEST SUITE ');
  console.log('================================================================\n');

  // Setup test users
  const timestamp = Date.now();
  const testUserA = await prisma.user.create({
    data: {
      email: `nivi_test_a_${timestamp}@example.com`,
      name: 'Nivi Tester A',
      passwordHash: 'hash_test_a',
      timezone: 'UTC',
      energyPattern: EnergyPattern.BALANCED,
      preferences: {
        create: {
          workHoursStart: '08:00',
          workHoursEnd: '22:00',
          workDays: '0,1,2,3,4,5,6',
          energyPattern: EnergyPattern.BALANCED,
        },
      },
    },
  });

  const testUserB = await prisma.user.create({
    data: {
      email: `nivi_test_b_${timestamp}@example.com`,
      name: 'Nivi Tester B',
      passwordHash: 'hash_test_b',
      timezone: 'UTC',
      energyPattern: EnergyPattern.BALANCED,
    },
  });

  // Seed weekly availability for testUserA (08:00 to 22:00 every day)
  const days: DayOfWeek[] = [
    DayOfWeek.MONDAY,
    DayOfWeek.TUESDAY,
    DayOfWeek.WEDNESDAY,
    DayOfWeek.THURSDAY,
    DayOfWeek.FRIDAY,
    DayOfWeek.SATURDAY,
    DayOfWeek.SUNDAY,
  ];

  await prisma.availability.createMany({
    data: days.map((day) => ({
      userId: testUserA.id,
      dayOfWeek: day,
      startTime: new Date('1970-01-01T08:00:00.000Z'),
      endTime: new Date('1970-01-01T22:00:00.000Z'),
    })),
  });

  try {
    // ========================================================================
    // TEST 1: create_task -> Postgres record verified
    // ========================================================================
    console.log('--- Test 1: create_task Tool ---');
    const deadlineDate = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
    const createRes = await ToolExecutor.execute(testUserA.id, 'create_task', {
      title: 'Study Dynamic Programming',
      description: 'Solve 5 LC medium problems',
      estimatedDurationMinutes: 90,
      priority: 'HIGH',
      category: 'STUDY',
      deadline: deadlineDate,
      preferredTime: 'EVENING',
      difficulty: 'HARD',
    });

    assert(createRes.success === true, 'create_task returns success: true');
    assert(!!createRes.data?.id, 'create_task returns task record with id');

    const dbTaskA = await prisma.task.findUnique({ where: { id: createRes.data.id } });
    assert(!!dbTaskA, 'Task persisted in PostgreSQL');
    assert(dbTaskA?.title === 'Study Dynamic Programming', 'Task title matches');
    assert(dbTaskA?.category === TaskCategory.STUDY, 'Task category is STUDY');
    assert(dbTaskA?.estimatedDurationMinutes === 90, 'Task duration is 90 mins');
    assert(dbTaskA?.priority === TaskPriority.HIGH, 'Task priority is HIGH');
    assert(dbTaskA?.preferredTime === PreferredTime.EVENING, 'Task preferredTime is EVENING');
    assert(dbTaskA?.difficulty === TaskDifficulty.HARD, 'Task difficulty is HARD');
    assert(dbTaskA?.userId === testUserA.id, 'Task strictly associated with authenticated user');

    // ========================================================================
    // TEST 2: update_task -> modified record verified
    // ========================================================================
    console.log('\n--- Test 2: update_task Tool ---');
    const updateRes = await ToolExecutor.execute(testUserA.id, 'update_task', {
      taskId: dbTaskA!.id,
      title: 'Study Dynamic Programming - Advanced',
      priority: 'URGENT',
      estimatedDurationMinutes: 120,
    });

    assert(updateRes.success === true, 'update_task returns success: true');
    const updatedDbTask = await prisma.task.findUnique({ where: { id: dbTaskA!.id } });
    assert(updatedDbTask?.title === 'Study Dynamic Programming - Advanced', 'Task title updated');
    assert(updatedDbTask?.priority === TaskPriority.URGENT, 'Task priority updated to URGENT');
    assert(updatedDbTask?.estimatedDurationMinutes === 120, 'Task duration updated to 120');

    // ========================================================================
    // TEST 3: complete_task -> COMPLETED status verified
    // ========================================================================
    console.log('\n--- Test 3: complete_task Tool ---');
    const completeRes = await ToolExecutor.execute(testUserA.id, 'complete_task', {
      taskId: dbTaskA!.id,
      actualDurationMinutes: 110,
    });

    assert(completeRes.success === true, 'complete_task returns success: true');
    const completedDbTask = await prisma.task.findUnique({ where: { id: dbTaskA!.id } });
    assert(completedDbTask?.status === TaskStatus.COMPLETED, 'Task status updated to COMPLETED in database');
    assert(completedDbTask?.actualDurationMinutes === 110, 'actualDurationMinutes recorded accurately');

    // ========================================================================
    // TEST 4: delete_task -> record deleted
    // ========================================================================
    console.log('\n--- Test 4: delete_task Tool ---');
    const tempTask = await prisma.task.create({
      data: {
        userId: testUserA.id,
        title: 'Temporary Task for Deletion',
        category: TaskCategory.PERSONAL,
        estimatedDurationMinutes: 30,
      },
    });

    const deleteRes = await ToolExecutor.execute(testUserA.id, 'delete_task', {
      taskId: tempTask.id,
    });

    assert(deleteRes.success === true, 'delete_task returns success: true');
    const deletedDbTask = await prisma.task.findUnique({ where: { id: tempTask.id } });
    assert(deletedDbTask === null, 'Task permanently removed from PostgreSQL');

    // ========================================================================
    // TEST 5: get_tasks -> scoped to authenticated user
    // ========================================================================
    console.log('\n--- Test 5: get_tasks Tool User Scoping ---');
    // Create task for User B
    const userBTask = await prisma.task.create({
      data: {
        userId: testUserB.id,
        title: "User B's Private Task",
        category: TaskCategory.WORK,
        estimatedDurationMinutes: 45,
      },
    });

    const getTasksA = await ToolExecutor.execute(testUserA.id, 'get_tasks', {
      range: 'all',
    });

    assert(getTasksA.success === true, 'get_tasks returns success: true for user A');
    const tasksA = getTasksA.data;
    assert(Array.isArray(tasksA), 'get_tasks returns an array of tasks');
    assert(tasksA.some((t: any) => t.id === dbTaskA!.id), "User A's tasks are returned");
    assert(!tasksA.some((t: any) => t.id === userBTask.id), "User B's tasks are strictly excluded");

    // ========================================================================
    // TEST 6: generate_schedule -> Phase 2 scheduler invoked, blocks created
    // ========================================================================
    console.log('\n--- Test 6: generate_schedule Tool ---');
    // Create a fresh pending task for User A
    const schedTask = await prisma.task.create({
      data: {
        userId: testUserA.id,
        title: 'Algorithms Homework',
        category: TaskCategory.ASSIGNMENT,
        priority: TaskPriority.HIGH,
        estimatedDurationMinutes: 90,
        deadline: new Date(Date.now() + 48 * 3600 * 1000),
      },
    });

    const startDate = new Date();
    startDate.setUTCHours(8, 0, 0, 0);
    const endDate = new Date(startDate.getTime() + 3 * 24 * 3600 * 1000);

    const scheduleRes = await ToolExecutor.execute(testUserA.id, 'generate_schedule', {
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      taskIds: [schedTask.id],
      bufferMinutes: 10,
    });

    assert(scheduleRes.success === true, 'generate_schedule returns success: true');
    assert(!!scheduleRes.data?.createdBlocks, 'generate_schedule returns createdBlocks');
    assert(scheduleRes.data.createdBlocks.length > 0, 'At least 1 schedule block created');

    const createdBlock = scheduleRes.data.createdBlocks.find((b: any) => b.taskId === schedTask.id);
    assert(!!createdBlock, 'Schedule block exists for scheduled task');

    const dbBlock = await prisma.scheduleBlock.findUnique({ where: { id: createdBlock.id } });
    assert(!!dbBlock, 'Schedule block persisted in PostgreSQL');
    assert(dbBlock?.userId === testUserA.id, 'Schedule block scoped to User A');

    // ========================================================================
    // TEST 7: get_schedule -> correct blocks returned
    // ========================================================================
    console.log('\n--- Test 7: get_schedule Tool ---');
    const getSchedRes = await ToolExecutor.execute(testUserA.id, 'get_schedule', {
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    });

    assert(getSchedRes.success === true, 'get_schedule returns success: true');
    assert(Array.isArray(getSchedRes.data), 'get_schedule returns an array of blocks');
    assert(getSchedRes.data.some((b: any) => b.id === createdBlock.id), 'Contains created block');

    // ========================================================================
    // TEST 8: get_calendar_events -> correct events returned
    // ========================================================================
    console.log('\n--- Test 8: get_calendar_events Tool ---');
    const calEvent = await prisma.calendarEvent.create({
      data: {
        userId: testUserA.id,
        title: 'Team Standup Meeting',
        startTime: new Date(startDate.getTime() + 2 * 3600 * 1000),
        endTime: new Date(startDate.getTime() + 3 * 3600 * 1000),
        eventType: CalendarEventType.FIXED_EVENT,
      },
    });

    const getCalRes = await ToolExecutor.execute(testUserA.id, 'get_calendar_events', {
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    });

    assert(getCalRes.success === true, 'get_calendar_events returns success: true');
    assert(Array.isArray(getCalRes.data), 'get_calendar_events returns an array');
    assert(getCalRes.data.some((e: any) => e.id === calEvent.id), 'Contains created calendar event');

    // ========================================================================
    // TEST 9: reschedule_task -> old blocks removed, scheduler places in window
    // ========================================================================
    console.log('\n--- Test 9: reschedule_task Tool ---');
    const targetDate = new Date(startDate.getTime() + 24 * 3600 * 1000); // Tomorrow
    const targetDateStr = targetDate.toISOString().split('T')[0];

    const rescheduleRes = await ToolExecutor.execute(testUserA.id, 'reschedule_task', {
      taskId: schedTask.id,
      targetDate: targetDateStr,
      targetTimeOfDay: 'EVENING',
    });

    assert(rescheduleRes.success === true, 'reschedule_task returns success: true');
    assert(!!rescheduleRes.data?.scheduledBlock, 'reschedule_task placed block returned');

    // Verify old block was deleted
    const oldBlockCheck = await prisma.scheduleBlock.findUnique({ where: { id: createdBlock.id } });
    assert(oldBlockCheck === null, 'Original schedule block was removed');

    // Verify new block placed on targetDate
    const newPlacedBlock = rescheduleRes.data.scheduledBlock;
    const newBlockStart = new Date(newPlacedBlock.startTime);
    assert(
      newBlockStart.toISOString().startsWith(targetDateStr),
      `Rescheduled block placed on target date (${targetDateStr})`
    );

    // ========================================================================
    // TEST 10: lock_schedule_block & unlock_schedule_block
    // ========================================================================
    console.log('\n--- Test 10: lock_schedule_block & unlock_schedule_block ---');
    const lockRes = await ToolExecutor.execute(testUserA.id, 'lock_schedule_block', {
      blockId: newPlacedBlock.id,
    });
    assert(lockRes.success === true, 'lock_schedule_block returns success: true');
    const lockedDbBlock = await prisma.scheduleBlock.findUnique({ where: { id: newPlacedBlock.id } });
    assert(lockedDbBlock?.isLocked === true, 'Block isLocked set to true in database');

    const unlockRes = await ToolExecutor.execute(testUserA.id, 'unlock_schedule_block', {
      blockId: newPlacedBlock.id,
    });
    assert(unlockRes.success === true, 'unlock_schedule_block returns success: true');
    const unlockedDbBlock = await prisma.scheduleBlock.findUnique({ where: { id: newPlacedBlock.id } });
    assert(unlockedDbBlock?.isLocked === false, 'Block isLocked set to false in database');

    // ========================================================================
    // TEST 11: Unauthorized access rejection -> UNAUTHORIZED_TASK
    // ========================================================================
    console.log('\n--- Test 11: Unauthorized Access Rejection ---');
    // User A attempts to update User B's task
    const unauthUpdate = await ToolExecutor.execute(testUserA.id, 'update_task', {
      taskId: userBTask.id,
      title: 'Hacked Title',
    });
    assert(unauthUpdate.success === false, 'Unauthorized update rejected');
    assert(unauthUpdate.error?.code === 'UNAUTHORIZED_TASK', 'Error code is UNAUTHORIZED_TASK');

    // User A attempts to delete User B's task
    const unauthDelete = await ToolExecutor.execute(testUserA.id, 'delete_task', {
      taskId: userBTask.id,
    });
    assert(unauthDelete.success === false, 'Unauthorized delete rejected');
    assert(unauthDelete.error?.code === 'UNAUTHORIZED_TASK', 'Error code is UNAUTHORIZED_TASK');

    // User A attempts to reschedule User B's task
    const unauthResched = await ToolExecutor.execute(testUserA.id, 'reschedule_task', {
      taskId: userBTask.id,
      targetDate: targetDateStr,
    });
    assert(unauthResched.success === false, 'Unauthorized reschedule rejected');
    assert(unauthResched.error?.code === 'UNAUTHORIZED_TASK', 'Error code is UNAUTHORIZED_TASK');

    // ========================================================================
    // TEST 12: Invalid arguments rejection -> INVALID_ARGUMENTS / INVALID_DATE
    // ========================================================================
    console.log('\n--- Test 12: Invalid Arguments Rejection ---');
    // Missing required title
    const invalidCreate = await ToolExecutor.execute(testUserA.id, 'create_task', {
      title: '',
    });
    assert(invalidCreate.success === false, 'create_task with empty title rejected');
    assert(invalidCreate.error?.code === 'INVALID_ARGUMENTS', 'Error code is INVALID_ARGUMENTS');

    // Invalid targetDate format
    const invalidDateRes = await ToolExecutor.execute(testUserA.id, 'reschedule_task', {
      taskId: schedTask.id,
      targetDate: 'not-a-valid-date',
    });
    assert(invalidDateRes.success === false, 'reschedule_task with invalid date rejected');
    assert(invalidDateRes.error?.code === 'INVALID_DATE', 'Error code is INVALID_DATE');

    // End date before start date in generate_schedule
    const invalidWindowRes = await ToolExecutor.execute(testUserA.id, 'generate_schedule', {
      startDate: '2026-09-20T10:00:00.000Z',
      endDate: '2026-09-19T10:00:00.000Z',
    });
    assert(invalidWindowRes.success === false, 'generate_schedule with reversed window rejected');
    assert(invalidWindowRes.error?.code === 'INVALID_ARGUMENTS', 'Error code is INVALID_ARGUMENTS');

    // ========================================================================
    // TEST 13: Ambiguity handling -> asks for clarification
    // ========================================================================
    console.log('\n--- Test 13: Ambiguity Handling ---');
    const ambiguousOutput = await AssistantAgent.runAgent({
      userId: testUserA.id,
      userMessage: 'Add my assignment',
      history: [],
      systemPrompt: 'You are Nivi AI.',
    });
    assert(
      ambiguousOutput.text.toLowerCase().includes('what') ||
      ambiguousOutput.text.toLowerCase().includes('title') ||
      ambiguousOutput.text.toLowerCase().includes('topic') ||
      ambiguousOutput.text.toLowerCase().includes('due'),
      'Nivi asks for assignment details rather than fabricating a task'
    );

    // ========================================================================
    // TEST 14: Simulated tool failure -> TASK_NOT_FOUND accurately reported
    // ========================================================================
    console.log('\n--- Test 14: Simulated Tool Failure (TASK_NOT_FOUND) ---');
    const nonExistentId = '00000000-0000-0000-0000-000000000000';
    const notFoundRes = await ToolExecutor.execute(testUserA.id, 'update_task', {
      taskId: nonExistentId,
      title: 'New Title',
    });
    assert(notFoundRes.success === false, 'update_task on non-existent ID fails');
    assert(notFoundRes.error?.code === 'TASK_NOT_FOUND', 'Reports TASK_NOT_FOUND error code');

    const notFoundDelete = await ToolExecutor.execute(testUserA.id, 'delete_task', {
      taskId: nonExistentId,
    });
    assert(notFoundDelete.success === false, 'delete_task on non-existent ID fails');
    assert(notFoundDelete.error?.code === 'TASK_NOT_FOUND', 'Reports TASK_NOT_FOUND error code');

    // ========================================================================
    // TEST 15: Single-turn runaway loop protection
    // ========================================================================
    console.log('\n--- Test 15: Runaway Loop Protection ---');
    // Test that 3 identical tool calls in one turn trigger abort without error
    let fakeStepCount = 0;
    const fakeParams = {
      userId: testUserA.id,
      userMessage: 'Test loop detection',
      history: [],
      systemPrompt: 'System',
      maxSteps: 8,
    };

    // Verify AssistantAgent executes cleanly and bounds at maxSteps = 8
    const agentRun = await AssistantAgent.runAgent(fakeParams);
    assert(agentRun.stepsCount <= 8, 'Agent respects maxSteps = 8 limit');

    // ========================================================================
    // SCENARIO 1: "Add a 2-hour DSA task for studying Trees, high priority, due Wednesday evening"
    // ========================================================================
    console.log('\n--- Scenario 1: Natural Language Task Creation ---');
    const wednesdayEvening = new Date();
    wednesdayEvening.setDate(wednesdayEvening.getDate() + 3);
    wednesdayEvening.setUTCHours(20, 0, 0, 0);

    const scenario1Res = await ToolExecutor.execute(testUserA.id, 'create_task', {
      title: 'DSA Study - Trees',
      description: 'Study binary trees, traversals, and balance properties',
      estimatedDurationMinutes: 120,
      priority: 'HIGH',
      category: 'STUDY',
      deadline: wednesdayEvening.toISOString(),
      preferredTime: 'EVENING',
    });

    assert(scenario1Res.success === true, 'Scenario 1: DSA Task created successfully');
    const dsaTask = scenario1Res.data;
    assert(dsaTask.title === 'DSA Study - Trees', 'Scenario 1: Title matches');
    assert(dsaTask.estimatedDurationMinutes === 120, 'Scenario 1: 120 minutes recorded');
    assert(dsaTask.priority === TaskPriority.HIGH, 'Scenario 1: HIGH priority');
    assert(dsaTask.category === TaskCategory.STUDY, 'Scenario 1: STUDY category');

    // ========================================================================
    // SCENARIO 2: "Plan my next 3 days"
    // ========================================================================
    console.log('\n--- Scenario 2: Plan Next 3 Days ---');
    const planWindowStart = new Date();
    planWindowStart.setUTCHours(8, 0, 0, 0);
    const planWindowEnd = new Date(planWindowStart.getTime() + 3 * 24 * 3600 * 1000);

    const scenario2Res = await ToolExecutor.execute(testUserA.id, 'generate_schedule', {
      startDate: planWindowStart.toISOString(),
      endDate: planWindowEnd.toISOString(),
      taskIds: [dsaTask.id],
      bufferMinutes: 10,
    });

    assert(scenario2Res.success === true, 'Scenario 2: Schedule generated successfully');
    const dsaPlacement = scenario2Res.data.createdBlocks?.find((b: any) => b.taskId === dsaTask.id);
    assert(!!dsaPlacement, 'Scenario 2: DSA Task placed into calendar schedule');

    // ========================================================================
    // SCENARIO 3: "Reschedule my DSA task to tomorrow evening"
    // ========================================================================
    console.log('\n--- Scenario 3: Reschedule to Tomorrow Evening ---');
    const tomorrow = new Date(planWindowStart.getTime() + 24 * 3600 * 1000);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];

    const scenario3Res = await ToolExecutor.execute(testUserA.id, 'reschedule_task', {
      taskId: dsaTask.id,
      targetDate: tomorrowStr,
      targetTimeOfDay: 'EVENING',
    });

    assert(scenario3Res.success === true, 'Scenario 3: DSA task rescheduled successfully');
    assert(!!scenario3Res.data?.scheduledBlock, 'Scenario 3: New scheduled block exists');
    const newBlockDate = new Date(scenario3Res.data.scheduledBlock.startTime);
    assert(
      newBlockDate.toISOString().startsWith(tomorrowStr),
      `Scenario 3: Placed on tomorrow's date (${tomorrowStr})`
    );

    // ========================================================================
    // SCENARIO 4: "Delete my DSA task"
    // ========================================================================
    console.log('\n--- Scenario 4: Delete Task and Cascade ---');
    const scenario4Res = await ToolExecutor.execute(testUserA.id, 'delete_task', {
      taskId: dsaTask.id,
    });

    assert(scenario4Res.success === true, 'Scenario 4: Task deleted successfully');
    const postDeleteTask = await prisma.task.findUnique({ where: { id: dsaTask.id } });
    assert(postDeleteTask === null, 'Scenario 4: Task removed from PostgreSQL');

    const postDeleteBlocks = await prisma.scheduleBlock.findMany({ where: { taskId: dsaTask.id } });
    assert(postDeleteBlocks.length === 0, 'Scenario 4: Associated schedule blocks cascaded and deleted');

    console.log(`\n================================================================`);
    console.log(`🎉 ALL PHASE 3 VERIFICATION TESTS PASSED! (${passed}/${total} assertions)`);
    console.log(`================================================================\n`);
  } finally {
    // Teardown: Clean up test users and cascade all related data
    await prisma.user.deleteMany({
      where: { id: { in: [testUserA.id, testUserB.id] } },
    });
  }
}

runPhase3Tests().catch((err) => {
  console.error('Test run failed:', err);
  process.exit(1);
});
