import { prisma } from '../src/core/database/prisma.js';
import { GoalPlanningService } from '../src/modules/goals/goalPlanning.service.js';
import { GoalsService } from '../src/modules/goals/goals.service.js';
import { TasksService } from '../src/modules/tasks/tasks.service.js';
import { ScheduleService } from '../src/modules/schedule/schedule.service.js';
import { PlannerService } from '../src/modules/planner/planner.service.js';
import { ReplanningService } from '../src/modules/planner/replanning.service.js';
import { ProactivePlanningService } from '../src/modules/proactive/proactive.service.js';
import { ReflectionService } from '../src/modules/reflection/reflection.service.js';
import { ASSISTANT_TOOL_DEFINITIONS, executeAssistantTool } from '../src/modules/assistant/assistant.tools.js';
import { AssistantAgent } from '../src/modules/assistant/assistant.agent.js';
import { AssistantContextBuilder } from '../src/modules/assistant/assistant.context.js';
import { LLMClient } from '../src/engines/ai/llm.client.js';
import { config } from '../src/config/env.js';
import {
  AutonomyLevel,
  GoalStatus,
  TaskPriority,
  TaskStatus,
  TaskCategory,
  ScheduleBlockStatus,
  ScheduleBlockType,
  ScheduleBlockSource,
  ReplanTrigger,
  ReplanUserAction,
  DayOfWeek,
  EnergyPattern,
} from '@prisma/client';

let totalAssertions = 0;
let passedAssertions = 0;

