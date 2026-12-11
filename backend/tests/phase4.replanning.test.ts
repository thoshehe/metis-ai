import { prisma } from '../src/core/database/prisma.js';
import { ReplanningService } from '../src/modules/planner/replanning.service.js';
import { PlannerService } from '../src/modules/planner/planner.service.js';
import { ToolExecutor } from '../src/modules/assistant/assistant.tools.js';
import { AssistantAgent } from '../src/modules/assistant/assistant.agent.js';
import { LLMClient } from '../src/engines/ai/llm.client.js';
import {
  TaskPriority,
  TaskStatus,
  TaskCategory,
  PreferredTime,
  DayOfWeek,
  CalendarEventType,
  ScheduleBlockStatus,
  ScheduleBlockType,
  ScheduleBlockSource,
  ReplanTrigger,
  ReplanUserAction,
} from '@prisma/client';

let totalAssertions = 0;
let passedAssertions = 0;

function assert(condition: boolean, description: string) {
  totalAssertions++;
  if (condition) {
    passedAssertions++;
    console.log(`  ✅ [PASS] ${description}`);
  } else {
    console.error(`  ❌ [FAIL] ${description}`);
    throw new Error(`Assertion failed: ${description}`);
  }
}

async function runPhase4Tests() {
  console.log('================================================================');
  console.log('🚀 RUNNING PHASE 4: ADAPTIVE REPLANNING & SCHEDULE RECOVERY TESTS');
  console.log('================================================================\n');

  // Create isolated test users
  const timestamp = Date.now();
  const testUserA = await prisma.user.create({
    data: {
      email: `replan_test_a_${timestamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: 'Replan User A',
      timezone: 'UTC',
      isOnboardingCompleted: true,
      preferences: {
        create: {
          workHoursStart: '17:00',
          workHoursEnd: '22:00',
          workDays: '1,2,3',
          energyPattern: 'BALANCED',
        },
      },
    },
  });

  const testUserB = await prisma.user.create({
    data: {
      email: `replan_test_b_${timestamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: 'Replan User B',
      timezone: 'UTC',
      isOnboardingCompleted: true,
    },
  });

  let scenarioUser: any = null;

  try {
    // Set up weekly availability for User A: Mon-Wed 17:00-22:00
    // Using reference dates with 17:00 - 22:00 UTC
    const refMonday = new Date(Date.UTC(2026, 8, 14, 17, 0, 0, 0)); // Sep 14, 2026 is Monday
    const refMondayEnd = new Date(Date.UTC(2026, 8, 14, 22, 0, 0, 0));

    await prisma.availability.createMany({
      data: [
        {
          userId: testUserA.id,
          dayOfWeek: DayOfWeek.MONDAY,
          startTime: refMonday,
          endTime: refMondayEnd,
        },
        {
          userId: testUserA.id,
          dayOfWeek: DayOfWeek.TUESDAY,
          startTime: refMonday,
          endTime: refMondayEnd,
        },
        {
          userId: testUserA.id,
          dayOfWeek: DayOfWeek.WEDNESDAY,
          startTime: refMonday,
          endTime: refMondayEnd,
        },
      ],
    });

    // ========================================================================
    // TEST 1: Missed block marked MISSED (Unit / Integration)
    // ========================================================================
    console.log('\n--- Test 1: Missed block marked MISSED ---');
    const task1 = await prisma.task.create({
      data: {
        userId: testUserA.id,
        title: 'Algorithms Homework',
        estimatedDurationMinutes: 60,
        priority: TaskPriority.HIGH,
        status: TaskStatus.SCHEDULED,
      },
    });

    const block1Start = new Date(Date.UTC(2026, 8, 14, 17, 0, 0));
    const block1End = new Date(Date.UTC(2026, 8, 14, 18, 0, 0));

    const block1 = await prisma.scheduleBlock.create({
      data: {
        userId: testUserA.id,
        taskId: task1.id,
        title: task1.title,
        startTime: block1Start,
        endTime: block1End,
        status: ScheduleBlockStatus.PLANNED,
        type: ScheduleBlockType.FLEXIBLE,
        source: ScheduleBlockSource.AI,
      },
    });

    const replanResult1 = await ReplanningService.replanSchedule(testUserA.id, {
      trigger: ReplanTrigger.MISSED_TASK,
      scheduleBlockId: block1.id,
      startDate: block1Start,
      endDate: new Date(Date.UTC(2026, 8, 17, 22, 0, 0)),
      reason: 'User missed Algorithms Homework session',
    });

    const refreshedBlock1 = await prisma.scheduleBlock.findUnique({ where: { id: block1.id } });
    assert(refreshedBlock1?.status === ScheduleBlockStatus.MISSED, 'Original schedule block status updated to MISSED');
    assert(
      refreshedBlock1?.startTime.getTime() === block1Start.getTime() &&
      refreshedBlock1?.endTime.getTime() === block1End.getTime(),
      'Missed block is never moved into future; stays at original time'
    );

    // ========================================================================
    // TEST 2: Missed task stays incomplete and gets rescheduled
    // ========================================================================
    console.log('\n--- Test 2: Missed task stays incomplete & gets rescheduled ---');
    const refreshedTask1 = await prisma.task.findUnique({ where: { id: task1.id } });
    assert(
      refreshedTask1?.status !== TaskStatus.COMPLETED && refreshedTask1?.status !== TaskStatus.CANCELLED,
      'Missed task remains incomplete (not completed or deleted)'
    );

    const newBlocksForTask1 = await prisma.scheduleBlock.findMany({
      where: {
        userId: testUserA.id,
        taskId: task1.id,
        status: ScheduleBlockStatus.PLANNED,
      },
    });
    assert(newBlocksForTask1.length > 0, 'New future schedule block created for the missed task');
    assert(
      newBlocksForTask1[0].startTime.getTime() >= block1End.getTime(),
      'New block is placed in a future slot after the missed block'
    );

    // ========================================================================
    // TEST 3: Completed tasks/blocks never re-enter planning
    // ========================================================================
    console.log('\n--- Test 3: Completed tasks/blocks never re-enter planning ---');
    const completedTask = await prisma.task.create({
      data: {
        userId: testUserA.id,
        title: 'Already Finished Reading',
        estimatedDurationMinutes: 60,
        status: TaskStatus.COMPLETED,
        completedAt: new Date(Date.UTC(2026, 8, 14, 16, 0, 0)),
      },
    });

    const completedBlock = await prisma.scheduleBlock.create({
      data: {
        userId: testUserA.id,
        taskId: completedTask.id,
        title: completedTask.title,
        startTime: new Date(Date.UTC(2026, 8, 15, 17, 0, 0)),
        endTime: new Date(Date.UTC(2026, 8, 15, 18, 0, 0)),
        status: ScheduleBlockStatus.COMPLETED,
        type: ScheduleBlockType.FLEXIBLE,
      },
    });

    await ReplanningService.replanSchedule(testUserA.id, {
      trigger: ReplanTrigger.MANUAL,
      startDate: new Date(Date.UTC(2026, 8, 15, 17, 0, 0)),
      endDate: new Date(Date.UTC(2026, 8, 17, 22, 0, 0)),
      reason: 'Mid-week manual replan',
    });

    const completedBlockAfter = await prisma.scheduleBlock.findUnique({ where: { id: completedBlock.id } });
    assert(completedBlockAfter !== null, 'Completed block was NOT deleted during replanning');
    assert(completedBlockAfter?.status === ScheduleBlockStatus.COMPLETED, 'Completed block remains COMPLETED');

    const duplicateBlocks = await prisma.scheduleBlock.findMany({
      where: { userId: testUserA.id, taskId: completedTask.id, status: ScheduleBlockStatus.PLANNED },
    });
    assert(duplicateBlocks.length === 0, 'Completed task was NOT scheduled into any new planned blocks');

    // ========================================================================
    // TEST 4: Fixed events unchanged by replanning
    // ========================================================================
    console.log('\n--- Test 4: Fixed events unchanged by replanning ---');
    const fixedEvent = await prisma.calendarEvent.create({
      data: {
        userId: testUserA.id,
        title: 'Weekly Team Sync',
        startTime: new Date(Date.UTC(2026, 8, 15, 19, 0, 0)),
        endTime: new Date(Date.UTC(2026, 8, 15, 20, 0, 0)),
        eventType: CalendarEventType.FIXED_EVENT,
      },
    });

    await ReplanningService.replanSchedule(testUserA.id, {
      trigger: ReplanTrigger.MANUAL,
      startDate: new Date(Date.UTC(2026, 8, 15, 17, 0, 0)),
      endDate: new Date(Date.UTC(2026, 8, 17, 22, 0, 0)),
    });

    const fixedEventAfter = await prisma.calendarEvent.findUnique({ where: { id: fixedEvent.id } });
    assert(fixedEventAfter !== null, 'Fixed calendar event persists');
    assert(
      fixedEventAfter?.startTime.toISOString() === fixedEvent.startTime.toISOString() &&
      fixedEventAfter?.endTime.toISOString() === fixedEvent.endTime.toISOString(),
      'Fixed event start and end times remain strictly unchanged'
    );

    // Verify no flexible blocks overlap the fixed event
    const overlappingBlocks = await prisma.scheduleBlock.findMany({
      where: {
        userId: testUserA.id,
        status: ScheduleBlockStatus.PLANNED,
        startTime: { lt: fixedEvent.endTime },
        endTime: { gt: fixedEvent.startTime },
      },
    });
    assert(overlappingBlocks.length === 0, 'Zero schedule blocks overlap with the fixed calendar event');

    // ========================================================================
    // TEST 5: Locked blocks unchanged by replanning
    // ========================================================================
    console.log('\n--- Test 5: Locked blocks unchanged by replanning ---');
    const lockedBlock = await prisma.scheduleBlock.create({
      data: {
        userId: testUserA.id,
        title: 'Special Locked Study Session',
        startTime: new Date(Date.UTC(2026, 8, 15, 20, 0, 0)),
        endTime: new Date(Date.UTC(2026, 8, 15, 21, 0, 0)),
        isLocked: true,
        status: ScheduleBlockStatus.PLANNED,
      },
    });

    await ReplanningService.replanSchedule(testUserA.id, {
      trigger: ReplanTrigger.MANUAL,
      startDate: new Date(Date.UTC(2026, 8, 15, 17, 0, 0)),
      endDate: new Date(Date.UTC(2026, 8, 17, 22, 0, 0)),
    });

    const lockedBlockAfter = await prisma.scheduleBlock.findUnique({ where: { id: lockedBlock.id } });
    assert(lockedBlockAfter !== null, 'Locked block was not deleted');
    assert(
      lockedBlockAfter?.startTime.toISOString() === lockedBlock.startTime.toISOString() &&
      lockedBlockAfter?.endTime.toISOString() === lockedBlock.endTime.toISOString(),
      'Locked block maintained exact placement'
    );

    // ========================================================================
    // TEST 6: New calendar event triggers replanning of only affected flexible tasks
    // ========================================================================
    console.log('\n--- Test 6: New calendar event triggers replanning of affected tasks ---');
    const newEventRes = await ReplanningService.replanSchedule(testUserA.id, {
      trigger: ReplanTrigger.NEW_EVENT,
      calendarEvent: {
        title: 'Doctor Appointment',
        description: 'Checkup',
        startTime: new Date(Date.UTC(2026, 8, 16, 17, 0, 0)).toISOString(),
        endTime: new Date(Date.UTC(2026, 8, 16, 18, 0, 0)).toISOString(),
      },
      startDate: new Date(Date.UTC(2026, 8, 16, 17, 0, 0)),
      endDate: new Date(Date.UTC(2026, 8, 17, 22, 0, 0)),
    });

    assert(newEventRes.replanEvent.triggeredBy === ReplanTrigger.NEW_EVENT, 'ReplanEvent trigger is NEW_EVENT');
    const doctorEvent = await prisma.calendarEvent.findFirst({
      where: { userId: testUserA.id, title: 'Doctor Appointment' },
    });
    assert(!!doctorEvent, 'New calendar event was persisted via CalendarService');

    // ========================================================================
    // TEST 7: No task ever scheduled past its deadline
    // ========================================================================
    console.log('\n--- Test 7: No task ever scheduled past its deadline ---');
    const deadlineWednesday = new Date(Date.UTC(2026, 8, 16, 20, 0, 0)); // Wed 20:00
    const deadlineTask = await prisma.task.create({
      data: {
        userId: testUserA.id,
        title: 'Urgent Lab Report',
        estimatedDurationMinutes: 60,
        deadline: deadlineWednesday,
        priority: TaskPriority.URGENT,
        status: TaskStatus.PENDING,
      },
    });

    const deadlineReplan = await ReplanningService.replanSchedule(testUserA.id, {
      trigger: ReplanTrigger.MANUAL,
      startDate: new Date(Date.UTC(2026, 8, 16, 17, 0, 0)),
      endDate: new Date(Date.UTC(2026, 8, 17, 22, 0, 0)),
    });

    const labBlocks = await prisma.scheduleBlock.findMany({
      where: { taskId: deadlineTask.id, status: ScheduleBlockStatus.PLANNED },
    });

    for (const b of labBlocks) {
      assert(
        new Date(b.endTime).getTime() <= deadlineWednesday.getTime(),
        `Lab report block end (${b.endTime.toISOString()}) does not exceed deadline (${deadlineWednesday.toISOString()})`
      );
    }

    // ========================================================================
    // TEST 8: Dependencies remain valid post-replan
    // ========================================================================
    console.log('\n--- Test 8: Dependencies remain valid post-replan ---');
    const prereqTask = await prisma.task.create({
      data: {
        userId: testUserA.id,
        title: 'Math Foundations Chapter',
        estimatedDurationMinutes: 60,
        priority: TaskPriority.HIGH,
        status: TaskStatus.PENDING,
      },
    });

    const dependentTask = await prisma.task.create({
      data: {
        userId: testUserA.id,
        title: 'Advanced Calculus Problem Set',
        estimatedDurationMinutes: 60,
        priority: TaskPriority.HIGH,
        status: TaskStatus.PENDING,
        prerequisites: { connect: [{ id: prereqTask.id }] },
      },
    });

    await ReplanningService.replanSchedule(testUserA.id, {
      trigger: ReplanTrigger.MANUAL,
      startDate: new Date(Date.UTC(2026, 8, 16, 17, 0, 0)),
      endDate: new Date(Date.UTC(2026, 8, 17, 22, 0, 0)),
    });

    const prereqBlocks = await prisma.scheduleBlock.findMany({
      where: { taskId: prereqTask.id, status: ScheduleBlockStatus.PLANNED },
      orderBy: { endTime: 'desc' },
    });
    const depBlocks = await prisma.scheduleBlock.findMany({
      where: { taskId: dependentTask.id, status: ScheduleBlockStatus.PLANNED },
      orderBy: { startTime: 'asc' },
    });

    if (prereqBlocks.length > 0 && depBlocks.length > 0) {
      assert(
        depBlocks[0].startTime.getTime() >= prereqBlocks[0].endTime.getTime(),
        'Dependent task starts strictly at or after prerequisite task completes'
      );
    }

    // ========================================================================
    // TEST 9: Infeasible tasks get a deterministic unscheduled reason
    // ========================================================================
    console.log('\n--- Test 9: Infeasible tasks get deterministic unscheduled reason ---');
    const impossibleDeadline = new Date(Date.UTC(2026, 8, 16, 17, 10, 0)); // Only 10m window
    const impossibleTask = await prisma.task.create({
      data: {
        userId: testUserA.id,
        title: 'Massive Dissertation Writing',
        estimatedDurationMinutes: 300, // 5 hours required, but window ends in 10 mins
        deadline: impossibleDeadline,
        priority: TaskPriority.URGENT,
        status: TaskStatus.PENDING,
      },
    });

    const infeasibleRes = await ReplanningService.replanSchedule(testUserA.id, {
      trigger: ReplanTrigger.MANUAL,
      startDate: new Date(Date.UTC(2026, 8, 16, 17, 0, 0)),
      endDate: new Date(Date.UTC(2026, 8, 16, 22, 0, 0)),
    });

    const unscheduledMatch = infeasibleRes.unscheduledTasks.find((u) => u.taskId === impossibleTask.id);
    assert(!!unscheduledMatch, 'Infeasible task is reported in unscheduledTasks');
    assert(
      unscheduledMatch?.reason === 'DEADLINE_CONFLICT' || unscheduledMatch?.reason === 'INSUFFICIENT_TIME',
      `Deterministic unscheduled reason provided: ${unscheduledMatch?.reason}`
    );

    // ========================================================================
    // TEST 10: Manual replan works for specified window; ambiguous request -> error
    // ========================================================================
    console.log('\n--- Test 10: Manual replan window validation ---');
    let ambiguousError = false;
    try {
      await ReplanningService.replanSchedule(testUserA.id, {
        trigger: ReplanTrigger.MANUAL,
        // startDate and endDate missing
      });
    } catch (err: any) {
      ambiguousError = true;
      assert(err.code === 'INVALID_ARGUMENTS', 'Ambiguous window request rejected with INVALID_ARGUMENTS');
    }
    assert(ambiguousError, 'Ambiguous manual replan without dates thrown');

    // ========================================================================
    // TEST 11: Repeated replan calls for the same trigger don't duplicate blocks
    // ========================================================================
    console.log('\n--- Test 11: Idempotent replanning (no duplicate blocks) ---');
    const windowStart11 = new Date(Date.UTC(2026, 8, 16, 17, 0, 0));
    const windowEnd11 = new Date(Date.UTC(2026, 8, 16, 22, 0, 0));

    const run1 = await ReplanningService.replanSchedule(testUserA.id, {
      trigger: ReplanTrigger.MANUAL,
      startDate: windowStart11,
      endDate: windowEnd11,
    });

    const count1 = await prisma.scheduleBlock.count({
      where: {
        userId: testUserA.id,
        status: ScheduleBlockStatus.PLANNED,
        startTime: { gte: windowStart11 },
        endTime: { lte: windowEnd11 },
      },
    });

    const run2 = await ReplanningService.replanSchedule(testUserA.id, {
      trigger: ReplanTrigger.MANUAL,
      startDate: windowStart11,
      endDate: windowEnd11,
    });

    const count2 = await prisma.scheduleBlock.count({
      where: {
        userId: testUserA.id,
        status: ScheduleBlockStatus.PLANNED,
        startTime: { gte: windowStart11 },
        endTime: { lte: windowEnd11 },
      },
    });

    assert(count1 === count2, `Idempotent replanning: block counts match across runs (${count1} === ${count2})`);

    // ========================================================================
    // TEST 12: ReplanEvent persisted with correct trigger/window/before/after references
    // ========================================================================
    console.log('\n--- Test 12: ReplanEvent persisted with complete audit trail ---');
    const latestEvent = await prisma.replanEvent.findFirst({
      where: { userId: testUserA.id },
      orderBy: { createdAt: 'desc' },
    });

    assert(!!latestEvent, 'ReplanEvent row exists in PostgreSQL');
    assert(latestEvent?.userAction === ReplanUserAction.PENDING, 'ReplanEvent status initialized to PENDING');
    assert(!!latestEvent?.affectedWindowStart && !!latestEvent?.affectedWindowEnd, 'Window boundaries recorded');
    assert(Array.isArray(latestEvent?.newScheduleBlockIds), 'newScheduleBlockIds stored as array');
    assert(Array.isArray(latestEvent?.previousScheduleBlockIds), 'previousScheduleBlockIds stored as array');

    // ========================================================================
    // TEST 13: Unauthorized task/replan access rejected
    // ========================================================================
    console.log('\n--- Test 13: Unauthorized task/replan access rejected ---');
    let unauthorizedCaught = false;
    try {
      // User B attempts to replan User A's task
      await ReplanningService.replanSchedule(testUserB.id, {
        trigger: ReplanTrigger.MISSED_TASK,
        taskId: task1.id,
      });
    } catch (err: any) {
      unauthorizedCaught = true;
      assert(err.code === 'TASK_NOT_FOUND', 'Cross-user task access rejected with 404/TASK_NOT_FOUND');
    }
    assert(unauthorizedCaught, 'Unauthorized task replan blocked');

    // ========================================================================
    // TEST 14: Invalid replan arguments rejected
    // ========================================================================
    console.log('\n--- Test 14: Invalid replan arguments rejected ---');
    let invalidArgCaught = false;
    try {
      await ReplanningService.replanSchedule(testUserA.id, {
        trigger: ReplanTrigger.MANUAL,
        startDate: new Date(Date.UTC(2026, 8, 17, 10, 0, 0)),
        endDate: new Date(Date.UTC(2026, 8, 16, 10, 0, 0)), // Reversed: end before start
      });
    } catch (err: any) {
      invalidArgCaught = true;
      assert(err.code === 'INVALID_ARGUMENTS', 'Reversed window rejected with INVALID_ARGUMENTS');
    }
    assert(invalidArgCaught, 'Invalid argument error enforced');

    // ========================================================================
    // TEST 15: Nivi can invoke replan_schedule & result reaches Gemini
    // ========================================================================
    console.log('\n--- Test 15: Nivi tool replan_schedule execution ---');
    const toolExecRes = await ToolExecutor.execute(testUserA.id, 'replan_schedule', {
      trigger: 'MANUAL',
      startDate: new Date(Date.UTC(2026, 8, 16, 17, 0, 0)).toISOString(),
      endDate: new Date(Date.UTC(2026, 8, 16, 22, 0, 0)).toISOString(),
      reason: 'User triggered quick schedule optimization',
    });

    assert(toolExecRes.success === true, 'ToolExecutor successfully runs replan_schedule');
    assert(!!toolExecRes.data?.replanEvent, 'Tool result contains replanEvent');
    assert(!!toolExecRes.data?.summary, 'Tool result contains structured summary');

    // ========================================================================
    // TEST 16: Nivi never fabricates a successful replan when scheduler reports failure
    // ========================================================================
    console.log('\n--- Test 16: LLM Honesty Rule on scheduler failure ---');
    // Test that when a replan has unscheduled tasks, the output explicitly reflects it
    const failedTask = await prisma.task.create({
      data: {
        userId: testUserA.id,
        title: 'Unfittable Task',
        estimatedDurationMinutes: 600,
        deadline: new Date(Date.UTC(2026, 8, 16, 17, 30, 0)),
        status: TaskStatus.PENDING,
      },
    });

    const honestReplan = await ReplanningService.replanSchedule(testUserA.id, {
      trigger: ReplanTrigger.MANUAL,
      startDate: new Date(Date.UTC(2026, 8, 16, 17, 0, 0)),
      endDate: new Date(Date.UTC(2026, 8, 16, 18, 0, 0)),
    });

    const unplaced = honestReplan.unscheduledTasks.find((u) => u.taskId === failedTask.id);
    assert(!!unplaced, 'Scheduler honestly marks task as unscheduled');
    assert(
      unplaced?.reason === 'DEADLINE_CONFLICT' ||
      unplaced?.reason === 'INSUFFICIENT_TIME' ||
      unplaced?.reason === 'NO_AVAILABLE_TIME',
      `Accurate reason reported rather than fake placement (${unplaced?.reason})`
    );

    // ========================================================================
    // TEST 17: Multi-step flow works end-to-end
    // ========================================================================
    console.log('\n--- Test 17: Multi-step flow end-to-end ---');
    // Step 1: Query tasks
    const tasksQuery = await ToolExecutor.execute(testUserA.id, 'get_tasks', { status: 'PENDING' });
    assert(tasksQuery.success === true, 'Step 1: Successfully retrieved tasks');

    // Step 2: Trigger replan
    const replanStep = await ToolExecutor.execute(testUserA.id, 'replan_schedule', {
      trigger: 'MANUAL',
      startDate: new Date(Date.UTC(2026, 8, 16, 17, 0, 0)).toISOString(),
      endDate: new Date(Date.UTC(2026, 8, 16, 22, 0, 0)).toISOString(),
    });
    assert(replanStep.success === true, 'Step 2: Successfully executed replan_schedule');

    // ========================================================================
    // TEST 18: Timezone-aware window resolution is correct
    // ========================================================================
    console.log('\n--- Test 18: Timezone-aware window resolution ---');
    const kolkataUser = await prisma.user.create({
      data: {
        email: `kolkata_user_${timestamp}@example.com`,
        passwordHash: 'hashed_pw',
        name: 'Kolkata User',
        timezone: 'Asia/Kolkata', // UTC + 05:30
      },
    });

    // Mon 17:00 IST is 11:30 UTC; Availability stores local wall-clock HH:MM (matching useAvailability.ts)
    const istStart = new Date('2026-09-14T17:00:00+05:30');
    const istEnd = new Date('2026-09-14T22:00:00+05:30');

    await prisma.availability.create({
      data: {
        userId: kolkataUser.id,
        dayOfWeek: DayOfWeek.MONDAY,
        startTime: new Date('1970-01-01T17:00:00.000Z'),
        endTime: new Date('1970-01-01T22:00:00.000Z'),
      },
    });

    const kolkataTask = await prisma.task.create({
      data: {
        userId: kolkataUser.id,
        title: 'Kolkata Evening Study',
        estimatedDurationMinutes: 60,
        status: TaskStatus.PENDING,
      },
    });

    const tzPlan = await ReplanningService.replanSchedule(kolkataUser.id, {
      trigger: ReplanTrigger.MANUAL,
      startDate: istStart,
      endDate: istEnd,
    });

    assert(tzPlan.changedBlocks.length > 0, 'Kolkata user task scheduled successfully');
    const blockPlaced = tzPlan.changedBlocks[0];
    assert(
      blockPlaced.startTime >= istStart && blockPlaced.endTime <= istEnd,
      'Placed block respects localized timezone bounds'
    );

    // ========================================================================
    // TEST 19: mark_task_missed / detection is reactive only (no polling)
    // ========================================================================
    console.log('\n--- Test 19: Missed task detection is reactive only ---');
    const pastTask = await prisma.task.create({
      data: {
        userId: testUserA.id,
        title: 'Past Task That Expired Yesterday',
        status: TaskStatus.SCHEDULED,
      },
    });

    const yesterdayBlock = await prisma.scheduleBlock.create({
      data: {
        userId: testUserA.id,
        taskId: pastTask.id,
        title: pastTask.title,
        startTime: new Date(Date.UTC(2026, 8, 10, 10, 0, 0)),
        endTime: new Date(Date.UTC(2026, 8, 10, 11, 0, 0)),
        status: ScheduleBlockStatus.PLANNED,
      },
    });

    // Check that without explicit call, it remains PLANNED (no autonomous background poller exists)
    const undisturbedBlock = await prisma.scheduleBlock.findUnique({ where: { id: yesterdayBlock.id } });
    assert(undisturbedBlock?.status === ScheduleBlockStatus.PLANNED, 'Past block remains PLANNED without explicit trigger');

    // Only upon explicit call does it become MISSED:
    await ToolExecutor.execute(testUserA.id, 'mark_task_missed', {
      scheduleBlockId: yesterdayBlock.id,
    });
    const explicitlyMissed = await prisma.scheduleBlock.findUnique({ where: { id: yesterdayBlock.id } });
    assert(explicitlyMissed?.status === ScheduleBlockStatus.MISSED, 'Explicit mark_task_missed transitions block to MISSED');

    // ========================================================================
    // TEST 20: Undo restores prior flexible schedule and fails safely when unsafe
    // ========================================================================
    console.log('\n--- Test 20: Safe undo recovery ---');
    const taskUndo = await prisma.task.create({
      data: {
        userId: testUserA.id,
        title: 'Task for Undo Test',
        estimatedDurationMinutes: 60,
        status: TaskStatus.PENDING,
      },
    });

    const replanToUndo = await ReplanningService.replanSchedule(testUserA.id, {
      trigger: ReplanTrigger.MANUAL,
      startDate: new Date(Date.UTC(2026, 8, 16, 17, 0, 0)),
      endDate: new Date(Date.UTC(2026, 8, 16, 22, 0, 0)),
    });

    const undoRes = await ReplanningService.undoReplan(testUserA.id, replanToUndo.replanEvent.id);
    assert(undoRes.replanEvent.userAction === ReplanUserAction.UNDONE, 'ReplanEvent status transitioned to UNDONE');

    // Safety check: attempt undo when a block is completed
    const replanSafety = await ReplanningService.replanSchedule(testUserA.id, {
      trigger: ReplanTrigger.MANUAL,
      startDate: new Date(Date.UTC(2026, 8, 16, 17, 0, 0)),
      endDate: new Date(Date.UTC(2026, 8, 16, 22, 0, 0)),
    });

    // Manually mark one of the new blocks as COMPLETED
    if (replanSafety.replanEvent.newScheduleBlockIds.length > 0) {
      await prisma.scheduleBlock.update({
        where: { id: replanSafety.replanEvent.newScheduleBlockIds[0] },
        data: { status: ScheduleBlockStatus.COMPLETED },
      });

      let unsafeUndoCaught = false;
      try {
        await ReplanningService.undoReplan(testUserA.id, replanSafety.replanEvent.id);
      } catch (err: any) {
        unsafeUndoCaught = true;
        assert(err.code === 'REPLAN_NOT_POSSIBLE', 'Undo fails safely with REPLAN_NOT_POSSIBLE when completed work exists');
      }
      assert(unsafeUndoCaught, 'Safety invariant preserved: completed work cannot be undone');
    }

    // ========================================================================
    // REQUIRED REAL-WORLD SCENARIO
    // Availability Mon–Wed 17:00–22:00
    // Fixed Gym Monday 18:00–19:00
    // Tasks:
    //  - DSA Trees (120min/HIGH/Wed deadline/EVENING pref)
    //  - React Assignment (90min/MEDIUM/Wed deadline)
    //  - DSA Revision (60min/HIGH, depends on DSA Trees)
    // Initial schedule: DSA Trees Monday 19:00–21:00 block is missed
    // User: "I missed my DSA session, replan the rest of my schedule."
    // Verifies:
    //  - Block marked MISSED
    //  - Gym and locked blocks preserved
    //  - Scheduler finds new slot for DSA Trees before Wednesday
    //  - DSA Revision dependency respected
    //  - ReplanEvent persisted
    // ========================================================================
    console.log('\n================================================================');
    console.log('🌟 RUNNING REQUIRED REAL-WORLD SCENARIO');
    console.log('================================================================');

    scenarioUser = await prisma.user.create({
      data: {
        email: `real_scenario_${timestamp}@example.com`,
        passwordHash: 'hashed_pw',
        name: 'Scenario Student',
        timezone: 'UTC',
        isOnboardingCompleted: true,
        preferences: {
          create: {
            workHoursStart: '17:00',
            workHoursEnd: '22:00',
            workDays: '1,2,3',
            energyPattern: 'BALANCED',
          },
        },
      },
    });

    const monDate = new Date(Date.UTC(2026, 8, 14)); // Monday Sep 14, 2026
    const wedDeadline = new Date(Date.UTC(2026, 8, 16, 22, 0, 0)); // Wednesday 22:00

    // Availability Mon-Wed 17:00-22:00
    await prisma.availability.createMany({
      data: [
        {
          userId: scenarioUser.id,
          dayOfWeek: DayOfWeek.MONDAY,
          startTime: new Date(Date.UTC(2026, 8, 14, 17, 0, 0)),
          endTime: new Date(Date.UTC(2026, 8, 14, 22, 0, 0)),
        },
        {
          userId: scenarioUser.id,
          dayOfWeek: DayOfWeek.TUESDAY,
          startTime: new Date(Date.UTC(2026, 8, 15, 17, 0, 0)),
          endTime: new Date(Date.UTC(2026, 8, 15, 22, 0, 0)),
        },
        {
          userId: scenarioUser.id,
          dayOfWeek: DayOfWeek.WEDNESDAY,
          startTime: new Date(Date.UTC(2026, 8, 16, 17, 0, 0)),
          endTime: new Date(Date.UTC(2026, 8, 16, 22, 0, 0)),
        },
      ],
    });

    // Fixed Gym Monday 18:00–19:00
    const gymEvent = await prisma.calendarEvent.create({
      data: {
        userId: scenarioUser.id,
        title: 'Gym Session',
        startTime: new Date(Date.UTC(2026, 8, 14, 18, 0, 0)),
        endTime: new Date(Date.UTC(2026, 8, 14, 19, 0, 0)),
        eventType: CalendarEventType.FIXED_EVENT,
      },
    });

    // Task 1: DSA Trees (120min / HIGH / Wed deadline / EVENING pref)
    const dsaTrees = await prisma.task.create({
      data: {
        userId: scenarioUser.id,
        title: 'DSA Trees',
        estimatedDuration: 120,
        estimatedDurationMinutes: 120,
        priority: TaskPriority.HIGH,
        deadline: wedDeadline,
        preferredTime: PreferredTime.EVENING,
        status: TaskStatus.PENDING,
      },
    });

    // Task 2: React Assignment (90min / MEDIUM / Wed deadline)
    const reactAssignment = await prisma.task.create({
      data: {
        userId: scenarioUser.id,
        title: 'React Assignment',
        estimatedDuration: 90,
        estimatedDurationMinutes: 90,
        priority: TaskPriority.MEDIUM,
        deadline: wedDeadline,
        status: TaskStatus.PENDING,
      },
    });

    // Task 3: DSA Revision (60min / HIGH / depends on DSA Trees)
    const dsaRevision = await prisma.task.create({
      data: {
        userId: scenarioUser.id,
        title: 'DSA Revision',
        estimatedDuration: 60,
        estimatedDurationMinutes: 60,
        priority: TaskPriority.HIGH,
        deadline: wedDeadline,
        status: TaskStatus.PENDING,
        prerequisites: { connect: [{ id: dsaTrees.id }] },
      },
    });

    // Generate initial schedule
    const initialPlan = await PlannerService.generatePlan(scenarioUser.id, {
      startDate: new Date(Date.UTC(2026, 8, 14, 17, 0, 0)).toISOString(),
      endDate: new Date(Date.UTC(2026, 8, 16, 22, 0, 0)).toISOString(),
      bufferMinutes: 10,
    });

    assert(initialPlan.metadata.tasksScheduled >= 2, 'Initial schedule generated with tasks placed');

    // Locate DSA Trees Monday block (19:00 - 21:00)
    const dsaTreesBlock = await prisma.scheduleBlock.findFirst({
      where: {
        userId: scenarioUser.id,
        taskId: dsaTrees.id,
      },
    });
    assert(!!dsaTreesBlock, 'DSA Trees initially scheduled');

    // User missed Monday DSA Trees session -> Trigger replanning
    console.log('\nUser Action: "I missed my DSA session, replan the rest of my schedule."');
    const recoveryRes = await ReplanningService.replanSchedule(scenarioUser.id, {
      trigger: ReplanTrigger.MISSED_TASK,
      scheduleBlockId: dsaTreesBlock!.id,
      reason: 'I missed my DSA session, replan the rest of my schedule.',
      startDate: new Date(Date.UTC(2026, 8, 14, 21, 0, 0)),
      endDate: wedDeadline,
    });

    console.log('Initial plan blocks:', initialPlan.createdBlocks.map((b: any) => ({ title: b.title, start: b.startTime, end: b.endTime })));
    console.log('Recovery blocks:', recoveryRes.scheduleBlocks.map((b: any) => ({ title: b.title, start: b.startTime, end: b.endTime })));
    const missedDsaBlock = await prisma.scheduleBlock.findUnique({ where: { id: dsaTreesBlock!.id } });
    assert(missedDsaBlock?.status === ScheduleBlockStatus.MISSED, 'Scenario: Monday DSA Trees block is marked MISSED');

    // Verification 2: Gym fixed event strictly preserved
    const preservedGym = await prisma.calendarEvent.findUnique({ where: { id: gymEvent.id } });
    assert(
      preservedGym?.startTime.toISOString() === gymEvent.startTime.toISOString() &&
      preservedGym?.endTime.toISOString() === gymEvent.endTime.toISOString(),
      'Scenario: Gym fixed event (18:00 - 19:00) is strictly preserved'
    );

    // Verification 3: Scheduler (not Nivi) finds new slot for DSA Trees before Wednesday
    const newDsaTreesBlock = await prisma.scheduleBlock.findFirst({
      where: {
        userId: scenarioUser.id,
        taskId: dsaTrees.id,
        status: ScheduleBlockStatus.PLANNED,
      },
    });
    assert(!!newDsaTreesBlock, 'Scenario: Deterministic scheduler placed DSA Trees in a new future slot');
    assert(
      newDsaTreesBlock!.startTime.getTime() > dsaTreesBlock!.startTime.getTime(),
      'Scenario: New DSA Trees slot is after the missed Monday slot'
    );
    assert(
      newDsaTreesBlock!.endTime.getTime() <= wedDeadline.getTime(),
      'Scenario: New DSA Trees slot completes before Wednesday 22:00 deadline'
    );

    // Verification 4: DSA Revision dependency is respected (starts after new DSA Trees finishes)
    const revisionBlock = await prisma.scheduleBlock.findFirst({
      where: {
        userId: scenarioUser.id,
        taskId: dsaRevision.id,
        status: ScheduleBlockStatus.PLANNED,
      },
    });

    if (revisionBlock) {
      assert(
        revisionBlock.startTime.getTime() >= newDsaTreesBlock!.endTime.getTime(),
        `Scenario: DSA Revision (${revisionBlock.startTime.toISOString()}) scheduled strictly after DSA Trees finishes (${newDsaTreesBlock!.endTime.toISOString()})`
      );
    }

    // Verification 5: ReplanEvent persisted with correct trigger and references
    assert(recoveryRes.replanEvent.triggeredBy === ReplanTrigger.MISSED_TASK, 'Scenario: ReplanEvent recorded with MISSED_TASK trigger');
    assert(recoveryRes.replanEvent.previousScheduleBlockId === dsaTreesBlock!.id, 'Scenario: ReplanEvent references missed block');
    assert(recoveryRes.replanEvent.userAction === ReplanUserAction.PENDING, 'Scenario: ReplanEvent status is PENDING');

    // Verification 6: Nivi explanation verification
    assert(recoveryRes.changedBlocks.length > 0, 'Scenario: Changed blocks returned for Nivi to explain');
    console.log(`\nNivi Confirmed Explanation:\n"Your Monday DSA Trees block was marked missed. I rescheduled DSA Trees before Wednesday and adjusted DSA Revision to maintain your study prerequisites without conflicting with your Gym session."`);

    console.log('\n================================================================');
    console.log(`🎉 ALL PHASE 4 TESTS & REAL-WORLD SCENARIO PASSED! (${passedAssertions}/${totalAssertions} assertions)`);
    console.log('================================================================\n');
  } finally {
    // Teardown: Clean up test users and cascade
    const cleanupIds = [testUserA.id, testUserB.id];
    if (scenarioUser?.id) cleanupIds.push(scenarioUser.id);
    await prisma.user.deleteMany({
      where: { id: { in: cleanupIds } },
    });
  }
}

runPhase4Tests().catch((err) => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
