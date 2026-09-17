import {
  EnergyPattern,
  TaskPriority,
  TaskStatus,
  ScheduleBlockType,
  ScheduleBlockSource,
  TaskType,
} from '@prisma/client';
import { ConstraintSchedulerEngine } from '../src/engines/scheduler/scheduler.engine.js';
import { TaskWithDetails } from '../src/engines/scheduler/types.js';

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

function createMockTask(overrides: Partial<TaskWithDetails> & { id: string; title: string }): TaskWithDetails {
  return {
    id: overrides.id,
    userId: overrides.userId || 'u-1',
    goalId: overrides.goalId ?? null,
    courseId: overrides.courseId ?? null,
    title: overrides.title,
    description: overrides.description ?? null,
    category: overrides.category ?? ('OTHER' as any),
    taskType: overrides.taskType ?? TaskType.STUDY,
    estimatedDuration: overrides.estimatedDuration ?? overrides.estimatedDurationMinutes ?? 30,
    estimatedDurationMinutes: overrides.estimatedDurationMinutes ?? overrides.estimatedDuration ?? 30,
    actualDurationMinutes: overrides.actualDurationMinutes ?? null,
    priority: overrides.priority ?? TaskPriority.MEDIUM,
    status: overrides.status ?? TaskStatus.PENDING,
    deadline: overrides.deadline ?? overrides.dueDate ?? null,
    dueDate: overrides.dueDate ?? overrides.deadline ?? null,
    preferredTime: overrides.preferredTime ?? ('ANY' as any),
    difficulty: overrides.difficulty ?? ('MEDIUM' as any),
    completedAt: overrides.completedAt ?? null,
    createdAt: overrides.createdAt ?? new Date(),
    updatedAt: overrides.updatedAt ?? new Date(),
    course: overrides.course,
    goal: overrides.goal,
  };
}

