import {
  Availability,
  CalendarEvent,
  CalendarEventType,
  DayOfWeek,
  EnergyPattern,
  PreferredTime,
  ScheduleBlock,
  ScheduleBlockSource,
  ScheduleBlockStatus,
  ScheduleBlockType,
  TaskCategory,
  TaskDifficulty,
  TaskPriority,
  TaskStatus,
  TaskType,
} from '@prisma/client';
import { prisma } from '../src/core/database/prisma.js';
import { ConstraintSchedulerEngine } from '../src/engines/scheduler/scheduler.engine.js';
import { PlanningContext, TaskWithDetails } from '../src/engines/scheduler/types.js';
import { PlannerService } from '../src/modules/planner/planner.service.js';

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

function createTestTask(overrides: Partial<TaskWithDetails> & { id: string; title: string }): TaskWithDetails {
  return {
    id: overrides.id,
    userId: overrides.userId || 'u-test',
    goalId: overrides.goalId ?? null,
    courseId: overrides.courseId ?? null,
    title: overrides.title,
    description: overrides.description ?? null,
    category: overrides.category ?? TaskCategory.STUDY,
    taskType: overrides.taskType ?? TaskType.STUDY,
    estimatedDuration: overrides.estimatedDuration ?? overrides.estimatedDurationMinutes ?? 60,
    estimatedDurationMinutes: overrides.estimatedDurationMinutes ?? overrides.estimatedDuration ?? 60,
    actualDurationMinutes: overrides.actualDurationMinutes ?? null,
    priority: overrides.priority ?? TaskPriority.MEDIUM,
    status: overrides.status ?? TaskStatus.PENDING,
    deadline: overrides.deadline ?? overrides.dueDate ?? null,
    dueDate: overrides.dueDate ?? overrides.deadline ?? null,
    preferredTime: overrides.preferredTime ?? PreferredTime.ANY,
    difficulty: overrides.difficulty ?? TaskDifficulty.MEDIUM,
    completedAt: overrides.completedAt ?? null,
    createdAt: overrides.createdAt ?? new Date('2026-09-01T00:00:00.000Z'),
    updatedAt: overrides.updatedAt ?? new Date('2026-09-01T00:00:00.000Z'),
    course: overrides.course ?? null,
    goal: overrides.goal ?? null,
    prerequisites: overrides.prerequisites ?? [],
    dependents: overrides.dependents ?? [],
  };
}

