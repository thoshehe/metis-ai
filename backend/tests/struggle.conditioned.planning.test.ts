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
import {
  resolveStruggleStrategy,
  DEFAULT_PLANNING_STRATEGY,
  STRUGGLE_STRATEGY_CONFIGS,
} from '../src/modules/planner/struggleStrategies.js';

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
  console.log('🧪 RUNNING PHASE 3D ADAPTIVE PLANNING HARDENING INTEGRATION TEST');
  console.log('===============================================================');

  const timestamp = Date.now();
  const testUserIds: string[] = [];

  try {
    // -------------------------------------------------------------------------
    // 1. Create test users with distinct struggle profiles (including OTHER & null)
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

    const userOther = await prisma.user.create({
      data: {
        email: `other_${timestamp}@capstone.test`,
        passwordHash: 'hashed_pw',
        name: 'Other Struggle User',
        timezone: 'UTC',
        isOnboardingCompleted: true,
        preferences: {
          create: {
            primaryStruggle: PrimaryStruggle.OTHER,
            energyPattern: EnergyPattern.MORNING_BIRD,
            workHoursStart: '09:00',
            workHoursEnd: '17:00',
            workDays: '1,2,3,4,5',
          },
        },
      },
      include: { preferences: true },
    });
    testUserIds.push(userOther.id);

    const userNone = await prisma.user.create({
      data: {
        email: `none_${timestamp}@capstone.test`,
        passwordHash: 'hashed_pw',
        name: 'No Struggle User',
        timezone: 'UTC',
        isOnboardingCompleted: true,
        preferences: {
          create: {
            energyPattern: EnergyPattern.MORNING_BIRD,
            workHoursStart: '09:00',
            workHoursEnd: '17:00',
            workDays: '1,2,3,4,5',
          },
        },
      },
      include: { preferences: true },
    });
    testUserIds.push(userNone.id);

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
    verify(
      userOther.preferences?.primaryStruggle === PrimaryStruggle.OTHER,
      'User 5 configured with OTHER'
    );
    verify(
      userNone.preferences?.primaryStruggle === null,
      'User 6 configured with null primaryStruggle'
    );

    // -------------------------------------------------------------------------
    // 2. Goal Decomposition: Same Goal, Divergent Output by Struggle Type
    // -------------------------------------------------------------------------
    console.log('\n--- 2. Decomposing the exact same goal for different struggle types ---');

    const targetDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000); // 14 days out
    const goalTitle = 'Master Data Structures & Algorithms Exam';

    const goalProc = await prisma.goal.create({
      data: { userId: userProcrastination.id, title: goalTitle, description: 'Exam prep', targetDate },
    });
    const goalAnx = await prisma.goal.create({
      data: { userId: userAnxiety.id, title: goalTitle, description: 'Exam prep', targetDate },
    });
    const goalExec = await prisma.goal.create({
      data: { userId: userExecutive.id, title: goalTitle, description: 'Exam prep', targetDate },
    });
    const goalNrg = await prisma.goal.create({
      data: { userId: userEnergy.id, title: goalTitle, description: 'Exam prep', targetDate },
    });
    const goalOther = await prisma.goal.create({
      data: { userId: userOther.id, title: goalTitle, description: 'Exam prep', targetDate },
    });
    const goalNone = await prisma.goal.create({
      data: { userId: userNone.id, title: goalTitle, description: 'Exam prep', targetDate },
    });

    const fixedNow = new Date();
    const decProc = await GoalPlanningService.decomposeGoal(userProcrastination.id, goalProc.id, { autoPersist: false, now: fixedNow });
    const decAnx = await GoalPlanningService.decomposeGoal(userAnxiety.id, goalAnx.id, { autoPersist: false, now: fixedNow });
    const decExec = await GoalPlanningService.decomposeGoal(userExecutive.id, goalExec.id, { autoPersist: false, now: fixedNow });
    const decNrg = await GoalPlanningService.decomposeGoal(userEnergy.id, goalNrg.id, { autoPersist: false, now: fixedNow });
    const decOther = await GoalPlanningService.decomposeGoal(userOther.id, goalOther.id, { autoPersist: false, now: fixedNow });
    const decNone = await GoalPlanningService.decomposeGoal(userNone.id, goalNone.id, { autoPersist: false, now: fixedNow });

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
    const otherLastTaskDeadline = new Date(decOther.tasks[decOther.tasks.length - 1]!.deadline!).getTime();
    const noneLastTaskDeadline = new Date(decNone.tasks[decNone.tasks.length - 1]!.deadline!).getTime();

    verify(
      procLastTaskDeadline < anxLastTaskDeadline,
      `PROCRASTINATION derived earlier internal deadline (${new Date(procLastTaskDeadline).toISOString()}) than DEADLINE_ANXIETY (${new Date(anxLastTaskDeadline).toISOString()})`
    );

    // Assert OTHER and None fall back to standard decomposition without specialized triggers
    verify(
      !decOther.tasks.some((t) => t.title.toLowerCase().includes('quick-start')),
      'OTHER does not trigger PROCRASTINATION Quick-Start heuristic'
    );
    verify(
      !decOther.tasks.some((t) => t.title.startsWith('Step 1:')),
      'OTHER does not trigger EXECUTIVE_DYSFUNCTION sequential step labeling'
    );
    verify(
      !decOther.tasks.some((t) => t.title.toLowerCase().includes('slack') || t.title.toLowerCase().includes('cushion')),
      'OTHER does not trigger DEADLINE_ANXIETY visible cushion milestone heuristic'
    );
    verify(
      !decNone.tasks.some((t) => t.title.toLowerCase().includes('quick-start')),
      'Null struggle does not trigger PROCRASTINATION Quick-Start heuristic'
    );

    // Assert standard buffer (20%) produces later internal deadline than PROCRASTINATION (35%) and DEADLINE_ANXIETY (30%)
    verify(
      procLastTaskDeadline < otherLastTaskDeadline,
      `OTHER uses standard 20% buffer, yielding later deadline (${new Date(otherLastTaskDeadline).toISOString()}) than PROCRASTINATION 35% (${new Date(procLastTaskDeadline).toISOString()})`
    );
    verify(
      otherLastTaskDeadline === noneLastTaskDeadline,
      'OTHER and Null struggle derive identical standard backward deadlines'
    );

    // -------------------------------------------------------------------------
    // 3. Replanning: Same Missed-Task Scenario, Divergent Timing & Pacing
    // -------------------------------------------------------------------------
    console.log('\n--- 3. Testing replan response divergence for same missed-task scenario ---');

    const baseMonday = new Date(Date.UTC(2026, 8, 28, 9, 0, 0, 0)); // Mon Sep 28 2026 09:00 UTC
    const baseMondayEnd = new Date(Date.UTC(2026, 8, 28, 17, 0, 0, 0)); // 17:00 UTC

    // Seed availability for User A (PROCRASTINATION), User B (DEADLINE_ANXIETY), User C (EXECUTIVE), User E (OTHER)
    await prisma.availability.createMany({
      data: [
        { userId: userProcrastination.id, dayOfWeek: DayOfWeek.MONDAY, startTime: baseMonday, endTime: baseMondayEnd },
        { userId: userAnxiety.id, dayOfWeek: DayOfWeek.MONDAY, startTime: baseMonday, endTime: baseMondayEnd },
        { userId: userExecutive.id, dayOfWeek: DayOfWeek.MONDAY, startTime: baseMonday, endTime: baseMondayEnd },
        { userId: userOther.id, dayOfWeek: DayOfWeek.MONDAY, startTime: baseMonday, endTime: baseMondayEnd },
        { userId: userNone.id, dayOfWeek: DayOfWeek.MONDAY, startTime: baseMonday, endTime: baseMondayEnd },
      ],
    });

    // Create 2 identical tasks (60 mins each) for User A, User B, and User E
    const taskA1 = await prisma.task.create({
      data: { userId: userProcrastination.id, title: 'Task Alpha', category: TaskCategory.STUDY, priority: TaskPriority.HIGH, status: TaskStatus.PENDING, estimatedDurationMinutes: 60 },
    });
    const taskA2 = await prisma.task.create({
      data: { userId: userProcrastination.id, title: 'Task Beta', category: TaskCategory.STUDY, priority: TaskPriority.HIGH, status: TaskStatus.PENDING, estimatedDurationMinutes: 60 },
    });

    const taskB1 = await prisma.task.create({
      data: { userId: userAnxiety.id, title: 'Task Alpha', category: TaskCategory.STUDY, priority: TaskPriority.HIGH, status: TaskStatus.PENDING, estimatedDurationMinutes: 60 },
    });
    const taskB2 = await prisma.task.create({
      data: { userId: userAnxiety.id, title: 'Task Beta', category: TaskCategory.STUDY, priority: TaskPriority.HIGH, status: TaskStatus.PENDING, estimatedDurationMinutes: 60 },
    });

    const taskE1 = await prisma.task.create({
      data: { userId: userOther.id, title: 'Task Alpha', category: TaskCategory.STUDY, priority: TaskPriority.HIGH, status: TaskStatus.PENDING, estimatedDurationMinutes: 60 },
    });
    const taskE2 = await prisma.task.create({
      data: { userId: userOther.id, title: 'Task Beta', category: TaskCategory.STUDY, priority: TaskPriority.HIGH, status: TaskStatus.PENDING, estimatedDurationMinutes: 60 },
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

    const blockE1 = await prisma.scheduleBlock.create({
      data: {
        userId: userOther.id,
        taskId: taskE1.id,
        title: taskE1.title,
        startTime: new Date(Date.UTC(2026, 8, 28, 9, 0, 0, 0)),
        endTime: new Date(Date.UTC(2026, 8, 28, 10, 0, 0, 0)),
        status: ScheduleBlockStatus.PLANNED,
        type: ScheduleBlockType.FLEXIBLE,
        source: ScheduleBlockSource.AI,
        reason: 'Planned initial session',
      },
    });

    // Scoped MISSED_TASK repair: only reschedules the missed block's task without churning unrelated tasks
    const missedReplanA = await ReplanningService.replanSchedule(userProcrastination.id, {
      trigger: ReplanTrigger.MISSED_TASK,
      scheduleBlockId: blockA1.id,
      startDate: baseMonday,
      endDate: baseMondayEnd,
    });

    const missedReplanB = await ReplanningService.replanSchedule(userAnxiety.id, {
      trigger: ReplanTrigger.MISSED_TASK,
      scheduleBlockId: blockB1.id,
      startDate: baseMonday,
      endDate: baseMondayEnd,
    });

    const missedReplanE = await ReplanningService.replanSchedule(userOther.id, {
      trigger: ReplanTrigger.MISSED_TASK,
      scheduleBlockId: blockE1.id,
      startDate: baseMonday,
      endDate: baseMondayEnd,
    });

    verify(
      missedReplanA.scheduleBlocks.length === 1 && missedReplanA.scheduleBlocks[0]!.taskId === taskA1.id,
      'MISSED_TASK repair for User A (PROCRASTINATION) scopes strictly to the missed task'
    );
    verify(
      missedReplanB.scheduleBlocks.length === 1 && missedReplanB.scheduleBlocks[0]!.taskId === taskB1.id,
      'MISSED_TASK repair for User B (DEADLINE_ANXIETY) scopes strictly to the missed task'
    );
    verify(
      missedReplanE.scheduleBlocks.length === 1 && missedReplanE.scheduleBlocks[0]!.taskId === taskE1.id,
      'MISSED_TASK repair for User E (OTHER) scopes strictly to the missed task'
    );

    // Full-window MANUAL replan across both pending/scheduled tasks to verify struggle-conditioned inter-task buffer spacing
    const replanA = await ReplanningService.replanSchedule(userProcrastination.id, {
      trigger: ReplanTrigger.MANUAL,
      startDate: baseMonday,
      endDate: baseMondayEnd,
    });

    const replanB = await ReplanningService.replanSchedule(userAnxiety.id, {
      trigger: ReplanTrigger.MANUAL,
      startDate: baseMonday,
      endDate: baseMondayEnd,
    });

    const replanE = await ReplanningService.replanSchedule(userOther.id, {
      trigger: ReplanTrigger.MANUAL,
      startDate: baseMonday,
      endDate: baseMondayEnd,
    });

    // All users scheduled both tasks (filtering to PLANNED blocks, excluding historical MISSED blockA1)
    const plannedA = replanA.scheduleBlocks.filter((b) => b.status === ScheduleBlockStatus.PLANNED);
    const plannedB = replanB.scheduleBlocks.filter((b) => b.status === ScheduleBlockStatus.PLANNED);
    const plannedE = replanE.scheduleBlocks.filter((b) => b.status === ScheduleBlockStatus.PLANNED);

    verify(plannedA.length === 2, 'User A (PROCRASTINATION) scheduled 2 tasks');
    verify(plannedB.length === 2, 'User B (DEADLINE_ANXIETY) scheduled 2 tasks');
    verify(plannedE.length === 2, 'User E (OTHER) scheduled 2 tasks');

    // Calculate buffer between Block 1 and Block 2 for all users
    const aBlock1 = plannedA[0]!;
    const aBlock2 = plannedA[1]!;
    const aBufferMinutes = Math.round((new Date(aBlock2.startTime).getTime() - new Date(aBlock1.endTime).getTime()) / 60000);

    const bBlock1 = plannedB[0]!;
    const bBlock2 = plannedB[1]!;
    const bBufferMinutes = Math.round((new Date(bBlock2.startTime).getTime() - new Date(bBlock1.endTime).getTime()) / 60000);

    const eBlock1 = plannedE[0]!;
    const eBlock2 = plannedE[1]!;
    const eBufferMinutes = Math.round((new Date(eBlock2.startTime).getTime() - new Date(eBlock1.endTime).getTime()) / 60000);

    verify(
      aBufferMinutes === 10,
      `User A (PROCRASTINATION) replan spacing has tight 10m buffer (got ${aBufferMinutes}m)`
    );
    verify(
      bBufferMinutes === 30,
      `User B (DEADLINE_ANXIETY) replan spacing has generous 30m visible slack buffer (got ${bBufferMinutes}m)`
    );
    verify(
      eBufferMinutes === 10,
      `User E (OTHER) replan spacing uses standard 10m buffer (got ${eBufferMinutes}m)`
    );
    verify(
      new Date(bBlock2.startTime).getTime() > new Date(aBlock2.startTime).getTime(),
      `User B task 2 starts later (${new Date(bBlock2.startTime).toISOString()}) than User A task 2 (${new Date(aBlock2.startTime).toISOString()}) due to visible cushion slack`
    );
    verify(
      new Date(bBlock2.startTime).getTime() > new Date(eBlock2.startTime).getTime(),
      `User B task 2 starts later than User E (OTHER) task 2 due to visible cushion slack`
    );

    // -------------------------------------------------------------------------
    // 4. Replanning: Executive Dysfunction Pacing Concurrency Cap vs Uncapped OTHER
    // -------------------------------------------------------------------------
    console.log('\n--- 4. Testing Executive Dysfunction pacing concurrency cap vs uncapped OTHER ---');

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

    // Create 4 tasks for User E (OTHER) with ample capacity (8h)
    await Promise.all([
      prisma.task.create({ data: { userId: userOther.id, title: 'Other Task 1', priority: TaskPriority.HIGH, status: TaskStatus.PENDING, estimatedDurationMinutes: 45 } }),
      prisma.task.create({ data: { userId: userOther.id, title: 'Other Task 2', priority: TaskPriority.HIGH, status: TaskStatus.PENDING, estimatedDurationMinutes: 45 } }),
      prisma.task.create({ data: { userId: userOther.id, title: 'Other Task 3', priority: TaskPriority.MEDIUM, status: TaskStatus.PENDING, estimatedDurationMinutes: 45 } }),
      prisma.task.create({ data: { userId: userOther.id, title: 'Other Task 4', priority: TaskPriority.LOW, status: TaskStatus.PENDING, estimatedDurationMinutes: 45 } }),
    ]);

    const replanEMulti = await ReplanningService.replanSchedule(userOther.id, {
      trigger: ReplanTrigger.MANUAL,
      startDate: baseMonday,
      endDate: baseMondayEnd,
    });

    verify(
      replanEMulti.scheduleBlocks.filter((b) => b.status === ScheduleBlockStatus.PLANNED).length >= 4,
      `User E (OTHER) is not capped by executive dysfunction cap (scheduled ${replanEMulti.scheduleBlocks.length} blocks)`
    );
    verify(
      replanEMulti.unscheduledTasks.length === 0,
      'User E (OTHER) has 0 unscheduled tasks when capacity allows'
    );

    // -------------------------------------------------------------------------
    // 5. Shared Struggle Policy Resolution & Explainability Invariants
    // -------------------------------------------------------------------------
    console.log('\n--- 5. Verifying shared struggle policy resolution & explainability invariants ---');

    // Assert resolveStruggleStrategy invariants across all struggle types
    const procStrat = resolveStruggleStrategy(PrimaryStruggle.PROCRASTINATION);
    const anxStrat = resolveStruggleStrategy(PrimaryStruggle.DEADLINE_ANXIETY);
    const execStrat = resolveStruggleStrategy(PrimaryStruggle.EXECUTIVE_DYSFUNCTION);
    const energyStrat = resolveStruggleStrategy(PrimaryStruggle.INCONSISTENT_ENERGY);
    const otherStrat = resolveStruggleStrategy(PrimaryStruggle.OTHER);
    const nullStrat = resolveStruggleStrategy(null);
    const undefinedStrat = resolveStruggleStrategy(undefined);
    const invalidStrat = resolveStruggleStrategy('NON_EXISTENT_STRUGGLE');

    verify(
      procStrat.internalDeadlineBufferRatio === 0.35 && procStrat.frontloadShortTasks === true && procStrat.starterDurationMinutes === 20,
      'resolveStruggleStrategy(PROCRASTINATION) returns exact centralized heuristics'
    );
    verify(
      anxStrat.interTaskBufferMinutes === 30 && anxStrat.internalDeadlineBufferRatio === 0.30,
      'resolveStruggleStrategy(DEADLINE_ANXIETY) returns exact centralized heuristics'
    );
    verify(
      execStrat.maxImmediateTasks === 2 && execStrat.targetStepCount === 7,
      'resolveStruggleStrategy(EXECUTIVE_DYSFUNCTION) returns exact centralized heuristics'
    );
    verify(
      energyStrat.sortByDifficultyRampUp === true,
      'resolveStruggleStrategy(INCONSISTENT_ENERGY) returns difficulty ramp-up heuristic'
    );
    verify(
      otherStrat.interTaskBufferMinutes === DEFAULT_PLANNING_STRATEGY.interTaskBufferMinutes &&
        otherStrat.internalDeadlineBufferRatio === DEFAULT_PLANNING_STRATEGY.internalDeadlineBufferRatio &&
        otherStrat.maxImmediateTasks === null,
      'resolveStruggleStrategy(OTHER) safely falls back to DEFAULT_PLANNING_STRATEGY'
    );
    verify(
      nullStrat.interTaskBufferMinutes === 10 && nullStrat.maxImmediateTasks === null,
      'resolveStruggleStrategy(null) safely falls back to DEFAULT_PLANNING_STRATEGY'
    );
    verify(
      undefinedStrat.interTaskBufferMinutes === 10 && undefinedStrat.internalDeadlineBufferRatio === 0.20,
      'resolveStruggleStrategy(undefined) safely falls back to DEFAULT_PLANNING_STRATEGY'
    );
    verify(
      invalidStrat.interTaskBufferMinutes === 10 && invalidStrat.maxImmediateTasks === null,
      'resolveStruggleStrategy(invalid string) safely falls back without throwing'
    );

    // Assert explainability metadata in ReplanEvent
    const eventA = replanA.replanEvent;
    const eventB = replanB.replanEvent;
    const eventE = replanE.replanEvent;

    verify(
      (eventA.metadata as any)?.appliedStrategy === 'PROCRASTINATION',
      'ReplanEvent A records appliedStrategy: PROCRASTINATION'
    );
    verify(
      (eventB.metadata as any)?.appliedStrategy === 'DEADLINE_ANXIETY',
      'ReplanEvent B records appliedStrategy: DEADLINE_ANXIETY'
    );
    verify(
      (eventE.metadata as any)?.appliedStrategy === 'OTHER',
      'ReplanEvent E records appliedStrategy: OTHER'
    );

    console.log('\n===============================================================');
    console.log(`🎉 ALL PHASE 3D ACCEPTANCE TESTS PASSED (${passedAssertions}/${totalAssertions})`);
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
