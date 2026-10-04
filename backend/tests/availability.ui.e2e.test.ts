import assert from 'node:assert';
import { prisma } from '../src/core/database/prisma.js';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { AvailabilityService } from '../src/modules/availability/availability.service.js';
import { TasksService } from '../src/modules/tasks/tasks.service.js';
import { PlannerService } from '../src/modules/planner/planner.service.js';
import { DayOfWeek, TaskCategory, TaskPriority } from '@prisma/client';

async function runAvailabilityE2ETest() {
  console.log('🧪 Starting Availability UI & Auto-Plan Constraint E2E Test...');
  const ts = Date.now();
  const auth = await AuthService.signup({
    email: `avail_test_${ts}@zeitplan.test`,
    name: 'Availability Test User',
    password: 'Password123!',
    timezone: 'UTC',
  });
  const user = auth.user;

  try {
    // 1. Verify initially 0 availability windows
    const initialList = await AvailabilityService.listAvailability(user.id);
    assert(initialList.length === 0, 'Initially 0 availability windows');
    console.log('✅ Step 1: Initial empty availability list verified');

    // 2. Add an availability window: Monday 14:00 to 16:00 UTC (120 minutes)
    const windowStart = '1970-01-01T14:00:00.000Z';
    const windowEnd = '1970-01-01T16:00:00.000Z';
    const created = await AvailabilityService.createAvailability(user.id, {
      dayOfWeek: DayOfWeek.MONDAY,
      startTime: windowStart,
      endTime: windowEnd,
    });

    assert(created.id, 'Availability record created with valid ID');
    assert(created.dayOfWeek === DayOfWeek.MONDAY, 'Availability dayOfWeek is MONDAY');
    console.log('✅ Step 2: Added availability window: Monday 14:00 - 16:00 UTC');

    // 3. See availability in list
    const afterAddList = await AvailabilityService.listAvailability(user.id);
    assert(afterAddList.length === 1, 'Availability list contains 1 window');
    assert(afterAddList[0].id === created.id, 'Window in list matches created ID');
    console.log('✅ Step 3: Verified availability list displays the created window');

    // 4. Create a 60-minute task
    // Date: Monday, 2026-09-14
    const task = await TasksService.createTask(user.id, {
      title: 'Constrained Biology Study',
      category: TaskCategory.STUDY,
      priority: TaskPriority.HIGH,
      estimatedDuration: 60,
      deadline: '2026-09-14T23:59:59.000Z',
    });
    console.log('✅ Step 4: Created test task with deadline Monday 2026-09-14');

    // 5. Run Auto-Plan for Monday 2026-09-14
    const planResult = await PlannerService.generatePlan(user.id, {
      startDate: '2026-09-14T00:00:00.000Z',
      endDate: '2026-09-14T23:59:59.999Z',
      bufferMinutes: 5,
    });

    assert(planResult.scheduleBlocks.length >= 1, 'Task was scheduled in the availability window');
    const scheduledBlock = planResult.scheduleBlocks.find((b) => b.taskId === task.id);
    assert(scheduledBlock, 'Task schedule block exists');

    const blockStart = new Date(scheduledBlock.startTime);
    const blockEnd = new Date(scheduledBlock.endTime);
    console.log(`Scheduled block time: ${blockStart.toISOString()} -> ${blockEnd.toISOString()}`);

    // Verify it is placed inside 14:00 - 16:00 on Monday
    const expectedWindowStart = new Date('2026-09-14T14:00:00.000Z');
    const expectedWindowEnd = new Date('2026-09-14T16:00:00.000Z');
    assert(
      blockStart >= expectedWindowStart && blockEnd <= expectedWindowEnd,
      'Scheduled block is strictly placed within user-configured availability window (Monday 14:00 - 16:00)!'
    );
    console.log('✅ Step 5: Auto-Plan strictly respected custom availability constraint!');

    // 6. Delete availability window
    const delResult = await AvailabilityService.deleteAvailability(user.id, created.id);
    assert(delResult.deletedId === created.id, 'Delete result confirms deleted ID');

    const finalList = await AvailabilityService.listAvailability(user.id);
    assert(finalList.length === 0, 'Availability list is empty after deletion');
    console.log('✅ Step 6: Verified availability window deleted and no longer in list');

    console.log('\n🎉 ALL AVAILABILITY TESTS PASSED SUCCESSFULLY!');
  } finally {
    // Cleanup
    await prisma.scheduleBlock.deleteMany({ where: { userId: user.id } });
    await prisma.availability.deleteMany({ where: { userId: user.id } });
    await prisma.task.deleteMany({ where: { userId: user.id } });
    await prisma.userPreferences.deleteMany({ where: { userId: user.id } });
    await prisma.user.deleteMany({ where: { id: user.id } });
  }
}

runAvailabilityE2ETest().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