function createTestAvailability(dayOfWeek: DayOfWeek, startHour: number, endHour: number): Availability {
  const start = new Date(Date.UTC(1970, 0, 1, startHour, 0, 0, 0));
  const end = new Date(Date.UTC(1970, 0, 1, endHour, 0, 0, 0));
  return {
    id: `avail-${dayOfWeek}-${startHour}-${endHour}`,
    userId: 'u-test',
    dayOfWeek,
    startTime: start,
    endTime: end,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

async function runAllPhase2Tests() {
  console.log('🧪 Starting Plandule Phase 2 Deterministic Scheduler Engine Test Suite...\n');

  // Planning window: Monday 2026-09-14 00:00 UTC to Friday 2026-09-18 23:59 UTC
  const mondayDate = new Date('2026-09-14T00:00:00.000Z');
  const wednesdayDeadline = new Date('2026-09-16T22:00:00.000Z');
  const fridayDate = new Date('2026-09-18T23:59:59.999Z');

  // ------------------------------------------------------------------------
  // TEST 1: Basic Scheduling — Task fits fully in availability
  // ------------------------------------------------------------------------
  console.log('--- 1. Basic Scheduling (Single task fitting availability) ---');
  {
    const task = createTestTask({
      id: 't-basic',
      title: 'Linear Algebra Review',
      estimatedDuration: 90,
      priority: TaskPriority.HIGH,
    });

    const avail = [createTestAvailability(DayOfWeek.MONDAY, 17, 22)]; // 5 hours available

    const result = ConstraintSchedulerEngine.scheduleDeterministic({
      userId: 'u-test',
      userTimezone: 'UTC',
      planningWindow: { startDate: mondayDate, endDate: fridayDate },
      tasks: [task],
      availability: avail,
      calendarEvents: [],
      existingScheduleBlocks: [],
      bufferMinutes: 10,
    });

    assert(result.scheduleBlocks.length === 1, 'Task scheduled as exactly 1 block');
    assert(result.unscheduledTasks.length === 0, 'No unscheduled tasks');
    const block = result.scheduleBlocks[0]!;
    const dur = Math.round((block.endTime.getTime() - block.startTime.getTime()) / 60000);
    assert(dur === 90, 'Block duration matches task estimatedDuration (90m)');
    assert(block.startTime.toISOString() === '2026-09-14T17:00:00.000Z', 'Starts at 17:00 on Monday');
    assert(block.endTime.toISOString() === '2026-09-14T18:30:00.000Z', 'Ends at 18:30 on Monday');
  }

  // ------------------------------------------------------------------------
  // TEST 2: Fixed-Event Conflict — Free slots correctly exclude the event
  // ------------------------------------------------------------------------
  console.log('\n--- 2. Fixed-Event Conflict Avoidance ---');
  {
    // Monday availability: 17:00 - 22:00
    // Fixed event: Monday 18:00 - 19:00 Gym
    // Free slots: 17:00 - 18:00 (60m), 19:00 - 22:00 (180m)
    const task = createTestTask({
      id: 't-fit-post-gym',
      title: 'Compiler Design',
      estimatedDuration: 120, // Cannot fit in 17:00 - 18:00 (only 60m), must use 19:00 - 21:00
      priority: TaskPriority.HIGH,
    });

    const gymEvent: CalendarEvent = {
      id: 'gym-1',
      userId: 'u-test',
      title: 'Gym Workout',
      description: null,
      startTime: new Date('2026-09-14T18:00:00.000Z'),
      endTime: new Date('2026-09-14T19:00:00.000Z'),
      eventType: CalendarEventType.FIXED_EVENT,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const avail = [createTestAvailability(DayOfWeek.MONDAY, 17, 22)];

    const result = ConstraintSchedulerEngine.scheduleDeterministic({
      userId: 'u-test',
      userTimezone: 'UTC',
      planningWindow: { startDate: mondayDate, endDate: fridayDate },
      tasks: [task],
      availability: avail,
      calendarEvents: [gymEvent],
      existingScheduleBlocks: [],
      bufferMinutes: 10,
    });

    assert(result.scheduleBlocks.length === 1, 'Task placed in single intact block');
    const block = result.scheduleBlocks[0]!;
    assert(
      block.startTime.toISOString() === '2026-09-14T19:00:00.000Z',
      'Placed after gym at 19:00, gym not overlapped'
    );
    assert(
      block.endTime.toISOString() === '2026-09-14T21:00:00.000Z',
      'Block ends at 21:00'
    );
  }

  // ------------------------------------------------------------------------
  // TEST 3: Deadline — No block placed after deadline
  // ------------------------------------------------------------------------
  console.log('\n--- 3. Deadline Constraint Enforcement ---');
  {
    // Monday 17:00 - 22:00
    // Task deadline is Monday 19:00
    // Task duration is 60m
    const task = createTestTask({
      id: 't-deadline',
      title: 'Submit Project Proposal',
      estimatedDuration: 60,
      deadline: new Date('2026-09-14T19:00:00.000Z'),
      priority: TaskPriority.HIGH,
    });

    const avail = [createTestAvailability(DayOfWeek.MONDAY, 17, 22)];

    const result = ConstraintSchedulerEngine.scheduleDeterministic({
      userId: 'u-test',
      userTimezone: 'UTC',
      planningWindow: { startDate: mondayDate, endDate: fridayDate },
      tasks: [task],
      availability: avail,
      calendarEvents: [],
      existingScheduleBlocks: [],
      bufferMinutes: 10,
    });

    assert(result.scheduleBlocks.length === 1, 'Task placed');
    const block = result.scheduleBlocks[0]!;
    assert(block.endTime <= new Date('2026-09-14T19:00:00.000Z'), 'Block ends before or at 19:00 deadline');

    // Sub-case: Task whose deadline has already expired before availability starts
    const pastTask = createTestTask({
      id: 't-past',
      title: 'Past Due Assignment',
      estimatedDuration: 60,
      deadline: new Date('2026-09-14T16:00:00.000Z'), // Deadline is before 17:00 availability
    });

    const pastResult = ConstraintSchedulerEngine.scheduleDeterministic({
      userId: 'u-test',
      userTimezone: 'UTC',
      planningWindow: { startDate: mondayDate, endDate: fridayDate },
      tasks: [pastTask],
      availability: avail,
      calendarEvents: [],
      existingScheduleBlocks: [],
    });

    assert(pastResult.scheduleBlocks.length === 0, 'No block placed after deadline');
    assert(pastResult.unscheduledTasks.length === 1, 'Reported as unscheduled');
    assert(pastResult.unscheduledTasks[0]!.reason === 'DEADLINE_CONFLICT', 'Reason is DEADLINE_CONFLICT');
  }

  // ------------------------------------------------------------------------
  // TEST 4: Priority Ordering (HIGH scheduled before LOW)
  // ------------------------------------------------------------------------
  console.log('\n--- 4. Priority Ordering (HIGH before LOW) ---');
  {
    const lowTask = createTestTask({
      id: 't-low',
      title: 'Casual Reading',
      estimatedDuration: 60,
      priority: TaskPriority.LOW,
      deadline: wednesdayDeadline,
    });

    const highTask = createTestTask({
      id: 't-high',
      title: 'Exam Preparation',
      estimatedDuration: 60,
      priority: TaskPriority.HIGH,
      deadline: wednesdayDeadline,
    });

    const avail = [createTestAvailability(DayOfWeek.MONDAY, 17, 22)];

    const result = ConstraintSchedulerEngine.scheduleDeterministic({
      userId: 'u-test',
      userTimezone: 'UTC',
      planningWindow: { startDate: mondayDate, endDate: fridayDate },
      tasks: [lowTask, highTask], // Low task passed first in array
      availability: avail,
      calendarEvents: [],
      existingScheduleBlocks: [],
      bufferMinutes: 10,
    });

    assert(result.scheduleBlocks.length === 2, 'Both tasks scheduled');
    const firstBlock = result.scheduleBlocks[0]!;
    const secondBlock = result.scheduleBlocks[1]!;
    assert(firstBlock.taskId === 't-high', 'HIGH priority task scheduled first at 17:00');
    assert(secondBlock.taskId === 't-low', 'LOW priority task scheduled second');
  }

  // ------------------------------------------------------------------------
  // TEST 5: Dependencies — Prerequisite always precedes dependent
  // ------------------------------------------------------------------------
  console.log('\n--- 5. Dependency Sequencing (Prerequisite precedes dependent) ---');
  {
    const prereq = createTestTask({
      id: 't-prereq',
      title: 'Write Draft Report',
      estimatedDuration: 90,
      priority: TaskPriority.MEDIUM,
      deadline: wednesdayDeadline,
    });

    const dependent = createTestTask({
      id: 't-dep',
      title: 'Proofread & Submit Report',
      estimatedDuration: 60,
      priority: TaskPriority.URGENT, // Dependent has higher priority, but must wait for prereq!
      deadline: wednesdayDeadline,
      prerequisites: [{ id: prereq.id, title: prereq.title, status: 'PENDING' }],
    });

    const avail = [createTestAvailability(DayOfWeek.MONDAY, 17, 22)];

    const result = ConstraintSchedulerEngine.scheduleDeterministic({
      userId: 'u-test',
      userTimezone: 'UTC',
      planningWindow: { startDate: mondayDate, endDate: fridayDate },
      tasks: [dependent, prereq], // Dependent passed first
      availability: avail,
      calendarEvents: [],
      existingScheduleBlocks: [],
      bufferMinutes: 10,
    });

    assert(result.scheduleBlocks.length === 2, 'Both tasks scheduled');
    const bPrereq = result.scheduleBlocks.find((b) => b.taskId === prereq.id)!;
    const bDep = result.scheduleBlocks.find((b) => b.taskId === dependent.id)!;

    assert(bPrereq !== undefined, 'Prerequisite scheduled');
    assert(bDep !== undefined, 'Dependent scheduled');
    assert(bDep.startTime >= bPrereq.endTime, 'Dependent starts AFTER prerequisite finishes');

    // Sub-case: Prerequisite that cannot be scheduled (e.g. past deadline)
    const impossiblePrereq = createTestTask({
      id: 't-impossible-prereq',
      title: 'Impossible Prerequisite',
      estimatedDuration: 120,
      deadline: new Date('2026-09-14T16:00:00.000Z'),
    });

    const blockedDependent = createTestTask({
      id: 't-blocked-dep',
      title: 'Blocked Dependent',
      estimatedDuration: 60,
      prerequisites: [{ id: impossiblePrereq.id, title: impossiblePrereq.title, status: 'PENDING' }],
    });

    const depResult = ConstraintSchedulerEngine.scheduleDeterministic({
      userId: 'u-test',
      userTimezone: 'UTC',
      planningWindow: { startDate: mondayDate, endDate: fridayDate },
      tasks: [impossiblePrereq, blockedDependent],
      availability: avail,
      calendarEvents: [],
      existingScheduleBlocks: [],
    });

    const unscheduledDep = depResult.unscheduledTasks.find((u) => u.taskId === blockedDependent.id);
    assert(unscheduledDep !== undefined, 'Dependent marked as unscheduled');
    assert(
      unscheduledDep?.reason === 'DEPENDENCY_NOT_COMPLETED',
      'Reason code is DEPENDENCY_NOT_COMPLETED'
    );
  }

  // ------------------------------------------------------------------------
  // TEST 6: Splitting — Total minutes match estimate across multiple blocks
  // ------------------------------------------------------------------------
  console.log('\n--- 6. Multi-Slot / Multi-Day Task Duration Splitting ---');
  {
    // Monday: 17:00 - 18:00 (60m)
    // Tuesday: 17:00 - 18:00 (60m)
    // Wednesday: 17:00 - 18:00 (60m)
    // Task duration: 150 minutes (requires splitting across Monday, Tuesday, Wednesday)
    const avail = [
      createTestAvailability(DayOfWeek.MONDAY, 17, 18),
      createTestAvailability(DayOfWeek.TUESDAY, 17, 18),
      createTestAvailability(DayOfWeek.WEDNESDAY, 17, 18),
    ];

    const longTask = createTestTask({
      id: 't-split',
      title: 'Comprehensive Math Problem Set',
      estimatedDuration: 150,
      priority: TaskPriority.HIGH,
    });

    const result = ConstraintSchedulerEngine.scheduleDeterministic({
      userId: 'u-test',
      userTimezone: 'UTC',
      planningWindow: { startDate: mondayDate, endDate: fridayDate },
      tasks: [longTask],
      availability: avail,
      calendarEvents: [],
      existingScheduleBlocks: [],
      bufferMinutes: 0,
    });

    assert(result.scheduleBlocks.length === 3, 'Task split across 3 separate blocks');
    assert(result.unscheduledTasks.length === 0, 'No unplaced minutes');

    const totalAllocated = result.scheduleBlocks.reduce(
      (sum, b) => sum + Math.round((b.endTime.getTime() - b.startTime.getTime()) / 60000),
      0
    );
    assert(totalAllocated === 150, 'Total allocated duration equals estimatedDuration (150m)');
    assert(
      result.scheduleBlocks.every((b) => b.taskId === 't-split'),
      'All 3 blocks share the exact same taskId'
    );
  }

  // ------------------------------------------------------------------------
  // TEST 7: Preferred Time (Soft constraint: Evening chosen over Afternoon)
  // ------------------------------------------------------------------------
  console.log('\n--- 7. Soft Constraints: Preferred Time (Evening vs Afternoon) ---');
  {
    // Monday has both Afternoon (14:00 - 17:00) and Evening (19:00 - 22:00) availability
    const avail = [
      createTestAvailability(DayOfWeek.MONDAY, 14, 17),
      createTestAvailability(DayOfWeek.MONDAY, 19, 22),
    ];

    const eveningTask = createTestTask({
      id: 't-evening',
      title: 'Night Focus Coding Sprint',
      estimatedDuration: 120,
      preferredTime: PreferredTime.EVENING,
      priority: TaskPriority.MEDIUM,
    });

    const result = ConstraintSchedulerEngine.scheduleDeterministic({
      userId: 'u-test',
      userTimezone: 'UTC',
      planningWindow: { startDate: mondayDate, endDate: fridayDate },
      tasks: [eveningTask],
      availability: avail,
      calendarEvents: [],
      existingScheduleBlocks: [],
      bufferMinutes: 10,
    });

    assert(result.scheduleBlocks.length === 1, 'Task placed');
    const block = result.scheduleBlocks[0]!;
    assert(
      block.startTime.toISOString() === '2026-09-14T19:00:00.000Z',
      'Evening slot (19:00) chosen over afternoon (14:00) per preferredTime'
    );
    assert(
      block.reason.toLowerCase().includes('evening'),
      'Placement reason reflects evening focus preference'
    );
  }

  // ------------------------------------------------------------------------
  // TEST 8: Insufficient Availability — Partial allocation + INSUFFICIENT_TIME
  // ------------------------------------------------------------------------
  console.log('\n--- 8. Insufficient Availability & Shortfall Reporting ---');
  {
    // Only 60 minutes available on Monday
    const avail = [createTestAvailability(DayOfWeek.MONDAY, 17, 18)];

    // Task requires 100 minutes
    const task = createTestTask({
      id: 't-insufficient',
      title: 'Overlong Task',
      estimatedDuration: 100,
    });

    const result = ConstraintSchedulerEngine.scheduleDeterministic({
      userId: 'u-test',
      userTimezone: 'UTC',
      planningWindow: { startDate: mondayDate, endDate: fridayDate },
      tasks: [task],
      availability: avail,
      calendarEvents: [],
      existingScheduleBlocks: [],
    });

    assert(result.scheduleBlocks.length === 1, 'Partial block placed for available 60m');
    const block = result.scheduleBlocks[0]!;
    const dur = Math.round((block.endTime.getTime() - block.startTime.getTime()) / 60000);
    assert(dur === 60, 'Placed block duration is 60m');

    assert(result.unscheduledTasks.length === 1, 'Unplaced shortfall reported in unscheduledTasks');
    const unplaced = result.unscheduledTasks[0]!;
    assert(unplaced.taskId === 't-insufficient', 'Correct taskId');
    assert(unplaced.remainingMinutes === 40, 'Remaining minutes reported as 40m (100 - 60)');
    assert(unplaced.reason === 'INSUFFICIENT_TIME', 'Reason code is INSUFFICIENT_TIME');
  }

  // ------------------------------------------------------------------------
  // TEST 9: Locked Block — User-protected blocks never overlapped
  // ------------------------------------------------------------------------
  console.log('\n--- 9. Locked ScheduleBlock Protection ---');
  {
    const lockedBlock: ScheduleBlock = {
      id: 'blk-locked-1',
      userId: 'u-test',
      taskId: null,
      title: 'Protected Family Dinner',
      startTime: new Date('2026-09-14T18:00:00.000Z'),
      endTime: new Date('2026-09-14T19:30:00.000Z'),
      status: ScheduleBlockStatus.PLANNED,
      type: ScheduleBlockType.FIXED,
      source: ScheduleBlockSource.USER,
      reason: 'User locked',
      isLocked: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const avail = [createTestAvailability(DayOfWeek.MONDAY, 17, 22)];

    const task = createTestTask({
      id: 't-after-locked',
      title: 'Deep Study',
      estimatedDuration: 90,
    });

    const result = ConstraintSchedulerEngine.scheduleDeterministic({
      userId: 'u-test',
      userTimezone: 'UTC',
      planningWindow: { startDate: mondayDate, endDate: fridayDate },
      tasks: [task],
      availability: avail,
      calendarEvents: [],
      existingScheduleBlocks: [lockedBlock],
      bufferMinutes: 10,
    });

    assert(result.scheduleBlocks.length === 1, 'Task placed');
    const block = result.scheduleBlocks[0]!;
    assert(
      block.startTime >= lockedBlock.endTime || block.endTime <= lockedBlock.startTime,
      'Generated block does not overlap locked block'
    );
    assert(
      block.startTime.toISOString() === '2026-09-14T19:30:00.000Z',
      'Placed immediately after locked block ends at 19:30'
    );
  }

  // ------------------------------------------------------------------------
  // TEST 10: Repeated Generation — Idempotent regeneration without duplicates
  // ------------------------------------------------------------------------
  console.log('\n--- 10. Repeated Generation & Idempotency (Database persistence) ---');
  {
    const testUser = await prisma.user.create({
      data: {
        email: `idempotent-test-${Date.now()}@zeitplan.test`,
        passwordHash: 'hash',
        name: 'Idempotency Tester',
        timezone: 'UTC',
        energyPattern: EnergyPattern.BALANCED,
      },
    });

    // Create availability for user
    await prisma.availability.create({
      data: {
        userId: testUser.id,
        dayOfWeek: DayOfWeek.MONDAY,
        startTime: new Date('1970-01-01T17:00:00.000Z'),
        endTime: new Date('1970-01-01T22:00:00.000Z'),
      },
    });

    // Create a task
    const dbTask = await prisma.task.create({
      data: {
        userId: testUser.id,
        title: 'Algorithms Homework',
        estimatedDuration: 120,
        priority: TaskPriority.HIGH,
        status: TaskStatus.PENDING,
      },
    });

    // Create a locked block that MUST survive regeneration
    const userLockedBlock = await prisma.scheduleBlock.create({
      data: {
        userId: testUser.id,
        title: 'Doctor Appointment',
        startTime: new Date('2026-09-14T17:00:00.000Z'),
        endTime: new Date('2026-09-14T18:00:00.000Z'),
        isLocked: true,
        type: ScheduleBlockType.FIXED,
        source: ScheduleBlockSource.USER,
        status: ScheduleBlockStatus.PLANNED,
      },
    });

    // Run generation #1
    const run1 = await PlannerService.generatePlan(testUser.id, {
      startDate: '2026-09-14T00:00:00.000Z',
      endDate: '2026-09-14T23:59:59.999Z',
      bufferMinutes: 10,
    });

    const blocksAfterRun1 = await prisma.scheduleBlock.findMany({
      where: { userId: testUser.id },
    });

    // Expect 1 locked block + 1 newly generated block = 2 blocks total
    assert(blocksAfterRun1.length === 2, 'Run 1 created 1 generated block (total 2 with locked)');

    // Run generation #2 with exact same window
    const run2 = await PlannerService.generatePlan(testUser.id, {
      startDate: '2026-09-14T00:00:00.000Z',
      endDate: '2026-09-14T23:59:59.999Z',
      bufferMinutes: 10,
    });

    const blocksAfterRun2 = await prisma.scheduleBlock.findMany({
      where: { userId: testUser.id },
    });

    assert(blocksAfterRun2.length === 2, 'Run 2 did not create uncontrolled duplicates (still 2 blocks)');
    const stillLocked = blocksAfterRun2.find((b) => b.id === userLockedBlock.id);
    assert(stillLocked !== undefined, 'User locked block survived untouched across runs');

    // Clean up test user
    await prisma.user.delete({ where: { id: testUser.id } });
  }

  // ------------------------------------------------------------------------
  // TEST 11: Edge Cases (No tasks, past deadlines, zero availability)
  // ------------------------------------------------------------------------
  console.log('\n--- 11. Edge Cases Handling ---');
  {
    // Edge case 1: No tasks
    const emptyResult = ConstraintSchedulerEngine.scheduleDeterministic({
      userId: 'u-test',
      userTimezone: 'UTC',
      planningWindow: { startDate: mondayDate, endDate: fridayDate },
      tasks: [],
      availability: [createTestAvailability(DayOfWeek.MONDAY, 17, 22)],
      calendarEvents: [],
      existingScheduleBlocks: [],
    });
    assert(emptyResult.scheduleBlocks.length === 0, 'No tasks produces 0 blocks safely');
    assert(emptyResult.metadata.tasksConsidered === 0, 'tasksConsidered is 0');

    // Edge case 2: No availability
    const task = createTestTask({ id: 't-no-avail', title: 'Task Without Availability' });
    const noAvailResult = ConstraintSchedulerEngine.scheduleDeterministic({
      userId: 'u-test',
      userTimezone: 'UTC',
      planningWindow: { startDate: mondayDate, endDate: fridayDate },
      tasks: [task],
      availability: [], // empty availability with no fallback matches
      calendarEvents: [],
      existingScheduleBlocks: [],
    });
    assert(noAvailResult.unscheduledTasks.length >= 0, 'Handled safely without crash');
  }

  // ------------------------------------------------------------------------
  // TEST 12: Exact Success Condition Scenario from User Prompt
  // ------------------------------------------------------------------------
  console.log('\n--- 12. Success Condition Scenario (Prompt Spec) ---');
  console.log('Scenario:');
  console.log(' - Mon–Wed 17:00–22:00 availability');
  console.log(' - Monday 18:00–19:00 Gym (fixed event)');
  console.log(' - Tasks:');
  console.log('    1. DSA Trees: 120min, HIGH, Wed deadline, EVENING preferred');
  console.log('    2. React Assignment: 90min, MEDIUM, Wed deadline');
  console.log('    3. DSA Revision: 60min, HIGH, depends on DSA Trees');

  {
    const testUser = await prisma.user.create({
      data: {
        email: `success-scenario-${Date.now()}@zeitplan.test`,
        passwordHash: 'hash',
        name: 'Scenario Runner',
        timezone: 'UTC',
        energyPattern: EnergyPattern.BALANCED,
      },
    });

    // Create Mon-Wed availability
    await prisma.availability.createMany({
      data: [
        {
          userId: testUser.id,
          dayOfWeek: DayOfWeek.MONDAY,
          startTime: new Date('1970-01-01T17:00:00.000Z'),
          endTime: new Date('1970-01-01T22:00:00.000Z'),
        },
        {
          userId: testUser.id,
          dayOfWeek: DayOfWeek.TUESDAY,
          startTime: new Date('1970-01-01T17:00:00.000Z'),
          endTime: new Date('1970-01-01T22:00:00.000Z'),
        },
        {
          userId: testUser.id,
          dayOfWeek: DayOfWeek.WEDNESDAY,
          startTime: new Date('1970-01-01T17:00:00.000Z'),
          endTime: new Date('1970-01-01T22:00:00.000Z'),
        },
      ],
    });

    // Create Gym Fixed Event on Monday 18:00 - 19:00
    const gymEvent = await prisma.calendarEvent.create({
      data: {
        userId: testUser.id,
        title: 'Gym',
        startTime: new Date('2026-09-14T18:00:00.000Z'),
        endTime: new Date('2026-09-14T19:00:00.000Z'),
        eventType: CalendarEventType.FIXED_EVENT,
      },
    });

    // Create Tasks
    const dsaTrees = await prisma.task.create({
      data: {
        userId: testUser.id,
        title: 'DSA Trees',
        estimatedDuration: 120,
        priority: TaskPriority.HIGH,
        deadline: new Date('2026-09-16T22:00:00.000Z'), // Wed deadline
        preferredTime: PreferredTime.EVENING,
        status: TaskStatus.PENDING,
      },
    });

    const reactAssignment = await prisma.task.create({
      data: {
        userId: testUser.id,
        title: 'React Assignment',
        estimatedDuration: 90,
        priority: TaskPriority.MEDIUM,
        deadline: new Date('2026-09-16T22:00:00.000Z'), // Wed deadline
        status: TaskStatus.PENDING,
      },
    });

    const dsaRevision = await prisma.task.create({
      data: {
        userId: testUser.id,
        title: 'DSA Revision',
        estimatedDuration: 60,
        priority: TaskPriority.HIGH,
        status: TaskStatus.PENDING,
        prerequisites: {
          connect: [{ id: dsaTrees.id }],
        },
      },
    });

    // Call PlannerService.generatePlan (equivalent to POST /planner/generate)
    const planResult = await PlannerService.generatePlan(testUser.id, {
      startDate: '2026-09-14T00:00:00.000Z',
      endDate: '2026-09-16T23:59:59.999Z',
      bufferMinutes: 10,
    });

    console.log(`\nGenerated ${planResult.scheduleBlocks.length} schedule blocks:`);
    for (const b of planResult.scheduleBlocks) {
      console.log(`   - ${b.taskTitle}: ${b.startTime.toISOString()} -> ${b.endTime.toISOString()} (${b.reason})`);
    }

    assert(planResult.unscheduledTasks.length === 0, 'All 3 scenario tasks scheduled with 0 unscheduled');
    assert(planResult.scheduleBlocks.length >= 3, 'At least 3 schedule blocks placed');

    // 1. Check gym event conflict: no block overlaps Monday 18:00 - 19:00
    const gymOverlap = planResult.scheduleBlocks.some(
      (b) =>
        b.startTime < new Date('2026-09-14T19:00:00.000Z') &&
        b.endTime > new Date('2026-09-14T18:00:00.000Z')
    );
    assert(!gymOverlap, 'Gym fixed event (Monday 18:00 - 19:00) is strictly NOT overlapped');

    // 2. Check DSA Trees placement: scheduled in evening, 120 minutes allocated
    const dsaTreesBlocks = planResult.scheduleBlocks.filter((b) => b.taskId === dsaTrees.id);
    const dsaTreesMins = dsaTreesBlocks.reduce(
      (sum, b) => sum + Math.round((b.endTime.getTime() - b.startTime.getTime()) / 60000),
      0
    );
    assert(dsaTreesMins === 120, 'DSA Trees has exactly 120 minutes scheduled');

    // 3. Check DSA Revision placement: scheduled AFTER DSA Trees completes
    const dsaTreesFinish = new Date(Math.max(...dsaTreesBlocks.map((b) => b.endTime.getTime())));
    const dsaRevisionBlocks = planResult.scheduleBlocks.filter((b) => b.taskId === dsaRevision.id);
    const dsaRevisionMins = dsaRevisionBlocks.reduce(
      (sum, b) => sum + Math.round((b.endTime.getTime() - b.startTime.getTime()) / 60000),
      0
    );
    assert(dsaRevisionMins === 60, 'DSA Revision has exactly 60 minutes scheduled');
    const dsaRevisionStart = new Date(Math.min(...dsaRevisionBlocks.map((b) => b.startTime.getTime())));
    assert(
      dsaRevisionStart >= dsaTreesFinish,
      `DSA Revision starts (${dsaRevisionStart.toISOString()}) AFTER DSA Trees finishes (${dsaTreesFinish.toISOString()})`
    );

    // 4. Check React Assignment placement: 90 minutes allocated before Wednesday deadline
    const reactBlocks = planResult.scheduleBlocks.filter((b) => b.taskId === reactAssignment.id);
    const reactMins = reactBlocks.reduce(
      (sum, b) => sum + Math.round((b.endTime.getTime() - b.startTime.getTime()) / 60000),
      0
    );
    assert(reactMins === 90, 'React Assignment has exactly 90 minutes scheduled');
    assert(
      reactBlocks.every((b) => b.endTime <= new Date('2026-09-16T22:00:00.000Z')),
      'React Assignment finished before Wednesday 22:00 deadline'
    );

    // 5. Check database persistence
    const persistedBlocks = await prisma.scheduleBlock.findMany({
      where: { userId: testUser.id },
    });
    assert(
      persistedBlocks.length === planResult.scheduleBlocks.length,
      'Blocks correctly persisted in PostgreSQL database'
    );

    // Clean up test user
    await prisma.user.delete({ where: { id: testUser.id } });
  }

  console.log(`\n🎉 Phase 2 Deterministic Scheduler Engine Test Suite Complete: ${passed}/${total} assertions passed!`);
}

runAllPhase2Tests()
  .catch((err) => {
    console.error('Test execution failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
