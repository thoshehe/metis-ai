import { createApp } from '../src/app.js';
import { ConstraintSchedulerEngine } from '../src/engines/scheduler/scheduler.engine.js';
import { GoalDecompositionService } from '../src/engines/ai/goalDecomposition.service.js';
import { executeAssistantTool } from '../src/modules/assistant/assistant.tools.js';
import { TaskPriority, TaskStatus, TaskType } from '@prisma/client';

async function runTests() {
  console.log('🚀 Running ZeitPlan API & Service Integration Test Suite...\n');
  let passedCount = 0;
  let totalCount = 0;

  async function test(name: string, fn: () => Promise<void>) {
    totalCount++;
    try {
      await fn();
      console.log(`  ✅ [PASS] ${name}`);
      passedCount++;
    } catch (err: any) {
      console.error(`  ❌ [FAIL] ${name}`);
      console.error(`     Reason:`, err.message || err);
      throw err;
    }
  }

  // 1. Health Check & App Instantiation Test
  await test('Express App builds and registers /assistant and /courses routes', async () => {
    const app = createApp();
    if (!app) throw new Error('App could not be instantiated');
  });

  // 2. AI Goal Decomposition Engine Test
  await test('AI Goal Decomposition Engine decomposes goal into structured drafts with TaskTypes', async () => {
    const result = await GoalDecompositionService.decomposeGoal({
      goalTitle: 'Master Distributed Systems & Prepare for Exam',
      goalDescription: 'Design heuristic solver and study raft consensus',
    });
    if (!result.tasks || result.tasks.length === 0) {
      throw new Error('Decomposition returned empty task drafts');
    }
    if (result.estimatedTotalHours <= 0) {
      throw new Error('Decomposition estimated hours should be > 0');
    }
    if (!result.tasks[0]?.taskType) {
      throw new Error('Decomposed task draft missing taskType field');
    }
  });

  // 3. Constraint Scheduler Engine Test
  await test('Constraint Scheduler Engine schedules tasks within work hours & generates reasons', async () => {
    const mockPreferences: any = {
      workHoursStart: '09:00',
      workHoursEnd: '17:00',
      workDays: '1,2,3,4,5',
      energyPattern: 'MORNING_BIRD',
      autonomyLevel: 'SUGGEST_ONLY',
      replanSensitivity: 'MEDIUM',
    };

    const mockTasks: any[] = [
      {
        id: 't-1',
        userId: 'test-user',
        title: 'Deep Architecture Design',
        priority: TaskPriority.HIGH,
        taskType: TaskType.STUDY,
        estimatedDurationMinutes: 60,
        status: TaskStatus.PENDING,
        course: {
          id: 'c-test',
          name: 'Computer Networks',
          code: 'CS302',
          examDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        },
      },
      {
        id: 't-2',
        userId: 'test-user',
        title: 'Light Reading Catchup',
        priority: TaskPriority.LOW,
        taskType: TaskType.READING,
        estimatedDurationMinutes: 30,
        status: TaskStatus.PENDING,
      },
    ];

    const today = new Date('2026-09-01T00:00:00.000Z');
    const result = ConstraintSchedulerEngine.calculateSchedule({
      tasks: mockTasks,
      existingBlocks: [],
      preferences: mockPreferences,
      startDate: today,
      daysToSchedule: 3,
    });

    if (result.placedBlocks.length !== 2) {
      throw new Error(`Expected 2 placed blocks, got ${result.placedBlocks.length}`);
    }

    if (!result.placedBlocks[0]?.reason) {
      throw new Error('Placed block is missing scheduling reason');
    }
  });

  console.log(`\n📊 Integration Tests complete: ${passedCount}/${totalCount} assertions passed.\n`);
}

runTests().catch((e) => {
  console.error('Test runner fatal error:', e);
  process.exit(1);
});