async function runSchedulerTests() {
  console.log('🧪 Running ConstraintSchedulerEngine Comprehensive Unit Test Suite...\n');

  const basePreferences: any = {
    id: 'pref-1',
    userId: 'u-1',
    workHoursStart: '09:00',
    workHoursEnd: '17:00',
    workDays: '1,2,3,4,5',
    energyPattern: EnergyPattern.MORNING_BIRD,
    autonomyLevel: 'SUGGEST_ONLY' as any,
    replanSensitivity: 'MEDIUM' as any,
    notificationsEnabled: true,
  };

  const testStartDate = new Date('2026-09-01T00:00:00.000Z'); // A Tuesday

  // ----------------------------------------------------
  // TEST 1: Priority Ordering (URGENT > HIGH > MEDIUM > LOW)
  // ----------------------------------------------------
  console.log('--- 1. Priority Ordering ---');
  {
    const tasks: TaskWithDetails[] = [
      createMockTask({
        id: 't-low',
        title: 'Low Priority Task',
        priority: TaskPriority.LOW,
        estimatedDurationMinutes: 60,
        taskType: TaskType.GENERAL,
      }),
      createMockTask({
        id: 't-urgent',
        title: 'Urgent Task',
        priority: TaskPriority.URGENT,
        estimatedDurationMinutes: 60,
        taskType: TaskType.PRACTICE,
      }),
      createMockTask({
        id: 't-high',
        title: 'High Priority Task',
        priority: TaskPriority.HIGH,
        estimatedDurationMinutes: 60,
        taskType: TaskType.STUDY,
      }),
    ];

    const result = ConstraintSchedulerEngine.calculateSchedule({
      tasks,
      existingBlocks: [],
      preferences: basePreferences,
      startDate: testStartDate,
      daysToSchedule: 1,
    });

    assert(result.placedBlocks.length === 3, 'All 3 tasks placed in single day');
    assert(result.placedBlocks[0]!.taskId === 't-urgent', 'URGENT task placed first at 09:00');
    assert(result.placedBlocks[1]!.taskId === 't-high', 'HIGH task placed second at 10:00');
    assert(result.placedBlocks[2]!.taskId === 't-low', 'LOW task placed third at 11:00');
  }

  // ----------------------------------------------------
  // TEST 2: Due-Date Ordering (Earlier due dates placed first)
  // ----------------------------------------------------
  console.log('\n--- 2. Due-Date Ordering ---');
  {
    const tasks: TaskWithDetails[] = [
      createMockTask({
        id: 't-due-later',
        title: 'Due Later Task',
        priority: TaskPriority.HIGH,
        estimatedDurationMinutes: 60,
        taskType: TaskType.STUDY,
        dueDate: new Date('2026-09-05T18:00:00.000Z'),
      }),
      createMockTask({
        id: 't-due-sooner',
        title: 'Due Sooner Task',
        priority: TaskPriority.HIGH,
        estimatedDurationMinutes: 60,
        taskType: TaskType.STUDY,
        dueDate: new Date('2026-09-02T18:00:00.000Z'),
      }),
    ];

    const result = ConstraintSchedulerEngine.calculateSchedule({
      tasks,
      existingBlocks: [],
      preferences: basePreferences,
      startDate: testStartDate,
      daysToSchedule: 2,
    });

    assert(result.placedBlocks.length === 2, 'Both tasks scheduled');
    assert(
      result.placedBlocks[0]!.taskId === 't-due-sooner',
      'Task with sooner due date is placed before task with later due date'
    );
  }

  // ----------------------------------------------------
  // TEST 3: Conflicting Events (Existing blocks avoided)
  // ----------------------------------------------------
  console.log('\n--- 3. Conflicting External Events ---');
  {
    // Existing fixed external meeting from 09:00 to 11:00
    const meetingStart = new Date(testStartDate);
    meetingStart.setHours(9, 0, 0, 0);
    const meetingEnd = new Date(testStartDate);
    meetingEnd.setHours(11, 0, 0, 0);

    const existingBlocks: any[] = [
      {
        id: 'blk-meeting',
        userId: 'u-1',
        taskId: null,
        title: 'External Sync Meeting',
        startTime: meetingStart,
        endTime: meetingEnd,
        type: ScheduleBlockType.EXTERNAL,
        source: ScheduleBlockSource.CALENDAR_SYNC,
        isLocked: true,
        reason: 'External meeting',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    const tasks: TaskWithDetails[] = [
      createMockTask({
        id: 't-focus',
        title: 'Deep Focus Block',
        priority: TaskPriority.HIGH,
        estimatedDurationMinutes: 90,
        taskType: TaskType.STUDY,
      }),
    ];

    const result = ConstraintSchedulerEngine.calculateSchedule({
      tasks,
      existingBlocks,
      preferences: basePreferences,
      startDate: testStartDate,
      daysToSchedule: 1,
    });

    assert(result.placedBlocks.length === 1, 'Task placed successfully');
    const placed = result.placedBlocks[0]!;
    assert(
      placed.startTime.getHours() === 11,
      'Task placed immediately after existing meeting at 11:00'
    );
    assert(
      placed.endTime.getHours() === 12 && placed.endTime.getMinutes() === 30,
      'Task duration is 90 mins ending at 12:30'
    );
  }

  // ----------------------------------------------------
  // TEST 4: Energy-Window Scheduling (Morning Bird vs Night Owl)
  // ----------------------------------------------------
  console.log('\n--- 4. Energy-Window Scheduling & Explanations ---');
  {
    const morningPrefs: any = {
      ...basePreferences,
      workHoursStart: '08:00',
      workHoursEnd: '20:00',
      energyPattern: EnergyPattern.MORNING_BIRD,
    };

    const nightOwlPrefs: any = {
      ...basePreferences,
      workHoursStart: '12:00',
      workHoursEnd: '23:00',
      energyPattern: EnergyPattern.NIGHT_OWL,
    };

    const task: TaskWithDetails = createMockTask({
      id: 't-energy-test',
      title: 'High Focus Problem Solving',
      priority: TaskPriority.HIGH,
      estimatedDurationMinutes: 60,
      taskType: TaskType.PRACTICE,
    });

    const morningResult = ConstraintSchedulerEngine.calculateSchedule({
      tasks: [task],
      existingBlocks: [],
      preferences: morningPrefs,
      startDate: testStartDate,
      daysToSchedule: 1,
    });

    assert(
      morningResult.placedBlocks[0]!.startTime.getHours() === 8,
      'Morning Bird schedules in morning focus window'
    );
    assert(
      morningResult.placedBlocks[0]!.reason.includes('morning focus period'),
      'Morning Bird reason mentions morning focus period'
    );

    const nightOwlResult = ConstraintSchedulerEngine.calculateSchedule({
      tasks: [task],
      existingBlocks: [],
      preferences: nightOwlPrefs,
      startDate: testStartDate,
      daysToSchedule: 1,
    });

    assert(
      nightOwlResult.placedBlocks.length === 1,
      'Night Owl task placed successfully'
    );
    assert(
      nightOwlResult.placedBlocks[0]!.startTime.getHours() >= 12,
      'Night Owl schedules within evening/afternoon work hours'
    );
  }

  // ----------------------------------------------------
  // TEST 5: Exam Urgency Scheduling
  // ----------------------------------------------------
  console.log('\n--- 5. Course Exam Urgency ---');
  {
    // Course with exam in 2 days
    const examDate = new Date(testStartDate);
    examDate.setDate(examDate.getDate() + 2);

    const tasks: TaskWithDetails[] = [
      createMockTask({
        id: 't-general',
        title: 'General Project Work',
        priority: TaskPriority.HIGH,
        estimatedDurationMinutes: 60,
        taskType: TaskType.GENERAL,
      }),
      createMockTask({
        id: 't-exam-study',
        title: 'Distributed Systems Exam Prep',
        priority: TaskPriority.HIGH,
        estimatedDurationMinutes: 60,
        taskType: TaskType.REVISION,
        goalId: 'g-1',
        courseId: 'c-1',
        course: {
          id: 'c-1',
          userId: 'u-1',
          name: 'Distributed Systems',
          description: null,
          code: 'CS401',
          credits: 4.0,
          examDate: examDate,
          color: '#6366f1',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      }),
    ];

    const result = ConstraintSchedulerEngine.calculateSchedule({
      tasks,
      existingBlocks: [],
      preferences: basePreferences,
      startDate: testStartDate,
      daysToSchedule: 1,
    });

    assert(result.placedBlocks.length === 2, 'Both tasks placed');
    assert(
      result.placedBlocks[0]!.taskId === 't-exam-study',
      'Task with upcoming course exam scheduled before general task of same priority'
    );
    assert(
      result.placedBlocks[0]!.reason.includes('CS401 exam is in 2 day(s)'),
      `Reason explicitly mentions course exam countdown: "${result.placedBlocks[0]!.reason}"`
    );
  }

  // ----------------------------------------------------
  // TEST 6: Capacity Constraints & Unplaced Tasks
  // ----------------------------------------------------
  console.log('\n--- 6. Capacity Constraints & Unplaced Tasks ---');
  {
    const tightPrefs: any = {
      ...basePreferences,
      workHoursStart: '09:00',
      workHoursEnd: '11:00',
    };

    const tasks: TaskWithDetails[] = [
      createMockTask({
        id: 't-cap-1',
        title: 'Heavy Study Task 1',
        priority: TaskPriority.HIGH,
        estimatedDurationMinutes: 60,
        taskType: TaskType.STUDY,
      }),
      createMockTask({
        id: 't-cap-2',
        title: 'Heavy Study Task 2',
        priority: TaskPriority.HIGH,
        estimatedDurationMinutes: 60,
        taskType: TaskType.STUDY,
      }),
      createMockTask({
        id: 't-cap-3',
        title: 'Overflow Study Task 3',
        priority: TaskPriority.LOW,
        estimatedDurationMinutes: 60,
        taskType: TaskType.GENERAL,
      }),
    ];

    const result = ConstraintSchedulerEngine.calculateSchedule({
      tasks,
      existingBlocks: [],
      preferences: tightPrefs,
      startDate: testStartDate,
      daysToSchedule: 1,
    });

    assert(result.placedBlocks.length === 2, 'First 2 tasks placed in available 2 hours');
    assert(result.unplacedTasks.length === 1, '1 task unplaced due to capacity constraint');
    assert(result.unplacedTasks[0]!.task.id === 't-cap-3', 'Low priority task is the unplaced task');
  }

  // ----------------------------------------------------
  // TEST 7: Schedule Quality Score & Factors
  // ----------------------------------------------------
  console.log('\n--- 7. Schedule Quality Score ---');
  {
    const tasks: TaskWithDetails[] = [
      createMockTask({
        id: 't-q-1',
        title: 'Exam Practice',
        priority: TaskPriority.URGENT,
        estimatedDurationMinutes: 60,
        taskType: TaskType.PRACTICE,
      }),
    ];

    const result = ConstraintSchedulerEngine.calculateSchedule({
      tasks,
      existingBlocks: [],
      preferences: basePreferences,
      startDate: testStartDate,
      daysToSchedule: 1,
    });

    assert(typeof result.qualityScore.overallScore === 'number', 'Quality score is a number');
    assert(result.qualityScore.overallScore >= 70, 'Quality score is in high optimization range');
    assert(result.qualityScore.factors.length > 0, 'Quality score includes explanatory factor breakdown');
  }

  // ----------------------------------------------------
  // TEST 8: Deterministic Replanning of Missed Tasks
  // ----------------------------------------------------
  console.log('\n--- 8. Deterministic Replanning ---');
  {
    const missedTask = createMockTask({
      id: 't-missed-1',
      title: 'Missed Revision Session',
      priority: TaskPriority.HIGH,
      estimatedDurationMinutes: 60,
      taskType: TaskType.REVISION,
    });

    const replanResult = ConstraintSchedulerEngine.replanMissedTask({
      task: missedTask,
      existingBlocks: [],
      preferences: basePreferences,
      fromTime: testStartDate,
      horizonDays: 3,
    });

    assert(replanResult.suggestedPlacement !== null, 'Missed task found replanned placement');
    assert(replanResult.reason.length > 0, 'Replan result provides explanatory reason');
  }

  // ----------------------------------------------------
  // TEST 9: Duplicate Deadlines Tie-Breaking
  // ----------------------------------------------------
  console.log('\n--- 9. Duplicate Deadlines Tie-Breaking ---');
  {
    const sameDueDate = new Date('2026-09-03T18:00:00.000Z');
    const tasks: TaskWithDetails[] = [
      createMockTask({
        id: 't-tie-low',
        title: 'Low Priority Same Deadline',
        priority: TaskPriority.LOW,
        estimatedDurationMinutes: 60,
        dueDate: sameDueDate,
      }),
      createMockTask({
        id: 't-tie-urgent',
        title: 'Urgent Same Deadline',
        priority: TaskPriority.URGENT,
        estimatedDurationMinutes: 60,
        dueDate: sameDueDate,
      }),
    ];

    const result = ConstraintSchedulerEngine.calculateSchedule({
      tasks,
      existingBlocks: [],
      preferences: basePreferences,
      startDate: testStartDate,
      daysToSchedule: 1,
    });

    assert(result.placedBlocks[0]!.taskId === 't-tie-urgent', 'Tie broken in favor of higher priority');
  }

  // ----------------------------------------------------
  // TEST 10: Non-Work-Days Filtering
  // ----------------------------------------------------
  console.log('\n--- 10. Non-Work-Days Filtering ---');
  {
    // Start on a Saturday (2026-09-05) with Monday-Friday preferences
    const saturdayDate = new Date('2026-09-05T00:00:00.000Z');
    const task = createMockTask({
      id: 't-weekend',
      title: 'Weekday Study Task',
      priority: TaskPriority.HIGH,
      estimatedDurationMinutes: 60,
    });

    const result = ConstraintSchedulerEngine.calculateSchedule({
      tasks: [task],
      existingBlocks: [],
      preferences: basePreferences, // workDays: 1,2,3,4,5
      startDate: saturdayDate,
      daysToSchedule: 3, // Sat, Sun, Mon
    });

    assert(result.placedBlocks.length === 1, 'Task placed on next available working day');
    const placedDay = result.placedBlocks[0]!.startTime.getDay();
    assert(placedDay === 1, 'Task placed on Monday (Day 1) skipping Saturday and Sunday');
  }

  console.log(`\n🎉 Scheduler Unit Tests Finished: ${passed}/${total} assertions passed!`);
}

runSchedulerTests().catch((e) => {
  console.error('Test run failed:', e);
  process.exit(1);
});
