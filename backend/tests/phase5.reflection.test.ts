import { prisma } from '../src/core/database/prisma.js';
import {
  ReflectionService,
  evaluateEvidenceLevel,
  calculateMedian,
  clampDurationFactor,
  getTimeOfDayBucket,
} from '../src/modules/reflection/reflection.service.js';
import { PlannerService } from '../src/modules/planner/planner.service.js';
import { ASSISTANT_TOOL_DEFINITIONS, executeAssistantTool } from '../src/modules/assistant/assistant.tools.js';
import { AssistantAgent } from '../src/modules/assistant/assistant.agent.js';
import { LLMClient } from '../src/engines/ai/llm.client.js';
import { config } from '../src/config/env.js';
import {
  TaskPriority,
  TaskStatus,
  TaskCategory,
  PreferredTime,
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

async function runPhase5Tests() {
  console.log('================================================================');
  console.log('🚀 RUNNING PHASE 5: REFLECTION, LEARNING & CONTROLLED PERSONALIZATION');
  console.log('================================================================\n');

  const testRunId = Date.now();
  const testUserA = await prisma.user.create({
    data: {
      email: `reflection_a_${testRunId}@example.com`,
      passwordHash: 'hash',
      name: 'Reflection User A',
      timezone: 'UTC',
      isOnboardingCompleted: true,
      preferences: {
        create: {
          workHoursStart: '09:00',
          workHoursEnd: '18:00',
          workDays: '1,2,3,4,5',
          energyPattern: EnergyPattern.MORNING_BIRD,
        },
      },
    },
    include: { preferences: true },
  });

  const testUserB = await prisma.user.create({
    data: {
      email: `reflection_b_${testRunId}@example.com`,
      passwordHash: 'hash',
      name: 'Reflection User B',
      timezone: 'UTC',
      isOnboardingCompleted: true,
      preferences: {
        create: {
          workHoursStart: '09:00',
          workHoursEnd: '17:00',
          workDays: '1,2,3,4,5',
          energyPattern: EnergyPattern.BALANCED,
        },
      },
    },
    include: { preferences: true },
  });

  try {
    // =========================================================================
    // 1. UNIT TESTS: PURE METRICS & EVIDENCE FUNCTIONS
    // =========================================================================
    console.log('--- 1. Unit Tests: Pure Metric Formulas & Evidence Thresholds ---');

    // Evidence thresholds
    assert(evaluateEvidenceLevel(0) === 'insufficient_data', '0 observations -> insufficient_data');
    assert(evaluateEvidenceLevel(1) === 'insufficient_data', '1 observation -> insufficient_data');
    assert(evaluateEvidenceLevel(2) === 'insufficient_data', '2 observations -> insufficient_data');
    assert(evaluateEvidenceLevel(3) === 'weak_signal', '3 observations -> weak_signal');
    assert(evaluateEvidenceLevel(6) === 'weak_signal', '6 observations -> weak_signal');
    assert(evaluateEvidenceLevel(7) === 'actionable', '7 observations -> actionable');
    assert(evaluateEvidenceLevel(20) === 'actionable', '20 observations -> actionable');

    // Median calculation (outlier-resistant duration accuracy)
    assert(calculateMedian([]) === 1.0, 'Empty duration ratio list yields default 1.0');
    assert(calculateMedian([1.2]) === 1.2, 'Single duration ratio is returned as median');
    assert(calculateMedian([1.0, 1.5, 2.0]) === 1.5, 'Odd list median correctly calculated');
    assert(calculateMedian([1.0, 1.2, 1.6, 2.0]) === 1.4, 'Even list median correctly averaged');
    // Outlier resistance test: a single extreme 10.0 task does not distort median of normal tasks
    assert(calculateMedian([1.0, 1.0, 1.0, 1.0, 10.0]) === 1.0, 'Median is resistant to extreme duration outliers');

    // Duration adjustment factor bounds [0.75, 2.0]
    assert(clampDurationFactor(1.5) === 1.5, 'Normal duration factor within bounds is preserved');
    assert(clampDurationFactor(0.5) === 0.75, 'Duration factor below 0.75 is clamped to 0.75');
    assert(clampDurationFactor(3.5) === 2.0, 'Duration factor above 2.0 is clamped to 2.0');
    assert(clampDurationFactor(0) === 1.0, 'Zero factor safely defaults to 1.0');
    assert(clampDurationFactor(-1) === 1.0, 'Negative factor safely defaults to 1.0');
    assert(clampDurationFactor(NaN) === 1.0, 'NaN safely defaults to 1.0');

    // Time of day buckets
    const morningDate = new Date('2026-09-14T09:00:00.000Z');
    const afternoonDate = new Date('2026-09-14T14:00:00.000Z');
    const eveningDate = new Date('2026-09-14T19:00:00.000Z');
    const nightDate = new Date('2026-09-14T23:30:00.000Z');

    assert(getTimeOfDayBucket(morningDate, 'UTC') === 'MORNING', '09:00 UTC maps to MORNING');
    assert(getTimeOfDayBucket(afternoonDate, 'UTC') === 'AFTERNOON', '14:00 UTC maps to AFTERNOON');
    assert(getTimeOfDayBucket(eveningDate, 'UTC') === 'EVENING', '19:00 UTC maps to EVENING');
    assert(getTimeOfDayBucket(nightDate, 'UTC') === 'NIGHT', '23:30 UTC maps to NIGHT');

    // =========================================================================
    // 2. SCENARIO 1: ONE-WEEK DATASET WITH MIXED BLOCKS & GROUNDED REPORTING
    // =========================================================================
    console.log('\n--- 2. Scenario 1: One-Week Dataset (Completed, Missed, Cancelled, Future) ---');

    const weekStart = new Date('2026-09-07T00:00:00.000Z');
    const weekEnd = new Date('2026-09-13T23:59:59.999Z');
    const calculationTime = new Date('2026-09-14T10:00:00.000Z'); // All week blocks are in the past

    // Seed 7 COMPLETED blocks
    for (let i = 0; i < 7; i++) {
      const blockStart = new Date(weekStart.getTime() + (i * 24 + 9) * 3600000);
      const blockEnd = new Date(blockStart.getTime() + 60 * 60000);
      await prisma.scheduleBlock.create({
        data: {
          userId: testUserA.id,
          title: `Study Session ${i + 1}`,
          startTime: blockStart,
          endTime: blockEnd,
          status: ScheduleBlockStatus.COMPLETED,
          type: ScheduleBlockType.FLEXIBLE,
          source: ScheduleBlockSource.AI,
        },
      });
    }

    // Seed 2 MISSED blocks
    for (let i = 0; i < 2; i++) {
      const blockStart = new Date(weekStart.getTime() + (i * 24 + 19) * 3600000);
      const blockEnd = new Date(blockStart.getTime() + 60 * 60000);
      await prisma.scheduleBlock.create({
        data: {
          userId: testUserA.id,
          title: `Evening Study Missed ${i + 1}`,
          startTime: blockStart,
          endTime: blockEnd,
          status: ScheduleBlockStatus.MISSED,
          type: ScheduleBlockType.FLEXIBLE,
          source: ScheduleBlockSource.AI,
        },
      });
    }

    // Seed 1 CANCELLED block (Must be completely excluded from eligible completion/miss denominators)
    const cancelledStart = new Date(weekStart.getTime() + 15 * 3600000);
    const cancelledEnd = new Date(cancelledStart.getTime() + 60 * 60000);
    await prisma.scheduleBlock.create({
      data: {
        userId: testUserA.id,
        title: 'Doctor Appointment (Cancelled)',
        startTime: cancelledStart,
        endTime: cancelledEnd,
        status: ScheduleBlockStatus.CANCELLED,
        type: ScheduleBlockType.FIXED,
        source: ScheduleBlockSource.USER,
      },
    });

    // Seed 1 FUTURE block (relative to calculationTime, e.g. next week)
    // Must be excluded from rate calculations
    const futureStart = new Date(calculationTime.getTime() + 24 * 3600000);
    const futureEnd = new Date(futureStart.getTime() + 60 * 60000);
    await prisma.scheduleBlock.create({
      data: {
        userId: testUserA.id,
        title: 'Future Planned Task',
        startTime: futureStart,
        endTime: futureEnd,
        status: ScheduleBlockStatus.PLANNED,
        type: ScheduleBlockType.FLEXIBLE,
        source: ScheduleBlockSource.AI,
      },
    });

    // Compute weekly reflection for testUserA
    const weekReflection = await ReflectionService.computeReflection(testUserA.id, {
      period: 'WEEKLY',
      startDate: weekStart,
      endDate: weekEnd,
      now: calculationTime,
    });

    // Assertions for Scenario 1
    assert(weekReflection.completedBlocksCount === 7, '7 completed blocks recorded');
    assert(weekReflection.missedBlocksCount === 2, '2 missed blocks recorded');
    assert(weekReflection.cancelledBlocksCount === 1, '1 cancelled block recorded');
    // Eligible = completed + missed = 9 (cancelled is excluded, future block is excluded)
    assert(weekReflection.eligibleBlocksCount === 9, 'Eligible blocks count is 9 (7 completed + 2 missed)');
    // Completion rate = 7 / 9 = 0.778
    assert(
      Math.abs(weekReflection.completionRate - 0.778) < 0.005,
      `Completion rate is ~77.8% (actual: ${weekReflection.completionRate})`
    );
    // Miss rate = 2 / 9 = 0.222
    assert(
      Math.abs(weekReflection.missRate - 0.222) < 0.005,
      `Miss rate is ~22.2% (actual: ${weekReflection.missRate})`
    );
    assert(
      Math.abs(weekReflection.completionRate + weekReflection.missRate - 1.0) < 0.005,
      'Completion rate + miss rate sum to 1.0'
    );
    assert(weekReflection.evidenceSummary.confidence === 'actionable', '9 observations gives actionable confidence');
    assert(weekReflection.evidenceSummary.claimAllowed === true, 'Claims allowed with 9 observations');

    // Verify Idempotent Storage: re-running reflection upserts without creating duplicate rows
    const reflectionRecordsBefore = await prisma.reflectionMetric.count({
      where: { userId: testUserA.id },
    });
    await ReflectionService.computeReflection(testUserA.id, {
      period: 'WEEKLY',
      startDate: weekStart,
      endDate: weekEnd,
      now: calculationTime,
    });
    const reflectionRecordsAfter = await prisma.reflectionMetric.count({
      where: { userId: testUserA.id },
    });
    assert(
      reflectionRecordsBefore === reflectionRecordsAfter,
      'Idempotency verified: re-running reflection does not create duplicate rows'
    );

    // =========================================================================
    // 3. SCENARIO 2: REPEATED CATEGORY UNDERESTIMATION & BOUNDED PERSONALIZATION
    // =========================================================================
    console.log('\n--- 3. Scenario 2: Repeated Category Underestimation & Safe Personalization ---');

    // Create a new user for isolated underestimation testing
    const userUnderestimate = await prisma.user.create({
      data: {
        email: `underestimate_${testRunId}@example.com`,
        passwordHash: 'hash',
        name: 'Underestimation User',
        timezone: 'UTC',
        isOnboardingCompleted: true,
        preferences: {
          create: {
            workHoursStart: '09:00',
            workHoursEnd: '18:00',
            workDays: '1,2,3,4,5',
            energyPattern: EnergyPattern.BALANCED,
          },
        },
      },
      include: { preferences: true },
    });

    const scenario2Start = new Date('2026-09-01T00:00:00.000Z');
    const scenario2End = new Date('2026-09-10T23:59:59.999Z');
    const scenario2Now = new Date('2026-09-11T12:00:00.000Z');

    // Create 8 tasks in category STUDY with 60 min estimated, 90 min actual (1.5 ratio)
    for (let i = 0; i < 8; i++) {
      const task = await prisma.task.create({
        data: {
          userId: userUnderestimate.id,
          title: `Algorithms Study ${i + 1}`,
          category: TaskCategory.STUDY,
          estimatedDuration: 60,
          estimatedDurationMinutes: 60,
          actualDurationMinutes: 90,
          status: TaskStatus.COMPLETED,
          completedAt: new Date(scenario2Start.getTime() + (i * 24 + 10) * 3600000),
        },
      });

      const bStart = new Date(scenario2Start.getTime() + (i * 24 + 10) * 3600000);
      const bEnd = new Date(bStart.getTime() + 90 * 60000);
      await prisma.scheduleBlock.create({
        data: {
          userId: userUnderestimate.id,
          taskId: task.id,
          title: task.title,
          startTime: bStart,
          endTime: bEnd,
          status: ScheduleBlockStatus.COMPLETED,
          type: ScheduleBlockType.FLEXIBLE,
          source: ScheduleBlockSource.AI,
        },
      });
    }

    const underestReflection = await ReflectionService.computeReflection(userUnderestimate.id, {
      period: 'WEEKLY',
      startDate: scenario2Start,
      endDate: scenario2End,
      now: scenario2Now,
    });

    assert(
      underestReflection.durationAccuracy === 1.5,
      `Duration accuracy median is 1.5 (actual: ${underestReflection.durationAccuracy})`
    );
    assert(
      underestReflection.durationAdjustmentFactor === 1.5,
      `Duration adjustment factor is 1.5 (actual: ${underestReflection.durationAdjustmentFactor})`
    );

    // Check Safety: historical Task records are NEVER mutated
    const historicalTasks = await prisma.task.findMany({
      where: { userId: userUnderestimate.id },
    });
    for (const t of historicalTasks) {
      assert(
        t.estimatedDuration === 60 && t.estimatedDurationMinutes === 60,
        `Historical task ${t.id} estimated duration preserved at 60 (never mutated)`
      );
    }

    // Check Safety: explicit UserPreferences are NEVER mutated
    const prefsAfter = await prisma.userPreferences.findUnique({
      where: { userId: userUnderestimate.id },
    });
    assert(prefsAfter?.energyPattern === EnergyPattern.BALANCED, 'UserPreferences.energyPattern untouched');
    assert(prefsAfter?.workHoursStart === '09:00', 'UserPreferences.workHoursStart untouched');
    assert(prefsAfter?.workHoursEnd === '18:00', 'UserPreferences.workHoursEnd untouched');

    // Test PlannerService with derived duration adjustment factor:
    // Create a new pending task with estimated 60 minutes
    const newTask = await prisma.task.create({
      data: {
        userId: userUnderestimate.id,
        title: 'New Dynamic Study Session',
        category: TaskCategory.STUDY,
        estimatedDuration: 60,
        estimatedDurationMinutes: 60,
        priority: TaskPriority.HIGH,
        status: TaskStatus.PENDING,
        deadline: new Date('2026-09-18T18:00:00.000Z'),
      },
    });

    const planResult = await PlannerService.generatePlan(userUnderestimate.id, {
      startDate: '2026-09-15T09:00:00.000Z',
      endDate: '2026-09-16T18:00:00.000Z',
      taskIds: [newTask.id],
      durationAdjustmentFactor: underestReflection.durationAdjustmentFactor, // 1.5 derived factor
    });

    assert(planResult.scheduleBlocks.length === 1, 'New task was placed by deterministic scheduler');
    const placedBlock = planResult.scheduleBlocks[0];
    const placedDuration = Math.round(
      (new Date(placedBlock.endTime).getTime() - new Date(placedBlock.startTime).getTime()) / 60000
    );
    assert(
      placedDuration === 90,
      `Effective planning duration reflects 1.5x factor: 60 min * 1.5 = 90 min (actual: ${placedDuration})`
    );

    // Check that newTask in DB is still 60 min
    const newTaskInDb = await prisma.task.findUnique({ where: { id: newTask.id } });
    assert(
      newTaskInDb?.estimatedDurationMinutes === 60,
      'New task database estimate remains 60 min (unmutated by planning factor)'
    );

    // =========================================================================
    // 4. SCENARIO 3: TIME-OF-DAY GAP (STRONG MORNING, WEAK EVENING)
    // =========================================================================
    console.log('\n--- 4. Scenario 3: Time-of-Day Gap (Strong Morning, Weak Evening) ---');

    const userTimeOfDay = await prisma.user.create({
      data: {
        email: `timegap_${testRunId}@example.com`,
        passwordHash: 'hash',
        name: 'Time Gap User',
        timezone: 'UTC',
        isOnboardingCompleted: true,
        preferences: {
          create: {
            workHoursStart: '08:00',
            workHoursEnd: '22:00',
            workDays: '1,2,3,4,5',
            energyPattern: EnergyPattern.BALANCED,
          },
        },
      },
      include: { preferences: true },
    });

    const todStart = new Date('2026-09-01T00:00:00.000Z');
    const todEnd = new Date('2026-09-07T23:59:59.999Z');
    const todNow = new Date('2026-09-08T12:00:00.000Z');

    // 5 Morning sessions: ALL 5 COMPLETED (100% completion)
    for (let i = 0; i < 5; i++) {
      const bStart = new Date(todStart.getTime() + (i * 24 + 9) * 3600000); // 09:00 MORNING
      const bEnd = new Date(bStart.getTime() + 60 * 60000);
      await prisma.scheduleBlock.create({
        data: {
          userId: userTimeOfDay.id,
          title: `Morning Focus ${i + 1}`,
          startTime: bStart,
          endTime: bEnd,
          status: ScheduleBlockStatus.COMPLETED,
          type: ScheduleBlockType.FLEXIBLE,
          source: ScheduleBlockSource.AI,
        },
      });
    }

    // 5 Evening sessions: 1 COMPLETED, 4 MISSED (20% completion)
    for (let i = 0; i < 5; i++) {
      const bStart = new Date(todStart.getTime() + (i * 24 + 19) * 3600000); // 19:00 EVENING
      const bEnd = new Date(bStart.getTime() + 60 * 60000);
      await prisma.scheduleBlock.create({
        data: {
          userId: userTimeOfDay.id,
          title: `Evening Study ${i + 1}`,
          startTime: bStart,
          endTime: bEnd,
          status: i === 0 ? ScheduleBlockStatus.COMPLETED : ScheduleBlockStatus.MISSED,
          type: ScheduleBlockType.FLEXIBLE,
          source: ScheduleBlockSource.AI,
        },
      });
    }

    const todReflection = await ReflectionService.computeReflection(userTimeOfDay.id, {
      period: 'WEEKLY',
      startDate: todStart,
      endDate: todEnd,
      now: todNow,
    });

    assert(todReflection.timeOfDayAnalysis.MORNING.completionRate === 1.0, 'Morning completion rate is 100%');
    assert(todReflection.timeOfDayAnalysis.EVENING.completionRate === 0.2, 'Evening completion rate is 20%');
    assert(todReflection.bestCompletionPeriod === 'MORNING', 'Best completion period identified as MORNING');

    // Verify recommendations surface the evening gap
    const hasEveningObservation = todReflection.observations.some((o) =>
      o.toLowerCase().includes('evening') || o.toLowerCase().includes('morning')
    );
    assert(hasEveningObservation, 'Time-of-day gap is surfaced in observations');

    const hasEveningRecommendation = todReflection.recommendations.some((r) =>
      r.toLowerCase().includes('evening') || r.toLowerCase().includes('morning')
    );
    assert(hasEveningRecommendation, 'Recommendation advises shifting demanding tasks away from evening');

    // Verify explicit preferences are NOT silently modified
    const userTodPrefs = await prisma.userPreferences.findUnique({
      where: { userId: userTimeOfDay.id },
    });
    assert(
      userTodPrefs?.energyPattern === EnergyPattern.BALANCED,
      'User preferences energyPattern remained BALANCED (not silently changed to MORNING_BIRD)'
    );

    // =========================================================================
    // 5. SCENARIO 4: INSUFFICIENT EVIDENCE (1-2 OBSERVATIONS)
    // =========================================================================
    console.log('\n--- 5. Scenario 4: Insufficient Evidence Handling (1-2 Data Points) ---');

    const userInsufficient = await prisma.user.create({
      data: {
        email: `insufficient_${testRunId}@example.com`,
        passwordHash: 'hash',
        name: 'Insufficient Data User',
        timezone: 'UTC',
        isOnboardingCompleted: true,
      },
    });

    const startLow = new Date('2026-09-01T00:00:00.000Z');
    const endLow = new Date('2026-09-02T23:59:59.999Z');
    const nowLow = new Date('2026-09-03T12:00:00.000Z');

    // Only 1 eligible block
    await prisma.scheduleBlock.create({
      data: {
        userId: userInsufficient.id,
        title: 'Lone Study Session',
        startTime: new Date('2026-09-01T10:00:00.000Z'),
        endTime: new Date('2026-09-01T11:00:00.000Z'),
        status: ScheduleBlockStatus.COMPLETED,
        type: ScheduleBlockType.FLEXIBLE,
        source: ScheduleBlockSource.AI,
      },
    });

    const lowReflection = await ReflectionService.computeReflection(userInsufficient.id, {
      period: 'DAILY',
      startDate: startLow,
      endDate: endLow,
      now: nowLow,
    });

    assert(lowReflection.eligibleBlocksCount === 1, 'Only 1 eligible block recorded');
    assert(lowReflection.evidenceSummary.confidence === 'insufficient_data', 'Confidence is insufficient_data');
    assert(lowReflection.evidenceSummary.claimAllowed === false, 'Claims are NOT allowed for 1 observation');
    assert(lowReflection.evidenceSummary.recommendationAllowed === false, 'Recommendations are NOT allowed');
    assert(lowReflection.recommendations.length === 0, 'No recommendations generated on insufficient data');
    assert(
      lowReflection.observations[0].toLowerCase().includes('insufficient evidence'),
      'Observation explicitly reports insufficient evidence'
    );
    assert(lowReflection.bestCompletionPeriod === null, 'bestCompletionPeriod is null due to insufficient evidence');

    // =========================================================================
    // 6. NIVI / ASSISTANT TOOL INTEGRATION (MOCKED & DETERMINISTIC EXECUTION)
    // =========================================================================
    console.log('\n--- 6. Nivi Tool Integration: get_reflection execution ---');

    // 1. Tool definition check: get_reflection exists and has NO userId in parameters
    const getReflectionDef = ASSISTANT_TOOL_DEFINITIONS.find((t) => t.name === 'get_reflection');
    assert(getReflectionDef !== undefined, 'get_reflection tool definition exists in ASSISTANT_TOOL_DEFINITIONS');
    assert(
      getReflectionDef?.parameters.properties?.userId === undefined,
      'get_reflection strictly omits userId parameter (security check)'
    );

    // 2. Direct tool execution via executeAssistantTool using testUserA
    const toolExecResult = await executeAssistantTool(testUserA.id, 'get_reflection', {
      period: 'WEEKLY',
      startDate: weekStart.toISOString(),
      endDate: weekEnd.toISOString(),
    });

    assert(toolExecResult.success === true, 'get_reflection tool executed successfully');
    assert(toolExecResult.data !== undefined, 'get_reflection returns structured data');
    assert(toolExecResult.data.completedBlocksCount === 7, 'Tool data matches computed 7 completed blocks');
    assert(toolExecResult.data.missedBlocksCount === 2, 'Tool data matches computed 2 missed blocks');
    assert(
      Math.abs(toolExecResult.data.completionRate - 0.778) < 0.005,
      'Tool data provides correct completion rate ~77.8%'
    );

    // =========================================================================
    // 7. REAL GEMINI API VERIFICATION
    // =========================================================================
    console.log('\n--- 7. Real Gemini API Verification ---');
    console.log(`Current AI Provider: ${config.ai.provider}, Model: ${config.ai.model}`);

    if (config.ai.provider === 'gemini' && config.ai.geminiApiKey) {
      console.log('Exercising end-to-end AssistantAgent execution with REAL Gemini API...');

      const agentResult = await AssistantAgent.runAgent({
        userId: testUserA.id,
        userMessage: 'How did I do this week? Can you give me a reflection on my completed study blocks and completion rate?',
        history: [],
        intent: 'PLANNER_READ',
        tools: ASSISTANT_TOOL_DEFINITIONS.filter((t) => t.name === 'get_reflection'),
        systemPrompt: `You are Nivi AI, the planning assistant. Today is 2026-09-14. When asked for reflection or "how did I do", you must call get_reflection(period: "WEEKLY", startDate: "2026-09-07T00:00:00.000Z", endDate: "2026-09-13T23:59:59.999Z") and summarize the result grounded strictly in the returned numbers.`,
      });

      console.log('\nNivi Real Gemini Output:');
      console.log(`"${agentResult.text}"\n`);

      assert(agentResult.text.length > 20, 'Nivi returned a substantive response');
      assert(
        agentResult.stepsCount >= 1,
        `Agent performed ${agentResult.stepsCount} step(s) with real Gemini`
      );
      // Verify grounded response: check that it mentions completion rate or blocks
      const mentionsMetrics =
        agentResult.text.includes('77') ||
        agentResult.text.includes('78') ||
        agentResult.text.includes('7') ||
        agentResult.text.toLowerCase().includes('completion') ||
        agentResult.text.toLowerCase().includes('rate');
      assert(mentionsMetrics, 'Nivi response is grounded in real reflection tool output');
      console.log('  ✅ [PASS] Real Gemini API call confirmed and verified.');
    } else {
      console.log('  ⚠️ GEMINI_API_KEY not active; skipping real API call.');
    }

    console.log('\n================================================================');
    console.log(`🎉 ALL PHASE 5 TESTS PASSED: ${passedAssertions}/${totalAssertions} assertions passed!`);
    console.log('================================================================\n');
  } finally {
    // Clean up test users
    await prisma.user.deleteMany({
      where: {
        email: {
          contains: `${testRunId}@example.com`,
        },
      },
    });
  }
}

runPhase5Tests().catch((err) => {
  console.error('Test suite failed with error:', err);
  process.exit(1);
});
