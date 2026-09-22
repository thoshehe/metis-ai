import { prisma } from '../src/core/database/prisma.js';
import { GoalPlanningService } from '../src/modules/goals/goalPlanning.service.js';
import { ReplanningService } from '../src/modules/planner/replanning.service.js';
import { config } from '../src/config/env.js';
import {
  PrimaryStruggle,
  EnergyPattern,
  TaskPriority,
  TaskStatus,
  TaskCategory,
  ScheduleBlockStatus,
  ScheduleBlockType,
  ScheduleBlockSource,
  ReplanTrigger,
  DayOfWeek,
} from '@prisma/client';

// Use mock AI provider for deterministic struggle heuristic evaluation
config.ai.provider = 'mock';

let totalAssertions = 0;
let passedAssertions = 0;

function verify(condition: boolean, description: string, details?: string) {
  totalAssertions++;
  if (condition) {
    passedAssertions++;
    console.log(`  ✅ [PASS] ${description}`);
  } else {
    console.error(`  ❌ [FAIL] ${description}`);
    if (details) console.error(`     Details: ${details}`);
    throw new Error(`Assertion failed: ${description}`);
  }
}

async function runStruggleConditionedPlanningTests() {
  console.log('===============================================================');
  console.log('🧪 RUNNING PHASE 3C STRUGGLE-CONDITIONED PLANNING INTEGRATION TEST');
  console.log('===============================================================');

  const timestamp = Date.now();
  const testUserIds: string[] = [];

  try {
    // -------------------------------------------------------------------------
    // 1. Create 4 test users with distinct primaryStruggle preferences
    // -------------------------------------------------------------------------
    console.log('\n--- 1. Setting up test users with distinct struggle profiles ---');

    const userProcrastination = await prisma.user.create({
      data: {
        email: `procrastination_${timestamp}@capstone.test`,
        passwordHash: 'hashed_pw',
        name: 'Procrastination User',
        timezone: 'UTC',
        isOnboardingCompleted: true,
        preferences: {
          create: {
            primaryStruggle: PrimaryStruggle.PROCRASTINATION,
            energyPattern: EnergyPattern.MORNING_BIRD,
            workHoursStart: '09:00',
            workHoursEnd: '17:00',
            workDays: '1,2,3,4,5',
          },
        },
      },
      include: { preferences: true },
    });
    testUserIds.push(userProcrastination.id);

    const userAnxiety = await prisma.user.create({
      data: {
        email: `anxiety_${timestamp}@capstone.test`,
        passwordHash: 'hashed_pw',
        name: 'Deadline Anxiety User',
        timezone: 'UTC',
        isOnboardingCompleted: true,
        preferences: {
          create: {
            primaryStruggle: PrimaryStruggle.DEADLINE_ANXIETY,
            energyPattern: EnergyPattern.MORNING_BIRD,
            workHoursStart: '09:00',
            workHoursEnd: '17:00',
            workDays: '1,2,3,4,5',
          },
        },
      },
      include: { preferences: true },
    });
    testUserIds.push(userAnxiety.id);

    const userExecutive = await prisma.user.create({
      data: {
        email: `executive_${timestamp}@capstone.test`,
        passwordHash: 'hashed_pw',
        name: 'Executive Dysfunction User',
        timezone: 'UTC',
        isOnboardingCompleted: true,
        preferences: {
          create: {
            primaryStruggle: PrimaryStruggle.EXECUTIVE_DYSFUNCTION,
            energyPattern: EnergyPattern.MORNING_BIRD,
            workHoursStart: '09:00',
            workHoursEnd: '17:00',
            workDays: '1,2,3,4,5',
          },
        },
      },
      include: { preferences: true },
    });
    testUserIds.push(userExecutive.id);

    const userEnergy = await prisma.user.create({
      data: {
        email: `energy_${timestamp}@capstone.test`,
        passwordHash: 'hashed_pw',
        name: 'Inconsistent Energy User',
        timezone: 'UTC',
        isOnboardingCompleted: true,
        preferences: {
          create: {
            primaryStruggle: PrimaryStruggle.INCONSISTENT_ENERGY,
            energyPattern: EnergyPattern.MORNING_BIRD,
            workHoursStart: '09:00',
            workHoursEnd: '17:00',
            workDays: '1,2,3,4,5',
          },
        },
      },
      include: { preferences: true },
    });
    testUserIds.push(userEnergy.id);

    verify(
      userProcrastination.preferences?.primaryStruggle === PrimaryStruggle.PROCRASTINATION,
      'User 1 configured with PROCRASTINATION'
    );
    verify(
      userAnxiety.preferences?.primaryStruggle === PrimaryStruggle.DEADLINE_ANXIETY,
      'User 2 configured with DEADLINE_ANXIETY'
    );
    verify(
      userExecutive.preferences?.primaryStruggle === PrimaryStruggle.EXECUTIVE_DYSFUNCTION,
      'User 3 configured with EXECUTIVE_DYSFUNCTION'
    );
    verify(
      userEnergy.preferences?.primaryStruggle === PrimaryStruggle.INCONSISTENT_ENERGY,
      'User 4 configured with INCONSISTENT_ENERGY'
    );

    // -------------------------------------------------------------------------
    // 2. Goal Decomposition: Same Goal, Divergent Output by Struggle Type
    // -------------------------------------------------------------------------
    console.log('\n--- 2. Decomposing the exact same goal for different struggle types ---');

    const targetDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000); // 14 days out
    const goalTitle = 'Master Data Structures & Algorithms Exam';

    // Create identical goal records for users
    const goalProc = await prisma.goal.create({
      data: {
        userId: userProcrastination.id,
        title: goalTitle,
        description: 'Comprehensive study and practice for final exam',
        targetDate,
      },
    });

    const goalAnx = await prisma.goal.create({
      data: {
        userId: userAnxiety.id,
        title: goalTitle,
        description: 'Comprehensive study and practice for final exam',
        targetDate,
      },
    });

    const goalExec = await prisma.goal.create({
      data: {
        userId: userExecutive.id,
        title: goalTitle,
        description: 'Comprehensive study and practice for final exam',
        targetDate,
      },
    });

    const goalNrg = await prisma.goal.create({
      data: {
        userId: userEnergy.id,
        title: goalTitle,
        description: 'Comprehensive study and practice for final exam',
        targetDate,
      },
    });

    const decProc = await GoalPlanningService.decomposeGoal(userProcrastination.id, goalProc.id, { autoPersist: false });
    const decAnx = await GoalPlanningService.decomposeGoal(userAnxiety.id, goalAnx.id, { autoPersist: false });
    const decExec = await GoalPlanningService.decomposeGoal(userExecutive.id, goalExec.id, { autoPersist: false });
    const decNrg = await GoalPlanningService.decomposeGoal(userEnergy.id, goalNrg.id, { autoPersist: false });

    // Assert Task Counts are genuinely different
    verify(
      decProc.tasks.length === 6,
      `PROCRASTINATION produced 6 front-loaded tasks (got ${decProc.tasks.length})`
    );
    verify(
      decExec.tasks.length === 7,
      `EXECUTIVE_DYSFUNCTION produced 7 granular subtasks (got ${decExec.tasks.length})`
    );
    verify(
      decAnx.tasks.length === 5,
      `DEADLINE_ANXIETY produced 5 buffer-padded milestone tasks (got ${decAnx.tasks.length})`
    );
    verify(
      decNrg.tasks.length === 5,
      `INCONSISTENT_ENERGY produced 5 alternating stamina tasks (got ${decNrg.tasks.length})`
    );

    // Assert PROCRASTINATION has a low-friction front-loaded starter milestone
    const firstProcTask = decProc.tasks[0]!;
    verify(
      firstProcTask.title.toLowerCase().includes('quick-start') && firstProcTask.estimatedDurationMinutes <= 20,
      `PROCRASTINATION front-loads low-friction starter milestone: "${firstProcTask.title}" (${firstProcTask.estimatedDurationMinutes}m)`
    );

    // Assert EXECUTIVE_DYSFUNCTION has granular, small-scope sequential subtasks
    const avgExecDuration = decExec.tasks.reduce((sum, t) => sum + t.estimatedDurationMinutes, 0) / decExec.tasks.length;
    verify(
      avgExecDuration <= 25,
      `EXECUTIVE_DYSFUNCTION maintains small average duration (${avgExecDuration.toFixed(1)}m <= 25m)`
    );
    verify(
      decExec.tasks[0]?.title.startsWith('Step 1:') && decExec.tasks[1]?.title.startsWith('Step 2:'),
      'EXECUTIVE_DYSFUNCTION provides sequential single-action step labeling'
    );

    // Assert DEADLINE_ANXIETY includes visible buffer / cushion tasks
    const hasBreathingSpace = decAnx.tasks.some(
      (t) => t.title.toLowerCase().includes('slack') || t.title.toLowerCase().includes('cushion') || t.title.toLowerCase().includes('breathing')
    );
    verify(
      hasBreathingSpace,
      'DEADLINE_ANXIETY embeds visible slack/cushion buffer milestones in task breakdown'
    );

    // Assert INCONSISTENT_ENERGY includes alternating energy modules
    const hasLowHighEnergy = decNrg.tasks.some((t) => t.title.includes('Low-Energy')) && decNrg.tasks.some((t) => t.title.includes('High-Energy'));
    verify(
      hasLowHighEnergy,
      'INCONSISTENT_ENERGY decomposes into alternating cognitive energy levels'
    );

    // Assert Backward-Derived Deadlines: PROCRASTINATION enforces earlier internal deadlines (35% buffer) than DEADLINE_ANXIETY (30% buffer)
    const procLastTaskDeadline = new Date(decProc.tasks[decProc.tasks.length - 1]!.deadline!).getTime();
    const anxLastTaskDeadline = new Date(decAnx.tasks[decAnx.tasks.length - 1]!.deadline!).getTime();
    verify(
      procLastTaskDeadline < anxLastTaskDeadline,
      `PROCRASTINATION derived earlier internal deadline (${new Date(procLastTaskDeadline).toISOString()}) than DEADLINE_ANXIETY (${new Date(anxLastTaskDeadline).toISOString()})`
    );

    // -------------------------------------------------------------------------
    // 3. Replanning: Same Missed-Task Scenario, Divergent Timing & Pacing
    // -------------------------------------------------------------------------
    console.log('\n--- 3. Testing replan response divergence for same missed-task scenario ---');

    const baseMonday = new Date(Date.UTC(2026, 8, 28, 9, 0, 0, 0)); // Mon Sep 28 2026 09:00 UTC
    const baseMondayEnd = new Date(Date.UTC(2026, 8, 28, 17, 0, 0, 0)); // 17:00 UTC

    // Seed availability for User A (PROCRASTINATION) and User B (DEADLINE_ANXIETY)
    await prisma.availability.createMany({
      data: [
        {
          userId: userProcrastination.id,
          dayOfWeek: DayOfWeek.MONDAY,
          startTime: baseMonday,
          endTime: baseMondayEnd,
        },
        {
          userId: userAnxiety.id,
          dayOfWeek: DayOfWeek.MONDAY,
          startTime: baseMonday,
          endTime: baseMondayEnd,
        },
        {
          userId: userExecutive.id,
          dayOfWeek: DayOfWeek.MONDAY,
          startTime: baseMonday,
          endTime: baseMondayEnd,
        },
      ],
    });

    // Create 2 identical tasks (60 mins each) for User A and User B
    const taskA1 = await prisma.task.create({
      data: {
        userId: userProcrastination.id,
        title: 'Task Alpha',
        category: TaskCategory.STUDY,
        priority: TaskPriority.HIGH,
        status: TaskStatus.PENDING,
        estimatedDurationMinutes: 60,
      },
    });
    const taskA2 = await prisma.task.create({
      data: {
        userId: userProcrastination.id,
        title: 'Task Beta',
        category: TaskCategory.STUDY,
        priority: TaskPriority.HIGH,
        status: TaskStatus.PENDING,
        estimatedDurationMinutes: 60,
      },
    });

    const taskB1 = await prisma.task.create({
      data: {
        userId: userAnxiety.id,
        title: 'Task Alpha',
        category: TaskCategory.STUDY,
        priority: TaskPriority.HIGH,
        status: TaskStatus.PENDING,
        estimatedDurationMinutes: 60,
      },
    });
    const taskB2 = await prisma.task.create({
      data: {
        userId: userAnxiety.id,
        title: 'Task Beta',
        category: TaskCategory.STUDY,
        priority: TaskPriority.HIGH,
        status: TaskStatus.PENDING,
        estimatedDurationMinutes: 60,
      },
    });

    // Seed existing block for task 1 that is missed
    const blockA1 = await prisma.scheduleBlock.create({
      data: {
        userId: userProcrastination.id,
        taskId: taskA1.id,
        title: taskA1.title,
        startTime: new Date(Date.UTC(2026, 8, 28, 9, 0, 0, 0)),
        endTime: new Date(Date.UTC(2026, 8, 28, 10, 0, 0, 0)),
        status: ScheduleBlockStatus.PLANNED,
        type: ScheduleBlockType.FLEXIBLE,
        source: ScheduleBlockSource.AI,
        reason: 'Planned initial session',
      },
    });

    const blockB1 = await prisma.scheduleBlock.create({
      data: {
        userId: userAnxiety.id,
        taskId: taskB1.id,
        title: taskB1.title,
        startTime: new Date(Date.UTC(2026, 8, 28, 9, 0, 0, 0)),
        endTime: new Date(Date.UTC(2026, 8, 28, 10, 0, 0, 0)),
        status: ScheduleBlockStatus.PLANNED,
        type: ScheduleBlockType.FLEXIBLE,
        source: ScheduleBlockSource.AI,
        reason: 'Planned initial session',
      },
    });

    // Replan missed task for User A (PROCRASTINATION) and User B (DEADLINE_ANXIETY)
    const replanA = await ReplanningService.replanSchedule(userProcrastination.id, {
      trigger: ReplanTrigger.MISSED_TASK,
      scheduleBlockId: blockA1.id,
      startDate: baseMonday,
      endDate: baseMondayEnd,
    });

    const replanB = await ReplanningService.replanSchedule(userAnxiety.id, {
      trigger: ReplanTrigger.MISSED_TASK,
      scheduleBlockId: blockB1.id,
      startDate: baseMonday,
      endDate: baseMondayEnd,
    });

    // Both users scheduled both tasks
    verify(replanA.scheduleBlocks.length === 2, 'User A (PROCRASTINATION) scheduled 2 tasks');
    verify(replanB.scheduleBlocks.length === 2, 'User B (DEADLINE_ANXIETY) scheduled 2 tasks');

    // Calculate buffer between Block 1 and Block 2 for both users
    const aBlock1 = replanA.scheduleBlocks[0]!;
    const aBlock2 = replanA.scheduleBlocks[1]!;
    const aBufferMinutes = Math.round((new Date(aBlock2.startTime).getTime() - new Date(aBlock1.endTime).getTime()) / 60000);

    const bBlock1 = replanB.scheduleBlocks[0]!;
    const bBlock2 = replanB.scheduleBlocks[1]!;
    const bBufferMinutes = Math.round((new Date(bBlock2.startTime).getTime() - new Date(bBlock1.endTime).getTime()) / 60000);

    verify(
      aBufferMinutes === 10,
      `User A (PROCRASTINATION) replan spacing has tight 10m buffer (got ${aBufferMinutes}m)`
    );
    verify(
      bBufferMinutes === 30,
      `User B (DEADLINE_ANXIETY) replan spacing has generous 30m visible slack buffer (got ${bBufferMinutes}m)`
    );
    verify(
      new Date(bBlock2.startTime).getTime() > new Date(aBlock2.startTime).getTime(),
      `User B task 2 starts later (${new Date(bBlock2.startTime).toISOString()}) than User A task 2 (${new Date(aBlock2.startTime).toISOString()}) due to visible cushion slack`
    );

    // -------------------------------------------------------------------------
    // 4. Replanning: Executive Dysfunction Pacing Concurrency Cap
    // -------------------------------------------------------------------------
    console.log('\n--- 4. Testing Executive Dysfunction pacing concurrency cap ---');

    // Create 4 tasks for User C (EXECUTIVE_DYSFUNCTION)
    await Promise.all([
      prisma.task.create({ data: { userId: userExecutive.id, title: 'Exec Task 1', priority: TaskPriority.HIGH, status: TaskStatus.PENDING, estimatedDurationMinutes: 45 } }),
      prisma.task.create({ data: { userId: userExecutive.id, title: 'Exec Task 2', priority: TaskPriority.HIGH, status: TaskStatus.PENDING, estimatedDurationMinutes: 45 } }),
      prisma.task.create({ data: { userId: userExecutive.id, title: 'Exec Task 3', priority: TaskPriority.MEDIUM, status: TaskStatus.PENDING, estimatedDurationMinutes: 45 } }),
      prisma.task.create({ data: { userId: userExecutive.id, title: 'Exec Task 4', priority: TaskPriority.LOW, status: TaskStatus.PENDING, estimatedDurationMinutes: 45 } }),
    ]);

    const replanC = await ReplanningService.replanSchedule(userExecutive.id, {
      trigger: ReplanTrigger.MANUAL,
      startDate: baseMonday,
      endDate: baseMondayEnd,
    });

    verify(
      replanC.scheduleBlocks.length === 2,
      `User C (EXECUTIVE_DYSFUNCTION) schedule capped at top 2 immediate tasks to prevent cognitive overload (got ${replanC.scheduleBlocks.length})`
    );
    verify(
      replanC.unscheduledTasks.length === 2,
      `User C (EXECUTIVE_DYSFUNCTION) has 2 deferred tasks in unscheduled queue (got ${replanC.unscheduledTasks.length})`
    );
    verify(
      replanC.unscheduledTasks.some((u) => u.details?.includes('Executive dysfunction pacing')),
      'User C unscheduled tasks report explicit executive dysfunction pacing rationale'
    );

    console.log('\n===============================================================');
    console.log(`🎉 ALL PHASE 3C ACCEPTANCE TESTS PASSED (${passedAssertions}/${totalAssertions})`);
    console.log('===============================================================');
  } finally {
    console.log('\nCleaning up test artifacts and users...');
    for (const uid of testUserIds) {
      await prisma.scheduleBlock.deleteMany({ where: { userId: uid } });
      await prisma.replanEvent.deleteMany({ where: { userId: uid } });
      await prisma.task.deleteMany({ where: { userId: uid } });
      await prisma.goal.deleteMany({ where: { userId: uid } });
      await prisma.availability.deleteMany({ where: { userId: uid } });
      await prisma.userPreferences.deleteMany({ where: { userId: uid } });
      await prisma.user.deleteMany({ where: { id: uid } });
    }
    console.log('Teardown complete.');
  }
}

runStruggleConditionedPlanningTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Test execution error:', err);
    process.exit(1);
  });
