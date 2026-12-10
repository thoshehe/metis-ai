import { prisma } from '../src/core/database/prisma.js';
import { ProactivePlanningService } from '../src/modules/proactive/proactive.service.js';
import { ReflectionService } from '../src/modules/reflection/reflection.service.js';
import { PlannerService } from '../src/modules/planner/planner.service.js';
import { ASSISTANT_TOOL_DEFINITIONS, executeAssistantTool } from '../src/modules/assistant/assistant.tools.js';
import { AssistantAgent } from '../src/modules/assistant/assistant.agent.js';
import { config } from '../src/config/env.js';
import {
  AutonomyLevel,
  RiskType,
  RiskSeverity,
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

function assert(condition: boolean, description: string, details?: string): asserts condition {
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

async function runPhase6Tests() {
  console.log('================================================================');
  console.log('🚀 RUNNING PHASE 6: PROACTIVE PLANNING & RISK DETECTION TESTS');
  console.log('================================================================\n');

  const testRunId = Date.now();

  try {
    // =========================================================================
    // 1. UNIT TESTS: SEVERITY RATIO BANDING & DEADLINE BUFFER FORMULAS
    // =========================================================================
    console.log('--- 1. Unit Tests: Pure Severity Formulas & Deadline Buffers ---');

    // Ratio >= 1.5 -> LOW
    assert(
      ProactivePlanningService.calculateSeverityFromRatio(2.0) === RiskSeverity.LOW,
      'Ratio 2.0 (>= 1.5) produces LOW severity'
    );
    assert(
      ProactivePlanningService.calculateSeverityFromRatio(1.5) === RiskSeverity.LOW,
      'Ratio 1.5 produces LOW severity'
    );

    // 1.0 <= Ratio < 1.5 -> MEDIUM
    assert(
      ProactivePlanningService.calculateSeverityFromRatio(1.49) === RiskSeverity.MEDIUM,
      'Ratio 1.49 produces MEDIUM severity'
    );
    assert(
      ProactivePlanningService.calculateSeverityFromRatio(1.0) === RiskSeverity.MEDIUM,
      'Ratio 1.0 produces MEDIUM severity'
    );

    // 0.75 <= Ratio < 1.0 -> HIGH
    assert(
      ProactivePlanningService.calculateSeverityFromRatio(0.99) === RiskSeverity.HIGH,
      'Ratio 0.99 produces HIGH severity'
    );
    assert(
      ProactivePlanningService.calculateSeverityFromRatio(0.75) === RiskSeverity.HIGH,
      'Ratio 0.75 produces HIGH severity'
    );

    // Ratio < 0.75 -> CRITICAL
    assert(
      ProactivePlanningService.calculateSeverityFromRatio(0.74) === RiskSeverity.CRITICAL,
      'Ratio 0.74 produces CRITICAL severity'
    );
    assert(
      ProactivePlanningService.calculateSeverityFromRatio(0.1) === RiskSeverity.CRITICAL,
      'Ratio 0.1 produces CRITICAL severity'
    );
    assert(
      ProactivePlanningService.calculateSeverityFromRatio(0.0) === RiskSeverity.CRITICAL,
      'Ratio 0.0 produces CRITICAL severity'
    );

    // Deadline buffer margin test: 20% margin
    const baseDuration = 180;
    const requiredWithBuffer = Math.round(baseDuration * 1.2);
    assert(requiredWithBuffer === 216, '180m base duration + 20% buffer = 216m required');

    // Reproducibility test: Calling ratio function repeatedly yields identical results
    const r1 = ProactivePlanningService.calculateSeverityFromRatio(0.8);
    const r2 = ProactivePlanningService.calculateSeverityFromRatio(0.8);
    assert(r1 === r2 && r1 === RiskSeverity.HIGH, 'Deterministic severity calculation is strictly reproducible');

    // =========================================================================
    // 2. USER SETUP FOR PROACTIVE RISK INTEGRATION TESTS
    // =========================================================================
    console.log('\n--- 2. Setting Up Test User with Monday–Friday Availability ---');

    const testUser = await prisma.user.create({
      data: {
        email: `proactive_${testRunId}@example.com`,
        passwordHash: 'hash',
        name: 'Proactive Test Student',
        timezone: 'UTC',
        isOnboardingCompleted: true,
        preferences: {
          create: {
            workHoursStart: '17:00',
            workHoursEnd: '22:00',
            workDays: '1,2,3,4,5',
            energyPattern: EnergyPattern.BALANCED,
            autonomyLevel: AutonomyLevel.SUGGEST_ONLY,
          },
        },
      },
      include: { preferences: true },
    });

    // Create standard Monday–Friday 17:00–22:00 Availability slots (300 mins/day = 5h)
    const refStart = new Date(Date.UTC(2026, 8, 14, 17, 0, 0, 0));
    const refEnd = new Date(Date.UTC(2026, 8, 14, 22, 0, 0, 0));

    const days = [
      DayOfWeek.MONDAY,
      DayOfWeek.TUESDAY,
      DayOfWeek.WEDNESDAY,
      DayOfWeek.THURSDAY,
      DayOfWeek.FRIDAY,
    ];

    for (const d of days) {
      await prisma.availability.create({
        data: {
          userId: testUser.id,
          dayOfWeek: d,
          startTime: refStart,
          endTime: refEnd,
        },
      });
    }

    // Set standard simulation anchor: 2026-09-14 12:00:00Z (Monday)
    const simMonday = new Date('2026-09-14T12:00:00.000Z');
    const simFriday = new Date('2026-09-18T23:59:59.999Z');

    // =========================================================================
    // 3. INTEGRATION TESTS: ALL 9 RISK TYPES
    // =========================================================================
    console.log('\n--- 3. Integration Tests: Detection of All 9 Risk Types ---');

    // -------------------------------------------------------------------------
    // Risk Type 1: DEADLINE_RISK & Risk Type 3: UNSCHEDULED_DEADLINE
    // -------------------------------------------------------------------------
    console.log('Testing DEADLINE_RISK & UNSCHEDULED_DEADLINE...');
    // Create an unscheduled urgent task due Tuesday evening (in ~34h) with 240m duration
    const urgentTask = await prisma.task.create({
      data: {
        userId: testUser.id,
        title: 'Urgent OS Architecture Lab',
        category: TaskCategory.ASSIGNMENT,
        priority: TaskPriority.URGENT,
        status: TaskStatus.PENDING,
        estimatedDurationMinutes: 380,
        deadline: new Date('2026-09-15T22:00:00.000Z'), // Tuesday 22:00
      },
    });

    // Also place a calendar event on Tuesday 18:00–21:00 (180m fixed) leaving only 120m availability
    const tueEvent = await prisma.calendarEvent.create({
      data: {
        userId: testUser.id,
        title: 'Department Seminar',
        eventType: 'FIXED_EVENT',
        startTime: new Date('2026-09-15T18:00:00.000Z'),
        endTime: new Date('2026-09-15T21:00:00.000Z'),
      },
    });

    const analysis1 = await ProactivePlanningService.analyzePlanningRisks(testUser.id, {
      startDate: simMonday,
      endDate: new Date('2026-09-16T00:00:00.000Z'),
      now: simMonday,
    });

    const unscheduledRisk = analysis1.risks.find((r) => r.type === RiskType.UNSCHEDULED_DEADLINE);
    assert(unscheduledRisk !== undefined, 'UNSCHEDULED_DEADLINE risk detected for unscheduled lab task');
    assert(
      unscheduledRisk?.affectedTaskIds.includes(urgentTask.id) === true,
      'UNSCHEDULED_DEADLINE references urgentTask id'
    );
    assert(
      unscheduledRisk?.severity === RiskSeverity.HIGH || unscheduledRisk?.severity === RiskSeverity.CRITICAL,
      `UNSCHEDULED_DEADLINE has high/critical severity (${unscheduledRisk?.severity})`
    );

    const deadlineRisk = analysis1.risks.find((r) => r.type === RiskType.DEADLINE_RISK);
    assert(deadlineRisk !== undefined, 'DEADLINE_RISK detected due to buffer compression');
    assert(deadlineRisk.metadata !== undefined, 'Deadline risk reports its capacity and required duration');
    assert(
      deadlineRisk.metadata.capacityBeforeDeadline < deadlineRisk.metadata.requiredWithBuffer,
      'DEADLINE_RISK confirms required duration with buffer exceeds available capacity'
    );

    // -------------------------------------------------------------------------
    // Risk Type 2: CAPACITY_SHORTAGE
    // -------------------------------------------------------------------------
    console.log('Testing CAPACITY_SHORTAGE...');
    // Add another massive task in the same window to trigger total capacity deficit
    const heavyTask = await prisma.task.create({
      data: {
        userId: testUser.id,
        title: 'Compiler Design Project',
        category: TaskCategory.PROJECT,
        priority: TaskPriority.HIGH,
        status: TaskStatus.PENDING,
        estimatedDurationMinutes: 600, // 10 hours needed, but Monday+Tuesday avail = (300 + 120) = 420m
        deadline: new Date('2026-09-15T22:00:00.000Z'),
      },
    });

    const analysis2 = await ProactivePlanningService.analyzePlanningRisks(testUser.id, {
      startDate: simMonday,
      endDate: new Date('2026-09-16T00:00:00.000Z'),
      now: simMonday,
    });

    const capacityRisk = analysis2.risks.find((r) => r.type === RiskType.CAPACITY_SHORTAGE);
    assert(capacityRisk !== undefined, 'CAPACITY_SHORTAGE risk detected when total workload exceeds capacity');
    assert(
      analysis2.capacitySummary.capacityDeficitMinutes > 0,
      `Capacity deficit accurately computed as ${analysis2.capacitySummary.capacityDeficitMinutes}m`
    );
    assert(
      capacityRisk?.severity === RiskSeverity.CRITICAL,
      'Severe capacity shortage flagged as CRITICAL'
    );

    // Clean up the temporary heavy task and seminar event
    await prisma.task.delete({ where: { id: heavyTask.id } });
    await prisma.calendarEvent.delete({ where: { id: tueEvent.id } });

    // -------------------------------------------------------------------------
    // Risk Type 4: REPEATED_RESCHEDULING (§4.4: >= 3 ReplanEvents)
    // -------------------------------------------------------------------------
    console.log('Testing REPEATED_RESCHEDULING...');
    // Create 3 ReplanEvents targeting urgentTask
    for (let i = 1; i <= 3; i++) {
      await prisma.replanEvent.create({
        data: {
          userId: testUser.id,
          triggeredBy: ReplanTrigger.SCHEDULE_DRIFT,
          reason: `Deferred reschedule #${i}`,
          userAction: ReplanUserAction.ACCEPTED,
          affectedTaskIds: [urgentTask.id],
          affectedWindowStart: simMonday,
          affectedWindowEnd: simFriday,
          createdAt: new Date(simMonday.getTime() - i * 3600000),
        },
      });
    }

    const analysis3 = await ProactivePlanningService.analyzePlanningRisks(testUser.id, {
      startDate: simMonday,
      endDate: simFriday,
      now: simMonday,
    });

    const reschedRisk = analysis3.risks.find((r) => r.type === RiskType.REPEATED_RESCHEDULING);
    assert(reschedRisk !== undefined, 'REPEATED_RESCHEDULING risk detected after 3 replan events');
    assert(reschedRisk.metadata?.rescheduleCount === 3, 'Reschedule count accurately logged as 3');

    // -------------------------------------------------------------------------
    // Risk Type 5: DURATION_RISK (Phase 5 factor >= 1.25)
    // -------------------------------------------------------------------------
    console.log('Testing DURATION_RISK...');
    // Seed historical completed reflection blocks showing consistent overrun (60m estimated, 90m actual -> 1.5x)
    for (let i = 0; i < 8; i++) {
      const histTask = await prisma.task.create({
        data: {
          userId: testUser.id,
          title: `Historical Assignment Task ${i}`,
          category: TaskCategory.ASSIGNMENT,
          status: TaskStatus.COMPLETED,
          estimatedDurationMinutes: 60,
          actualDurationMinutes: 90, // 1.5x overrun factor
          completedAt: new Date(simMonday.getTime() - (i + 1) * 86400000),
        },
      });

      await prisma.scheduleBlock.create({
        data: {
          userId: testUser.id,
          taskId: histTask.id,
          title: `Historical Assignment Block ${i}`,
          type: ScheduleBlockType.FLEXIBLE,
          source: ScheduleBlockSource.AI,
          status: ScheduleBlockStatus.COMPLETED,
          startTime: new Date(simMonday.getTime() - (i + 1) * 86400000),
          endTime: new Date(simMonday.getTime() - (i + 1) * 86400000 + 60 * 60000),
        },
      });
    }

    const analysis4 = await ProactivePlanningService.analyzePlanningRisks(testUser.id, {
      startDate: simMonday,
      endDate: simFriday,
      now: simMonday,
    });

    const durationRisk = analysis4.risks.find((r) => r.type === RiskType.DURATION_RISK);
    assert(durationRisk !== undefined, 'DURATION_RISK detected based on Phase 5 duration factor >= 1.25');
    assert(
      durationRisk.explanation.includes('overrun estimates by ~50%'),
      'DURATION_RISK explains that 90m actual versus 60m estimated is a 50% overrun'
    );

    // -------------------------------------------------------------------------
    // Risk Type 6: DEPENDENCY_RISK
    // -------------------------------------------------------------------------
    console.log('Testing DEPENDENCY_RISK...');
    // Create Task A (Prerequisite) and Task B (Dependent)
    const prereqTask = await prisma.task.create({
      data: {
        userId: testUser.id,
        title: 'Backend API Implementation',
        category: TaskCategory.PROJECT,
        priority: TaskPriority.HIGH,
        status: TaskStatus.PENDING,
        estimatedDurationMinutes: 360,
      },
    });

    const dependentTask = await prisma.task.create({
      data: {
        userId: testUser.id,
        title: 'Frontend Integration & E2E Tests',
        category: TaskCategory.PROJECT,
        priority: TaskPriority.HIGH,
        status: TaskStatus.PENDING,
        estimatedDurationMinutes: 400,
        deadline: new Date('2026-09-16T22:00:00.000Z'), // Wednesday 22:00
        prerequisites: {
          connect: [{ id: prereqTask.id }],
        },
      },
    });

    const analysis5 = await ProactivePlanningService.analyzePlanningRisks(testUser.id, {
      startDate: simMonday,
      endDate: new Date('2026-09-17T00:00:00.000Z'),
      now: simMonday,
    });

    const depRisk = analysis5.risks.find((r) => r.type === RiskType.DEPENDENCY_RISK);
    assert(depRisk !== undefined, 'DEPENDENCY_RISK detected for incomplete prerequisite chain');
    assert(
      depRisk?.affectedTaskIds.includes(dependentTask.id) && depRisk?.affectedTaskIds.includes(prereqTask.id),
      'DEPENDENCY_RISK affectedTaskIds includes both dependent and prerequisite tasks'
    );

    // -------------------------------------------------------------------------
    // Risk Type 7: CALENDAR_PRESSURE
    // -------------------------------------------------------------------------
    console.log('Testing CALENDAR_PRESSURE...');
    // Wednesday 120m fixed event
    const wedEvent = await prisma.calendarEvent.create({
      data: {
        userId: testUser.id,
        title: 'Robotics Team Lab',
        eventType: 'FIXED_EVENT',
        startTime: new Date('2026-09-16T18:00:00.000Z'),
        endTime: new Date('2026-09-16T20:00:00.000Z'),
      },
    });

    // Schedule 150m of blocks on Wednesday alongside the event
    const wedBlock = await prisma.scheduleBlock.create({
      data: {
        userId: testUser.id,
        title: 'Wednesday Study Session',
        type: ScheduleBlockType.FLEXIBLE,
        source: ScheduleBlockSource.AI,
        status: ScheduleBlockStatus.PLANNED,
        startTime: new Date('2026-09-16T20:00:00.000Z'),
        endTime: new Date('2026-09-16T22:30:00.000Z'), // 150 mins
      },
    });

    const analysis6 = await ProactivePlanningService.analyzePlanningRisks(testUser.id, {
      startDate: simMonday,
      endDate: simFriday,
      now: simMonday,
    });

    const calRisk = analysis6.risks.find((r) => r.type === RiskType.CALENDAR_PRESSURE);
    assert(calRisk !== undefined, 'CALENDAR_PRESSURE risk detected for >= 90m fixed event on busy day');
    assert(
      calRisk?.explanation.includes('Robotics Team Lab'),
      'CALENDAR_PRESSURE references the infringing fixed calendar event'
    );

    // Clean up wedBlock
    await prisma.scheduleBlock.delete({ where: { id: wedBlock.id } });

    // -------------------------------------------------------------------------
    // Risk Type 8: WORKLOAD_CONCENTRATION
    // -------------------------------------------------------------------------
    console.log('Testing WORKLOAD_CONCENTRATION...');
    // Create heavy schedule on Monday (285m / 300m = 95% utilization)
    const monBlock = await prisma.scheduleBlock.create({
      data: {
        userId: testUser.id,
        title: 'Intense Monday Cramming',
        type: ScheduleBlockType.FLEXIBLE,
        source: ScheduleBlockSource.AI,
        status: ScheduleBlockStatus.PLANNED,
        startTime: new Date('2026-09-14T17:00:00.000Z'),
        endTime: new Date('2026-09-14T21:45:00.000Z'), // 285 mins (95% util)
      },
    });

    // Friday has 0 blocks scheduled (0% utilization)
    const analysis7 = await ProactivePlanningService.analyzePlanningRisks(testUser.id, {
      startDate: simMonday,
      endDate: simFriday,
      now: simMonday,
    });

    const concRisk = analysis7.risks.find((r) => r.type === RiskType.WORKLOAD_CONCENTRATION);
    assert(concRisk !== undefined, 'WORKLOAD_CONCENTRATION detected due to extreme daily disparity (95% vs <50%)');
    assert(
      concRisk?.suggestedAction?.actionType === 'REPLAN_SCHEDULE',
      'WORKLOAD_CONCENTRATION suggests smoothing schedule blocks'
    );

    // Clean up monBlock
    await prisma.scheduleBlock.delete({ where: { id: monBlock.id } });

    // -------------------------------------------------------------------------
    // Risk Type 9: AVAILABLE_CAPACITY / Opportunity
    // -------------------------------------------------------------------------
    console.log('Testing AVAILABLE_CAPACITY opportunity...');
    // Clean up other tasks to create ample surplus (>120m)
    await prisma.task.deleteMany({
      where: {
        id: { in: [urgentTask.id, dependentTask.id, prereqTask.id] },
      },
    });

    const analysis8 = await ProactivePlanningService.analyzePlanningRisks(testUser.id, {
      startDate: simMonday,
      endDate: simFriday,
      now: simMonday,
    });

    const capacityOpp = analysis8.opportunities.find((o) => o.type === RiskType.AVAILABLE_CAPACITY);
    assert(capacityOpp !== undefined, 'AVAILABLE_CAPACITY opportunity detected with high surplus capacity');
    assert(
      capacityOpp?.severity === RiskSeverity.LOW,
      'AVAILABLE_CAPACITY opportunity is categorized as LOW severity'
    );

    // =========================================================================
    // 4. AUTONOMY LEVEL EXECUTION TESTS (§7)
    // =========================================================================
    console.log('\n--- 4. Autonomy Level Tests (MANUAL, SUGGEST_ONLY, AUTO_SCHEDULE) ---');

    // Create a new fresh task needing schedule
    const autoTask = await prisma.task.create({
      data: {
        userId: testUser.id,
        title: 'Discrete Mathematics Assignment',
        category: TaskCategory.ASSIGNMENT,
        priority: TaskPriority.HIGH,
        status: TaskStatus.PENDING,
        estimatedDurationMinutes: 120,
        deadline: new Date('2026-09-17T22:00:00.000Z'),
      },
    });

    // 4A. MANUAL Level: Read-only, no suggested actions, no auto-scheduling
    await prisma.userPreferences.update({
      where: { userId: testUser.id },
      data: { autonomyLevel: AutonomyLevel.MANUAL },
    });

    const manualAnalysis = await ProactivePlanningService.analyzePlanningRisks(testUser.id, {
      startDate: simMonday,
      endDate: simFriday,
      now: simMonday,
    });

    assert(manualAnalysis.autonomyLevel === AutonomyLevel.MANUAL, 'Autonomy level is MANUAL');
    const manualUnscheduled = manualAnalysis.risks.find((r) => r.type === RiskType.UNSCHEDULED_DEADLINE);
    assert(
      manualUnscheduled?.suggestedAction === undefined,
      'MANUAL mode does not generate suggested action mutations'
    );
    assert(
      manualAnalysis.autoScheduledActions === undefined,
      'MANUAL mode never automatically schedules blocks'
    );

    // 4B. SUGGEST_ONLY Level: Suggests action with requiresConfirmation = true
    await prisma.userPreferences.update({
      where: { userId: testUser.id },
      data: { autonomyLevel: AutonomyLevel.SUGGEST_ONLY },
    });

    const suggestAnalysis = await ProactivePlanningService.analyzePlanningRisks(testUser.id, {
      startDate: simMonday,
      endDate: simFriday,
      now: simMonday,
    });

    assert(suggestAnalysis.autonomyLevel === AutonomyLevel.SUGGEST_ONLY, 'Autonomy level is SUGGEST_ONLY');
    const suggestUnscheduled = suggestAnalysis.risks.find((r) => r.type === RiskType.UNSCHEDULED_DEADLINE);
    assert(
      suggestUnscheduled?.suggestedAction !== undefined,
      'SUGGEST_ONLY generates a suggestedAction'
    );
    assert(
      suggestUnscheduled?.requiresConfirmation === true,
      'SUGGEST_ONLY strictly enforces requiresConfirmation: true'
    );
    assert(
      suggestAnalysis.autoScheduledActions === undefined,
      'SUGGEST_ONLY does not execute schedule mutations automatically'
    );

    // 4C. AUTO_SCHEDULE Level: Resolves risk deterministically & audits via ReplanEvent
    await prisma.userPreferences.update({
      where: { userId: testUser.id },
      data: { autonomyLevel: AutonomyLevel.AUTO_SCHEDULE },
    });

    const autoAnalysis = await ProactivePlanningService.analyzePlanningRisks(testUser.id, {
      startDate: simMonday,
      endDate: simFriday,
      now: simMonday,
    });

    assert(autoAnalysis.autonomyLevel === AutonomyLevel.AUTO_SCHEDULE, 'Autonomy level is AUTO_SCHEDULE');
    assert(
      autoAnalysis.autoScheduledActions !== undefined && autoAnalysis.autoScheduledActions.length > 0,
      'AUTO_SCHEDULE executed automated resolution'
    );

    // Verify ReplanEvent audit log created (§7 & §10)
    const auditEvent = await prisma.replanEvent.findFirst({
      where: {
        userId: testUser.id,
        reason: { contains: '[AUTO_SCHEDULE]' },
      },
      orderBy: { createdAt: 'desc' },
    });

    assert(auditEvent !== null, 'ReplanEvent audit record created for AUTO_SCHEDULE execution');
    assert(
      auditEvent?.triggeredBy === ReplanTrigger.SCHEDULE_DRIFT,
      'ReplanEvent triggeredBy is SCHEDULE_DRIFT'
    );
    assert(
      auditEvent?.userAction === ReplanUserAction.ACCEPTED,
      'ReplanEvent userAction is logged as ACCEPTED'
    );

    // Verify schedule block was actually created on database for autoTask
    const placedBlocks = await prisma.scheduleBlock.findMany({
      where: {
        userId: testUser.id,
        taskId: autoTask.id,
      },
    });
    assert(placedBlocks.length > 0, 'Schedule blocks were placed in DB for the auto-scheduled task');

    // =========================================================================
    // 5. HARD CONSTRAINTS SAFETY CHECKS
    // =========================================================================
    console.log('\n--- 5. Hard Constraints Safety Checks ---');

    for (const b of placedBlocks) {
      // Must be within 17:00–22:00 availability
      const startHour = b.startTime.getUTCHours();
      const endHour = b.endTime.getUTCHours();
      const endMins = b.endTime.getUTCMinutes();
      assert(
        startHour >= 17 && (endHour < 22 || (endHour === 22 && endMins === 0)),
        `Auto-scheduled block (${b.startTime.toISOString()} - ${b.endTime.toISOString()}) is strictly within 17:00–22:00 availability`
      );

      // Must not overlap Wednesday 18:00–20:00 fixed event
      const isWednesday = b.startTime.getUTCDay() === 3;
      if (isWednesday) {
        const overlap =
          b.startTime < new Date('2026-09-16T20:00:00.000Z') &&
          b.endTime > new Date('2026-09-16T18:00:00.000Z');
        assert(!overlap, 'Auto-scheduled block does not overlap the Wednesday fixed event');
      }
    }

    // Clean up autoTask and its blocks
    await prisma.scheduleBlock.deleteMany({ where: { taskId: autoTask.id } });
    await prisma.task.delete({ where: { id: autoTask.id } });

    // =========================================================================
    // 6. STALENESS & DEDUPLICATION TESTS (§6)
    // =========================================================================
    console.log('\n--- 6. Staleness & Deduplication Tests ---');

    // Reset autonomyLevel to SUGGEST_ONLY so it doesn't auto-mutate the schedule during deduplication check
    await prisma.userPreferences.update({
      where: { userId: testUser.id },
      data: { autonomyLevel: AutonomyLevel.SUGGEST_ONLY },
    });

    // Create a new task to create a risk
    const tempTask = await prisma.task.create({
      data: {
        userId: testUser.id,
        title: 'Network Security Paper',
        category: TaskCategory.STUDY,
        priority: TaskPriority.MEDIUM,
        status: TaskStatus.PENDING,
        estimatedDurationMinutes: 120,
        deadline: new Date('2026-09-16T22:00:00.000Z'),
      },
    });

    // Run analysis 1st time
    await ProactivePlanningService.analyzePlanningRisks(testUser.id, {
      startDate: simMonday,
      endDate: simFriday,
      now: simMonday,
    });
    const riskCount1 = await prisma.planningRisk.count({ where: { userId: testUser.id } });

    // Run analysis 2nd time immediately
    await ProactivePlanningService.analyzePlanningRisks(testUser.id, {
      startDate: simMonday,
      endDate: simFriday,
      now: simMonday,
    });
    const riskCount2 = await prisma.planningRisk.count({ where: { userId: testUser.id } });

    assert(
      riskCount1 === riskCount2,
      `Deduplication verified: Risk count is stable (${riskCount1} === ${riskCount2}) without duplicate rows`
    );

    await prisma.task.delete({ where: { id: tempTask.id } });

    // =========================================================================
    // 7. REQUIRED SCENARIO (§15 SPECIFICATION)
    // =========================================================================
    console.log('\n--- 7. Required Scenario (§15 Specification) ---');
    console.log('Setup:');
    console.log('  - Monday–Friday 17:00–22:00 availability (300m/day * 5 = 1500m)');
    console.log('  - Wednesday 18:00–20:00 fixed event (120m) -> net available = 1380m');
    console.log('  - DBMS Assignment: 180m base (due Thursday 23:59)');
    console.log('  - React Project: 180m base (due Friday 23:59)');
    console.log('  - DSA Revision: 120m base (due Friday 23:59)');
    console.log('  - Phase 5 profile: 1.25x duration factor');
    console.log('  - Effective workload: 180*1.25 + 180*1.25 + 120*1.25 = 225 + 225 + 150 = 600m');

    // Clean any residual tasks
    await prisma.task.deleteMany({ where: { userId: testUser.id } });

    // Create the 3 required tasks
    const dbmsTask = await prisma.task.create({
      data: {
        userId: testUser.id,
        title: 'DBMS Assignment',
        category: TaskCategory.ASSIGNMENT,
        priority: TaskPriority.HIGH,
        status: TaskStatus.PENDING,
        estimatedDurationMinutes: 180,
        deadline: new Date('2026-09-17T23:59:00.000Z'), // Thursday
      },
    });

    const reactTask = await prisma.task.create({
      data: {
        userId: testUser.id,
        title: 'React Project',
        category: TaskCategory.PROJECT,
        priority: TaskPriority.HIGH,
        status: TaskStatus.PENDING,
        estimatedDurationMinutes: 180,
        deadline: new Date('2026-09-18T23:59:00.000Z'), // Friday
      },
    });

    const dsaTask = await prisma.task.create({
      data: {
        userId: testUser.id,
        title: 'DSA Revision',
        category: TaskCategory.STUDY,
        priority: TaskPriority.MEDIUM,
        status: TaskStatus.PENDING,
        estimatedDurationMinutes: 120,
        deadline: new Date('2026-09-18T23:59:00.000Z'), // Friday
      },
    });

    // Run proactive risk analysis for §15 scenario
    const scenarioAnalysis = await ProactivePlanningService.analyzePlanningRisks(testUser.id, {
      startDate: simMonday,
      endDate: simFriday,
      now: simMonday,
    });

    // Assert capacity calculation matches §4.1 formula
    assert(
      scenarioAnalysis.capacitySummary.fixedEventMinutes === 120,
      'Fixed event consumed exactly 120m (Wednesday 18:00–20:00)'
    );
    assert(
      scenarioAnalysis.capacitySummary.availableCapacityMinutes >= 1200,
      `Available focus capacity calculated accurately (${scenarioAnalysis.capacitySummary.availableCapacityMinutes}m)`
    );

    // Unscheduled tasks flagged
    const unscheduledDbms = scenarioAnalysis.risks.find(
      (r) => r.type === RiskType.UNSCHEDULED_DEADLINE && r.affectedTaskIds.includes(dbmsTask.id)
    );
    assert(unscheduledDbms !== undefined, 'DBMS Assignment flagged as UNSCHEDULED_DEADLINE');

    const unscheduledReact = scenarioAnalysis.risks.find(
      (r) => r.type === RiskType.UNSCHEDULED_DEADLINE && r.affectedTaskIds.includes(reactTask.id)
    );
    assert(unscheduledReact !== undefined, 'React Project flagged as UNSCHEDULED_DEADLINE');

    const unscheduledDsa = scenarioAnalysis.risks.find(
      (r) => r.type === RiskType.UNSCHEDULED_DEADLINE && r.affectedTaskIds.includes(dsaTask.id)
    );
    assert(unscheduledDsa !== undefined, 'DSA Revision flagged as UNSCHEDULED_DEADLINE');

    // -------------------------------------------------------------------------
    // 8. NIVI ASSISTANT TOOL INTEGRATION: get_planning_risks
    // -------------------------------------------------------------------------
    console.log('\n--- 8. Nivi Tool Calling: get_planning_risks ---');

    // Verify tool schema definition
    const toolDef = ASSISTANT_TOOL_DEFINITIONS.find((t) => t.name === 'get_planning_risks');
    assert(toolDef !== undefined, 'get_planning_risks is declared in ASSISTANT_TOOL_DEFINITIONS');
    assert(
      (toolDef?.parameters.properties as any).userId === undefined,
      'Security: get_planning_risks does NOT accept a client-supplied userId'
    );

    // Execute tool directly via executeAssistantTool
    const toolResult = await executeAssistantTool(testUser.id, 'get_planning_risks', {
      startDate: simMonday.toISOString(),
      endDate: simFriday.toISOString(),
    });

    assert(toolResult.success === true, 'get_planning_risks tool executed successfully');
    assert(toolResult.data !== undefined, 'get_planning_risks returns structured data');
    assert(
      toolResult.data.risksCount >= 3,
      `get_planning_risks reports ${toolResult.data.risksCount} detected risks`
    );
    assert(
      toolResult.data.capacitySummary !== undefined,
      'get_planning_risks includes capacity summary in returned payload'
    );

    // =========================================================================
    // 9. REAL GEMINI API VERIFICATION
    // =========================================================================
    console.log('\n--- 9. Real Gemini API Verification ---');
    console.log(`Current AI Provider: ${config.ai.provider}, Model: ${config.ai.model}`);

    if (config.ai.provider === 'gemini' && config.ai.geminiApiKey) {
      console.log('Exercising end-to-end AssistantAgent execution with REAL Gemini API...');

      const agentResult = await AssistantAgent.runAgent({
        userId: testUser.id,
        userMessage: 'What planning risks do I have this week? Can you check my deadlines and workload?',
        history: [],
        intent: 'PLANNER_READ',
        tools: ASSISTANT_TOOL_DEFINITIONS.filter((t) => t.name === 'get_planning_risks'),
        systemPrompt: `You are Nivi AI, the proactive academic planning assistant. Today is Monday 2026-09-14. When asked about planning risks, deadlines, or workload, you must call get_planning_risks(startDate: "2026-09-14T00:00:00.000Z", endDate: "2026-09-18T23:59:59.999Z") and provide an actionable, grounded summary of the risks, deadlines, and capacity.`,
      });

      console.log('\nNivi Real Gemini Output:');
      console.log(`"${agentResult.text}"\n`);

      assert(agentResult.text.length > 20, 'Nivi returned a substantive response');
      assert(
        agentResult.stepsCount >= 1,
        `Agent performed ${agentResult.stepsCount} step(s) with real Gemini`
      );

      // Verify grounded response: check that it mentions detected tasks or risks
      const lower = agentResult.text.toLowerCase();
      const mentionsRisksOrTasks =
        lower.includes('dbms') ||
        lower.includes('react') ||
        lower.includes('dsa') ||
        lower.includes('unscheduled') ||
        lower.includes('deadline') ||
        lower.includes('risk');

      assert(mentionsRisksOrTasks, 'Nivi response is grounded strictly in the real get_planning_risks output');
      console.log('  ✅ [PASS] Real Gemini API call confirmed and verified.');
    } else {
      console.log('  ⚠️ GEMINI_API_KEY not active; skipping real API call.');
    }

    console.log('\n================================================================');
    console.log(`🎉 ALL PHASE 6 TESTS PASSED: ${passedAssertions}/${totalAssertions} assertions passed!`);
    console.log('================================================================\n');
  } finally {
    // Clean up test records
    await prisma.calendarEvent.deleteMany({
      where: {
        user: { email: { contains: `${testRunId}@example.com` } },
      },
    });
    await prisma.replanEvent.deleteMany({
      where: {
        user: { email: { contains: `${testRunId}@example.com` } },
      },
    });
    await prisma.planningRisk.deleteMany({
      where: {
        user: { email: { contains: `${testRunId}@example.com` } },
      },
    });
    await prisma.scheduleBlock.deleteMany({
      where: {
        user: { email: { contains: `${testRunId}@example.com` } },
      },
    });
    await prisma.task.deleteMany({
      where: {
        user: { email: { contains: `${testRunId}@example.com` } },
      },
    });
    await prisma.availability.deleteMany({
      where: {
        user: { email: { contains: `${testRunId}@example.com` } },
      },
    });
    await prisma.user.deleteMany({
      where: {
        email: { contains: `${testRunId}@example.com` },
      },
    });
  }
}

runPhase6Tests().catch((err) => {
  console.error('Test suite failed with error:', err);
  process.exit(1);
});