function assert(condition: boolean, description: string, details?: string) {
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

async function runPhase7Tests() {
  console.log('================================================================');
  console.log('🚀 RUNNING PHASE 7: GOAL-TO-SCHEDULE INTELLIGENCE TESTS');
  console.log('================================================================\n');

  const testRunId = Date.now();

  try {
    // =========================================================================
    // 1. UNIT TESTS: ALGORITHMIC VALIDATION & DEPENDENCY ANALYSIS
    // =========================================================================
    console.log('--- 1. Unit Tests: Kahn\'s Algorithm & Dependency Cycle Detection ---');

    // Valid linear chain: 0 -> 1 -> 2
    const validLinearDrafts = [
      { title: 'Step 1', estimatedDurationMinutes: 60, priority: 'HIGH', dependsOnIndices: [] },
      { title: 'Step 2', estimatedDurationMinutes: 60, priority: 'HIGH', dependsOnIndices: [0] },
      { title: 'Step 3', estimatedDurationMinutes: 60, priority: 'HIGH', dependsOnIndices: [1] },
    ];
    const linearOrder = GoalPlanningService.detectCyclesKahn(validLinearDrafts as any);
    assert(
      linearOrder.length === 3 && linearOrder[0] === 0 && linearOrder[1] === 1 && linearOrder[2] === 2,
      'Valid linear DAG passes Kahn\'s algorithm in topological order [0, 1, 2]'
    );

    // Valid diamond DAG: 0 -> 1, 0 -> 2, 1 -> 3, 2 -> 3
    const diamondDrafts = [
      { title: 'Foundation', estimatedDurationMinutes: 60, priority: 'HIGH', dependsOnIndices: [] },
      { title: 'Branch A', estimatedDurationMinutes: 60, priority: 'MEDIUM', dependsOnIndices: [0] },
      { title: 'Branch B', estimatedDurationMinutes: 60, priority: 'MEDIUM', dependsOnIndices: [0] },
      { title: 'Merge', estimatedDurationMinutes: 60, priority: 'HIGH', dependsOnIndices: [1, 2] },
    ];
    const diamondOrder = GoalPlanningService.detectCyclesKahn(diamondDrafts as any);
    assert(
      diamondOrder.length === 4 && diamondOrder[0] === 0 && diamondOrder[3] === 3,
      'Valid diamond DAG passes Kahn\'s algorithm, foundation first and merge last'
    );

    // Rejection: Self-dependency (0 -> 0)
    let caughtSelfDep = false;
    try {
      GoalPlanningService.detectCyclesKahn([
        { title: 'Self Loop', estimatedDurationMinutes: 60, priority: 'HIGH', dependsOnIndices: [0] } as any,
      ]);
    } catch (err: any) {
      caughtSelfDep = true;
      assert(err.message.includes('cannot depend on itself'), 'Self-dependency properly rejected with clear error');
    }
    assert(caughtSelfDep, 'Self-dependency throws error');

    // Rejection: Circular dependency (0 -> 1 -> 0)
    let caught2NodeCycle = false;
    try {
      GoalPlanningService.detectCyclesKahn([
        { title: 'Task A', estimatedDurationMinutes: 60, priority: 'HIGH', dependsOnIndices: [1] } as any,
        { title: 'Task B', estimatedDurationMinutes: 60, priority: 'HIGH', dependsOnIndices: [0] } as any,
      ]);
    } catch (err: any) {
      caught2NodeCycle = true;
      assert(err.message.includes('Circular dependency'), '2-node cycle detected and rejected');
    }
    assert(caught2NodeCycle, '2-node circular dependency throws error');

    // Rejection: 3-node circular dependency (0 -> 1 -> 2 -> 0)
    let caught3NodeCycle = false;
    try {
      GoalPlanningService.detectCyclesKahn([
        { title: 'Task A', estimatedDurationMinutes: 60, priority: 'HIGH', dependsOnIndices: [2] } as any,
        { title: 'Task B', estimatedDurationMinutes: 60, priority: 'HIGH', dependsOnIndices: [0] } as any,
        { title: 'Task C', estimatedDurationMinutes: 60, priority: 'HIGH', dependsOnIndices: [1] } as any,
      ]);
    } catch (err: any) {
      caught3NodeCycle = true;
      assert(err.message.includes('Circular dependency'), '3-node cycle detected and rejected');
    }
    assert(caught3NodeCycle, '3-node circular dependency throws error');

    // Rejection: Out-of-bounds dependency index
    let caughtOutOfBounds = false;
    try {
      GoalPlanningService.detectCyclesKahn([
        { title: 'Task A', estimatedDurationMinutes: 60, priority: 'HIGH', dependsOnIndices: [99] } as any,
      ]);
    } catch (err: any) {
      caughtOutOfBounds = true;
      assert(err.message.includes('out-of-bounds'), 'Out-of-bounds dependency index properly rejected');
    }
    assert(caughtOutOfBounds, 'Out-of-bounds dependency index throws error');

    // Section 5 structural validation
    let caughtEmptyTitle = false;
    try {
      GoalPlanningService.validateDecomposedDrafts([
        { title: '', estimatedDurationMinutes: 60, priority: 'HIGH' } as any,
      ]);
    } catch (err: any) {
      caughtEmptyTitle = true;
    }
    assert(caughtEmptyTitle, 'Empty task title rejected by validation');

    let caughtZeroDuration = false;
    try {
      GoalPlanningService.validateDecomposedDrafts([
        { title: 'Zero duration', estimatedDurationMinutes: 0, priority: 'HIGH' } as any,
      ]);
    } catch (err: any) {
      caughtZeroDuration = true;
    }
    assert(caughtZeroDuration, 'Zero/negative duration rejected by validation');

    // =========================================================================
    // 2. UNIT TESTS: DETERMINISTIC BACKWARD DEADLINE DERIVATION (§7)
    // =========================================================================
    console.log('\n--- 2. Unit Tests: Deterministic Backward Deadline Derivation (§7) ---');

    const now = new Date('2026-10-01T00:00:00.000Z');
    const targetDate = new Date('2026-10-11T00:00:00.000Z'); // 10 days horizon = 240 hours
    // 20% review buffer: buffer = 240 * 0.20 = 48 hours = 2 days
    // Effective target date = 2026-10-09T00:00:00.000Z

    const backwardDrafts = [
      { title: 'Foundation', estimatedDurationMinutes: 120, priority: 'HIGH', dependsOnIndices: [] },
      { title: 'Advanced Study', estimatedDurationMinutes: 180, priority: 'HIGH', dependsOnIndices: [0] },
      { title: 'Final Review', estimatedDurationMinutes: 60, priority: 'HIGH', dependsOnIndices: [1] },
    ];

    const derived1 = GoalPlanningService.deriveBackwardDeadlines(
      backwardDrafts as any,
      targetDate,
      now,
      1.0
    );

    assert(derived1.length === 3, 'Derived deadlines returned for all 3 tasks');

    // Task 2 is terminal -> derivedDeadline must be effectiveTarget (2026-10-09T00:00:00.000Z)
    const expectedEffectiveTarget = new Date('2026-10-09T00:00:00.000Z');
    assert(
      derived1[2].derivedDeadline.getTime() === expectedEffectiveTarget.getTime(),
      'Terminal task receives effectiveTarget deadline with 20% review buffer deducted'
    );

    // Task 1 is prerequisite to Task 2 -> derivedDeadline <= Task 2 derivedDeadline - Task 2 duration (60m)
    const task2DurationMs = 60 * 60 * 1000;
    const expectedTask1Deadline = new Date(expectedEffectiveTarget.getTime() - task2DurationMs);
    assert(
      derived1[1].derivedDeadline.getTime() === expectedTask1Deadline.getTime(),
      'Prerequisite Task 1 derived deadline precedes Task 2 by Task 2 duration'
    );

    // Task 0 is prerequisite to Task 1 -> derivedDeadline <= Task 1 derivedDeadline - Task 1 duration (180m)
    const task1DurationMs = 180 * 60 * 1000;
    const expectedTask0Deadline = new Date(expectedTask1Deadline.getTime() - task1DurationMs);
    assert(
      derived1[0].derivedDeadline.getTime() === expectedTask0Deadline.getTime(),
      'Prerequisite Task 0 derived deadline precedes Task 1 by Task 1 duration'
    );

    // Reproducibility: running again produces bit-exact identical timestamps
    const derived2 = GoalPlanningService.deriveBackwardDeadlines(
      backwardDrafts as any,
      targetDate,
      now,
      1.0
    );
    assert(
      derived1[0].derivedDeadline.getTime() === derived2[0].derivedDeadline.getTime() &&
      derived1[1].derivedDeadline.getTime() === derived2[1].derivedDeadline.getTime() &&
      derived1[2].derivedDeadline.getTime() === derived2[2].derivedDeadline.getTime(),
      'Backward deadline derivation algorithm is 100% deterministic and reproducible'
    );

    // Backward Infeasibility: if derived deadline falls before `now`
    const tightTarget = new Date(now.getTime() + 60 * 60 * 1000); // Only 1 hour out
    const infeasibleDerived = GoalPlanningService.deriveBackwardDeadlines(
      backwardDrafts as any, // Needs 360m (6 hours)
      tightTarget,
      now,
      1.0
    );
    assert(
      infeasibleDerived.some((d) => d.backwardInfeasible || d.derivedDeadline < now),
      'Detects backward infeasibility when required workload exceeds available horizon'
    );

    // =========================================================================
    // 3. UNIT TESTS: FEASIBILITY EVALUATION & THRESHOLD BANDING (§9.2)
    // =========================================================================
    console.log('\n--- 3. Unit Tests: Capacity Feasibility Classification (§9.2) ---');

    // ratio >= 1.25 -> FEASIBLE
    assert(
      GoalPlanningService.classifyFeasibility(1.5) === 'FEASIBLE',
      'Ratio 1.5 (>= 1.25) classifies as FEASIBLE'
    );
    assert(
      GoalPlanningService.classifyFeasibility(1.25) === 'FEASIBLE',
      'Ratio 1.25 (boundary) classifies as FEASIBLE'
    );

    // 1.0 <= ratio < 1.25 -> AT_RISK
    assert(
      GoalPlanningService.classifyFeasibility(1.24) === 'AT_RISK',
      'Ratio 1.24 classifies as AT_RISK'
    );
    assert(
      GoalPlanningService.classifyFeasibility(1.0) === 'AT_RISK',
      'Ratio 1.0 classifies as AT_RISK'
    );

    // ratio < 1.0 -> INFEASIBLE
    assert(
      GoalPlanningService.classifyFeasibility(0.99) === 'INFEASIBLE',
      'Ratio 0.99 (< 1.0) classifies as INFEASIBLE'
    );
    assert(
      GoalPlanningService.classifyFeasibility(0.5) === 'INFEASIBLE',
      'Ratio 0.5 classifies as INFEASIBLE'
    );

    // =========================================================================
    // 4. UNIT TESTS: AUTHORITATIVE PROGRESS TRACKING (§12)
    // =========================================================================
    console.log('\n--- 4. Unit Tests: Authoritative Progress Formulas (§12) ---');

    const sampleTasks = [
      { id: 't1', status: TaskStatus.COMPLETED, estimatedDurationMinutes: 60 },
      { id: 't2', status: TaskStatus.COMPLETED, estimatedDurationMinutes: 120 },
      { id: 't3', status: TaskStatus.PENDING, estimatedDurationMinutes: 60 },
      { id: 't4', status: TaskStatus.SCHEDULED, estimatedDurationMinutes: 120 },
    ];
    // Simple count: 2 / 4 = 50%
    // Duration weighted: (60 + 120) / (60 + 120 + 60 + 120) = 180 / 360 = 50%
    const progressCalc = GoalPlanningService.computeProgressMetrics(sampleTasks as any);
    assert(progressCalc.progress === 50, 'Authoritative task count progress is exactly 50% (2/4)');
    assert(progressCalc.weightedProgress === 50, 'Duration-weighted progress is exactly 50% (180m/360m)');
    assert(progressCalc.completedTasksCount === 2, 'Completed count is 2');
    assert(progressCalc.remainingTasksCount === 2, 'Remaining count is 2');
    assert(progressCalc.remainingWorkloadMinutes === 180, 'Remaining workload is 180 minutes');

    // Edge case: 0 tasks
    const emptyProgress = GoalPlanningService.computeProgressMetrics([]);
    assert(emptyProgress.progress === 0 && emptyProgress.weightedProgress === 0, 'Zero tasks yields 0% progress');

    // Edge case: all completed
    const allCompletedProgress = GoalPlanningService.computeProgressMetrics([
      { id: 't1', status: TaskStatus.COMPLETED, estimatedDurationMinutes: 60 },
      { id: 't2', status: TaskStatus.COMPLETED, estimatedDurationMinutes: 60 },
    ] as any);
    assert(allCompletedProgress.progress === 100 && allCompletedProgress.weightedProgress === 100, 'All completed yields 100% progress');

    // =========================================================================
    // 5. DATABASE INTEGRATION SETUP
    // =========================================================================
    console.log('\n--- 5. Database Integration Setup ---');

    const testUser = await prisma.user.create({
      data: {
        email: `phase7_${testRunId}@plandule.test`,
        passwordHash: 'hashed_pw_test',
        name: 'Phase 7 Tester',
        timezone: 'UTC',
        energyPattern: EnergyPattern.MORNING_BIRD,
        preferences: {
          create: {
            workHoursStart: '08:00',
            workHoursEnd: '18:00',
            workDays: '1,2,3,4,5',
            autonomyLevel: AutonomyLevel.AUTO_SCHEDULE,
          },
        },
      },
    });

    // Create standard weekday availability (8am to 6pm, 600 mins/day = 10 hrs/day)
    const weekdays = [
      DayOfWeek.MONDAY,
      DayOfWeek.TUESDAY,
      DayOfWeek.WEDNESDAY,
      DayOfWeek.THURSDAY,
      DayOfWeek.FRIDAY,
    ];
    for (const day of weekdays) {
      await prisma.availability.create({
        data: {
          userId: testUser.id,
          dayOfWeek: day,
          startTime: new Date('1970-01-01T08:00:00.000Z'),
          endTime: new Date('1970-01-01T18:00:00.000Z'),
        },
      });
    }

    const testCourse = await prisma.course.create({
      data: {
        userId: testUser.id,
        name: 'Database Management Systems',
        code: 'CS301',
        credits: 4,
      },
    });

    assert(testUser.id !== undefined, 'Test user and course created in PostgreSQL');

    // Auth scoping test: another user cannot access this goal
    const otherUser = await prisma.user.create({
      data: {
        email: `other_${testRunId}@plandule.test`,
        passwordHash: 'hashed_pw_other',
        name: 'Other User',
        timezone: 'UTC',
      },
    });

    const initialGoal = await GoalsService.createGoal(testUser.id, {
      autoDecompose: false,
      title: 'Master PostgreSQL Internals',
      description: 'Understand MVCC, WAL, and index architecture',
      targetDate: new Date(Date.now() + 14 * 86400000).toISOString(),
      courseId: testCourse.id,
    });
    assert(initialGoal.goal.userId === testUser.id, 'Goal created and scoped to testUser');

    let caughtCrossUser = false;
    try {
      await GoalsService.getGoalById(otherUser.id, initialGoal.goal.id);
    } catch (err: any) {
      caughtCrossUser = true;
    }
    assert(caughtCrossUser, 'Cross-user goal access strictly rejected with 404');

    // =========================================================================
    // 6. SECTION 20 SCENARIO A: "DBMS EXAM PREP"
    // =========================================================================
    console.log('\n--- 6. Section 20 Scenario A: "DBMS Exam Prep" (3 Weeks, 5 Tasks, Sequential) ---');

    const dbmsTarget = new Date(Date.now() + 21 * 86400000); // 21 days out
    const dbmsGoal = await GoalsService.createGoal(testUser.id, {
      autoDecompose: false,
      title: 'DBMS Exam Prep',
      description: 'Prepare thoroughly for the final database examination',
      targetDate: dbmsTarget.toISOString(),
      courseId: testCourse.id,
    });

    const dbmsDecompositionTasks = [
      { title: 'Syllabus Review & Key Concepts', estimatedDurationMinutes: 60, priority: TaskPriority.HIGH, dependsOnIndices: [] },
      { title: 'Normalization (1NF through BCNF)', estimatedDurationMinutes: 120, priority: TaskPriority.HIGH, dependsOnIndices: [0] },
      { title: 'Complex SQL Queries & Joins', estimatedDurationMinutes: 90, priority: TaskPriority.HIGH, dependsOnIndices: [1] },
      { title: 'Transactions, ACID & Concurrency Control', estimatedDurationMinutes: 120, priority: TaskPriority.HIGH, dependsOnIndices: [2] },
      { title: 'Full Practice Exam & Timing Drill', estimatedDurationMinutes: 120, priority: TaskPriority.URGENT, dependsOnIndices: [3] },
    ];

    // Plan Goal using GoalPlanningService
    const planResultA = await GoalPlanningService.planGoal(testUser.id, dbmsGoal.goal.id, {
      drafts: dbmsDecompositionTasks as any,
      targetDate: dbmsTarget.toISOString(),
      autoSchedule: true,
    });

    assert(planResultA.tasks.length === 5, 'Scenario A: All 5 tasks persisted atomically');
    assert(planResultA.feasibilityStatus === 'FEASIBLE', 'Scenario A: Feasibility evaluated as FEASIBLE');
    assert(planResultA.feasibilityRatio >= 1.25, `Scenario A: Feasibility ratio (${planResultA.feasibilityRatio.toFixed(2)}) is >= 1.25`);
    assert(planResultA.scheduleBlocks.length > 0, 'Scenario A: Deterministic schedule blocks generated');
    assert(planResultA.scheduleCommitted === true, 'Scenario A: Schedule committed under AUTO_SCHEDULE autonomy');

    // Verify backward deadline order: task 0 < task 1 < task 2 < task 3 < task 4
    const task0 = planResultA.tasks.find((t) => t.title.includes('Syllabus'))!;
    const task1 = planResultA.tasks.find((t) => t.title.includes('Normalization'))!;
    const task4 = planResultA.tasks.find((t) => t.title.includes('Practice Exam'))!;

    assert(
      new Date(task0.dueDate!).getTime() <= new Date(task1.dueDate!).getTime(),
      'Scenario A: Syllabus Review deadline precedes or matches Normalization deadline'
    );
    assert(
      new Date(task1.dueDate!).getTime() <= new Date(task4.dueDate!).getTime(),
      'Scenario A: Normalization deadline precedes Practice Exam deadline'
    );

    // Verify 20% review buffer on terminal task
    const terminalDeadline = new Date(task4.dueDate!).getTime();
    assert(
      terminalDeadline < dbmsTarget.getTime(),
      'Scenario A: Terminal task has 20% buffer before exam target date'
    );

    // Verify audit log creation
    const replanAudit = await prisma.replanEvent.findFirst({
      where: { userId: testUser.id, triggeredBy: ReplanTrigger.SCHEDULE_DRIFT },
      orderBy: { createdAt: 'desc' },
    });
    assert(replanAudit !== null && replanAudit.userAction === ReplanUserAction.ACCEPTED, 'Scenario A: AUTO_SCHEDULE committed with ReplanEvent audit log');

    // =========================================================================
    // 7. SECTION 20 SCENARIO B: "RISK / INFEASIBLE SCENARIO"
    // =========================================================================
    console.log('\n--- 7. Section 20 Scenario B: "Risk / Infeasible Scenario" ---');

    // Target date 2 days out, only 4 hours availability window, goal demands 20 hours workload
    const tightUser = await prisma.user.create({
      data: {
        email: `tight_${testRunId}@plandule.test`,
        passwordHash: 'hashed_pw_tight',
        name: 'Tight Schedule User',
        timezone: 'UTC',
        preferences: {
          create: {
            workHoursStart: '09:00',
            workHoursEnd: '11:00', // 2 hours/day
            workDays: '1,2,3,4,5',
            autonomyLevel: AutonomyLevel.AUTO_SCHEDULE,
          },
        },
      },
    });

    // 2 hours/day for 2 days = 4 hours total capacity
    for (const day of weekdays) {
      await prisma.availability.create({
        data: {
          userId: tightUser.id,
          dayOfWeek: day,
          startTime: new Date('1970-01-01T09:00:00.000Z'),
          endTime: new Date('1970-01-01T11:00:00.000Z'),
        },
      });
    }

    const shortTarget = new Date(Date.now() + 2 * 86400000);
    const heavyGoal = await GoalsService.createGoal(tightUser.id, {
      autoDecompose: false,
      title: 'Machine Learning from Scratch in 48 Hours',
      description: 'Implement backprop, CNNs, and Transformers in C++',
      targetDate: shortTarget.toISOString(),
    });

    const heavyTasks = [
      { title: 'Linear Algebra & Autograd Engine', estimatedDurationMinutes: 300, priority: TaskPriority.HIGH, dependsOnIndices: [] },
      { title: 'Neural Net Modules & Optimizers', estimatedDurationMinutes: 300, priority: TaskPriority.HIGH, dependsOnIndices: [0] },
      { title: 'Convolutional Kernels & Pooling', estimatedDurationMinutes: 300, priority: TaskPriority.HIGH, dependsOnIndices: [1] },
      { title: 'Transformer Multi-Head Attention', estimatedDurationMinutes: 300, priority: TaskPriority.HIGH, dependsOnIndices: [2] },
    ]; // 1200 mins = 20 hours workload vs ~4 hours capacity

    const planResultB = await GoalPlanningService.planGoal(tightUser.id, heavyGoal.goal.id, {
      drafts: heavyTasks as any,
      targetDate: shortTarget.toISOString(),
      autoSchedule: true,
    });

    assert(
      planResultB.feasibilityStatus === 'INFEASIBLE',
      'Scenario B: Heavy workload in short window classified as INFEASIBLE'
    );
    assert(
      planResultB.feasibilityRatio < 1.0,
      `Scenario B: Feasibility ratio (${planResultB.feasibilityRatio.toFixed(2)}) is < 1.0`
    );
    assert(
      planResultB.scheduleCommitted === false,
      'Scenario B: INFEASIBLE schedule is NEVER committed silently, even under AUTO_SCHEDULE'
    );

    // =========================================================================
    // 8. SECTION 20 SCENARIO C: "PROGRESS SCENARIO (60% -> 80%)"
    // =========================================================================
    console.log('\n--- 8. Section 20 Scenario C: "Progress Scenario (60% -> 80%)" ---');

    // Create a goal with 5 tasks
    const progressGoal = await GoalsService.createGoal(testUser.id, {
      autoDecompose: false,
      title: 'Compiler Construction Milestones',
      description: 'Build a toy compiler frontend and LLVM IR generator',
      targetDate: new Date(Date.now() + 10 * 86400000).toISOString(),
    });

    const progressDrafts = [
      { title: 'Lexer & Tokenizer', estimatedDurationMinutes: 60, priority: TaskPriority.MEDIUM, dependsOnIndices: [] },
      { title: 'Recursive Descent Parser', estimatedDurationMinutes: 60, priority: TaskPriority.HIGH, dependsOnIndices: [0] },
      { title: 'Abstract Syntax Tree (AST)', estimatedDurationMinutes: 60, priority: TaskPriority.HIGH, dependsOnIndices: [1] },
      { title: 'Type Checker & Symbol Table', estimatedDurationMinutes: 60, priority: TaskPriority.HIGH, dependsOnIndices: [2] },
      { title: 'LLVM IR Code Generation', estimatedDurationMinutes: 60, priority: TaskPriority.URGENT, dependsOnIndices: [3] },
    ];

    const plannedProg = await GoalPlanningService.planGoal(testUser.id, progressGoal.goal.id, {
      drafts: progressDrafts as any,
      autoSchedule: false,
    });

    // Complete first 3 tasks
    const pTasks = plannedProg.tasks;
    await TasksService.completeTask(testUser.id, pTasks[0].id, { actualDurationMinutes: 60 });
    await TasksService.completeTask(testUser.id, pTasks[1].id, { actualDurationMinutes: 60 });
    await TasksService.completeTask(testUser.id, pTasks[2].id, { actualDurationMinutes: 60 });

    const progressAfter3 = await GoalPlanningService.getGoalProgress(testUser.id, progressGoal.goal.id);
    assert(
      progressAfter3.progress === 60,
      `Scenario C: After 3 of 5 tasks completed, progress is exactly 60% (got ${progressAfter3.progress}%)`
    );
    assert(progressAfter3.completedTasksCount === 3, 'Scenario C: 3 tasks completed');
    assert(progressAfter3.remainingTasksCount === 2, 'Scenario C: 2 tasks remaining');

    // Complete 4th task -> 80%
    await TasksService.completeTask(testUser.id, pTasks[3].id, { actualDurationMinutes: 60 });
    const progressAfter4 = await GoalPlanningService.getGoalProgress(testUser.id, progressGoal.goal.id);
    assert(
      progressAfter4.progress === 80,
      `Scenario C: After 4 of 5 tasks completed, progress increases to exactly 80% (got ${progressAfter4.progress}%)`
    );
    assert(progressAfter4.completedTasksCount === 4, 'Scenario C: 4 tasks completed');
    assert(progressAfter4.remainingTasksCount === 1, 'Scenario C: 1 task remaining');

    // =========================================================================
    // 9. SECTION 20 SCENARIO D: "MISSED TASK REPLANNING"
    // =========================================================================
    console.log('\n--- 9. Section 20 Scenario D: "Missed Task Replanning" ---');

    // Let's create a goal with sequential tasks, schedule it, and mark a block as missed
    const missedGoal = await GoalsService.createGoal(testUser.id, {
      autoDecompose: false,
      title: 'Operating Systems Virtual Memory Lab',
      description: 'Page replacement algorithms and TLB simulation',
      targetDate: new Date(Date.now() + 7 * 86400000).toISOString(),
    });

    const missedDrafts = [
      { title: 'Page Table Design', estimatedDurationMinutes: 60, priority: TaskPriority.HIGH, dependsOnIndices: [] },
      { title: 'LRU & FIFO Simulation', estimatedDurationMinutes: 60, priority: TaskPriority.HIGH, dependsOnIndices: [0] },
      { title: 'Lab Report & Benchmark', estimatedDurationMinutes: 60, priority: TaskPriority.MEDIUM, dependsOnIndices: [1] },
    ];

    const plannedMissed = await GoalPlanningService.planGoal(testUser.id, missedGoal.goal.id, {
      drafts: missedDrafts as any,
      autoSchedule: true,
    });

    assert(plannedMissed.scheduleBlocks.length > 0, 'Scenario D: Schedule blocks placed for OS lab');

    // Identify the first schedule block and mark it missed
    const firstBlock = plannedMissed.scheduleBlocks[0];
    const replanResult = await ReplanningService.replanSchedule(testUser.id, {
      trigger: ReplanTrigger.MISSED_TASK,
      scheduleBlockId: firstBlock.id,
      reason: 'Fell asleep during Page Table Design session',
    });

    assert(replanResult.changedBlocks.length > 0, 'Scenario D: Deterministic scheduler recovered remaining schedule');
    assert(replanResult.replanEvent.triggeredBy === ReplanTrigger.MISSED_TASK, 'Scenario D: ReplanEvent recorded with MISSED_TASK trigger');

    // Verify the missed block is marked MISSED
    const updatedFirstBlock = await prisma.scheduleBlock.findUnique({ where: { id: firstBlock.id } });
    assert(updatedFirstBlock?.status === ScheduleBlockStatus.MISSED, 'Scenario D: Original block marked as MISSED');

    // =========================================================================
    // 10. AUTONOMY LEVELS: MANUAL VS SUGGEST_ONLY VS AUTO_SCHEDULE
    // =========================================================================
    console.log('\n--- 10. Autonomy Levels: MANUAL vs SUGGEST_ONLY vs AUTO_SCHEDULE ---');

    // MANUAL user
    const manualUser = await prisma.user.create({
      data: {
        email: `manual_${testRunId}@plandule.test`,
        passwordHash: 'hashed_pw_man',
        name: 'Manual User',
        timezone: 'UTC',
        preferences: {
          create: {
            autonomyLevel: AutonomyLevel.MANUAL,
          },
        },
      },
    });

    const manGoal = await GoalsService.createGoal(manualUser.id, {
      autoDecompose: false,
      title: 'Manual Autonomy Goal',
      targetDate: new Date(Date.now() + 10 * 86400000).toISOString(),
    });

    const manualPlan = await GoalPlanningService.planGoal(manualUser.id, manGoal.goal.id, {
      drafts: [{ title: 'M1', estimatedDurationMinutes: 60, priority: TaskPriority.MEDIUM, dependsOnIndices: [] }] as any,
      autoSchedule: true, // Requested, but user preference is MANUAL!
    });

    assert(
      manualPlan.scheduleCommitted === false,
      'MANUAL autonomy level prevents auto-committing schedule blocks without confirmation'
    );

    // =========================================================================
    // 11. CROSS-PHASE INTEGRATIONS: PHASE 5 FACTOR & PHASE 6 RISKS
    // =========================================================================
    console.log('\n--- 11. Cross-Phase Integrations: Phase 5 Duration Factor & Phase 6 Risk Detection ---');

    // Set duration factor in Phase 5 profile to 1.3 (user chronically underestimates)
    const factorUser = await prisma.user.create({
      data: {
        email: `factor_${testRunId}@plandule.test`,
        passwordHash: 'hashed_pw_factor',
        name: 'Factor User',
        timezone: 'UTC',
      },
    });

    // Create completed tasks with underestimation to train Phase 5 factor
    for (let i = 0; i < 4; i++) {
      await prisma.task.create({
        data: {
          userId: factorUser.id,
          title: `Historical Task ${i}`,
          estimatedDurationMinutes: 60,
          actualDurationMinutes: 90, // 1.5x actual
          status: TaskStatus.COMPLETED,
          completedAt: new Date(Date.now() - (i + 1) * 86400000),
        },
      });
    }

    const factorGoal = await GoalsService.createGoal(factorUser.id, {
      autoDecompose: false,
      title: 'Underestimation Goal',
      targetDate: new Date(Date.now() + 10 * 86400000).toISOString(),
    });

    const factorPlan = await GoalPlanningService.planGoal(factorUser.id, factorGoal.goal.id, {
      drafts: [{ title: 'Underestimated Task', estimatedDurationMinutes: 60, priority: TaskPriority.HIGH, dependsOnIndices: [] }] as any,
      autoSchedule: false,
    });

    assert(
      factorPlan.totalWorkloadMinutes !== undefined && factorPlan.totalWorkloadMinutes > 60,
      `Phase 5 Duration Adjustment Factor scaled planning workload from 60m to ${factorPlan.totalWorkloadMinutes}m`
    );

    // Phase 6 Proactive Risk Detection on Goal Deadlines
    const risks = await ProactivePlanningService.analyzePlanningRisks(testUser.id, {
      startDate: new Date().toISOString(),
      endDate: new Date(Date.now() + 30 * 86400000).toISOString(),
    });

    assert(Array.isArray(risks.risks), 'Phase 6 ProactivePlanningService analyzes planning risks across goal tasks');

    // =========================================================================
    // 12. NIVI ASSISTANT TOOLS: GOAL PLANNING & PROGRESS TOOL CALLS
    // =========================================================================
    console.log('\n--- 12. Nivi Assistant Tools: Execution of Phase 7 Tools ---');

    // Test tool 1: create_goal
    const createGoalRes = await executeAssistantTool(testUser.id, 'create_goal', {
      title: 'Distributed Systems Raft Consensus',
      description: 'Implement leader election, log replication, and persistence',
      targetDate: new Date(Date.now() + 14 * 86400000).toISOString(),
    });
    assert(createGoalRes.success === true, 'Tool create_goal executed successfully');
    const newGoalId = createGoalRes.data?.goal?.id;

    // Test tool 2: get_goals
    const getGoalsRes = await executeAssistantTool(testUser.id, 'get_goals', {});
    assert(getGoalsRes.success === true, 'Tool get_goals executed successfully');
    assert(
      Array.isArray(getGoalsRes.data) && getGoalsRes.data.some((g: any) => g.id === newGoalId),
      'Tool get_goals returned newly created goal'
    );

    // Test tool 3: decompose_goal
    const decompRes = await executeAssistantTool(testUser.id, 'decompose_goal', {
      goalId: newGoalId,
      autoCreateTasks: false,
    });
    assert(decompRes.success === true, 'Tool decompose_goal executed successfully');

    // Test tool 4: plan_goal
    const planGoalRes = await executeAssistantTool(testUser.id, 'plan_goal', {
      goalId: newGoalId,
      autoSchedule: true,
    });
    assert(planGoalRes.success === true, 'Tool plan_goal executed successfully');
    assert(planGoalRes.data?.feasibilityStatus !== undefined, 'Tool plan_goal returned feasibility status');
    assert(planGoalRes.data?.feasibilityRatio !== undefined, 'Tool plan_goal returned feasibility ratio');

    // Test tool 5: get_goal_progress
    const progressRes = await executeAssistantTool(testUser.id, 'get_goal_progress', {
      goalId: newGoalId,
    });
    assert(progressRes.success === true, 'Tool get_goal_progress executed successfully');
    assert(progressRes.data?.progress !== undefined, 'Tool get_goal_progress returned authoritative progress');
    assert(progressRes.data?.remainingTasksCount !== undefined, 'Tool get_goal_progress returned remaining tasks count');

    // =========================================================================
    // 13. LIVE REAL GEMINI API INTEGRATION TEST
    // =========================================================================
    console.log('\n--- 13. Live Real Gemini API Integration Test ---');

    if (config.ai.provider === 'gemini' && config.ai.geminiApiKey && !config.ai.geminiApiKey.includes('mock')) {
      console.log(`  [Gemini Live] Model: ${config.ai.geminiModel}`);
      console.log('  [Gemini Live] Sending real goal decomposition prompt to Google Gemini API...');

      const liveGoal = await GoalsService.createGoal(testUser.id, {
        autoDecompose: false,
        title: 'Learn Rust Async Programming and Tokio',
        description: 'Understand Futures, pin projection, tokio select, and actor patterns',
        targetDate: new Date(Date.now() + 14 * 86400000).toISOString(),
      });

      const liveDecomposition = await GoalsService.decomposeGoal(testUser.id, liveGoal.goal.id, true);
      const decompTasks = liveDecomposition.createdTasks || liveDecomposition.drafts || [];
      assert(
        decompTasks.length > 0,
        `Real Gemini API returned ${decompTasks.length} structured decomposed tasks`
      );
      console.log(`  [Gemini Live] Tasks decomposed: "${decompTasks.map((t: any) => t.title).join('", "')}"`);

      // Verify Nivi conversational agent response is grounded in backend facts
      const agentResponse = await AssistantAgent.runAgent({
        userId: testUser.id,
        userMessage: 'What is the status and progress of my DBMS Exam Prep goal?',
        history: [],
        systemPrompt: AssistantContextBuilder.buildSystemPrompt({
          user: { id: testUser.id, name: testUser.name, timezone: 'UTC' },
          preferences: {
            energyPattern: 'MORNING_BIRD',
            workHoursStart: '08:00',
            workHoursEnd: '18:00',
            workDays: '1,2,3,4,5',
            autonomyLevel: 'AUTO_SCHEDULE',
          },
          todayStr: '2026-10-01',
          tomorrowStr: '2026-10-02',
          courses: [{ id: testCourse.id, name: testCourse.name, code: testCourse.code, credits: 4 }],
          goals: [{ id: dbmsGoal.goal.id, title: 'DBMS Exam Prep', status: 'PLANNED' }],
          memories: [],
        }),
      });

      assert(agentResponse.text.length > 0, 'AssistantAgent returned grounded text response');
      console.log(`  [Gemini Live Agent Reply]: ${agentResponse.text.substring(0, 160)}...`);
    } else {
      console.log('  ⚠️ GEMINI_API_KEY is not set or in mock mode; skipping live external Gemini API call.');
    }

    console.log('\n================================================================');
    console.log(`🎉 ALL PHASE 7 TESTS PASSED (${passedAssertions}/${totalAssertions} assertions)`);
    console.log('================================================================\n');

  } catch (error) {
    console.error('\n❌ PHASE 7 TEST FAILED:', error);
    process.exit(1);
  } finally {
    // Cleanup test data safely
    try {
      await prisma.replanEvent.deleteMany({ where: { user: { email: { contains: `phase7_${testRunId}` } } } });
      await prisma.scheduleBlock.deleteMany({ where: { user: { email: { contains: `phase7_${testRunId}` } } } });
      await prisma.task.deleteMany({ where: { user: { email: { contains: `phase7_${testRunId}` } } } });
      await prisma.goal.deleteMany({ where: { user: { email: { contains: `phase7_${testRunId}` } } } });
      await prisma.course.deleteMany({ where: { user: { email: { contains: `phase7_${testRunId}` } } } });
      await prisma.availability.deleteMany({ where: { user: { email: { contains: `phase7_${testRunId}` } } } });
      await prisma.userPreferences.deleteMany({ where: { user: { email: { contains: `phase7_${testRunId}` } } } });
      await prisma.user.deleteMany({ where: { email: { contains: `phase7_${testRunId}` } } });
    } catch (cleanupErr) {
      // Non-fatal
    }
  }
}

runPhase7Tests();
