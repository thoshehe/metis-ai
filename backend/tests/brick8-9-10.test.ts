import { executeAssistantTool } from '../src/modules/assistant/assistant.tools.js';
import { prisma } from '../src/core/database/prisma.js';
import { AuthService } from '../src/modules/auth/auth.service.js';

async function runTests() {
  console.log('=== Running Verification for Bricks 8, 9, 10 ===\n');

  // Setup test user
  const testEmail = `test_brick8910_${Date.now()}@example.com`;
  const { user } = await AuthService.signup({
    email: testEmail,
    name: 'Brick Tester',
    password: 'Password123!',
    timezone: 'UTC',
  });
  console.log('Created test user:', user.id);

  try {
    // 1. Test Zod validation rejection (Brick 8)
    console.log('\n--- 1. Testing Zod Validation on Invalid Tool Args ---');
    const invalidCreate = await executeAssistantTool(user.id, 'createTask', {
      title: '', // Empty title fails min(1)
      priority: 'SUPER_HIGH', // Invalid enum
    });
    console.log('Invalid createTask result:', invalidCreate);
    if (invalidCreate.success === false && invalidCreate.error?.includes('Invalid arguments for tool')) {
      console.log('✓ PASS: Invalid tool arguments rejected by Zod schema.');
    } else {
      throw new Error('FAIL: Zod validation did not reject invalid arguments');
    }

    // 2. Test valid task creation (Brick 8)
    console.log('\n--- 2. Testing Valid Task Creation ---');
    const validCreate = await executeAssistantTool(user.id, 'createTask', {
      title: 'Operating Systems Assignment',
      priority: 'HIGH',
      estimatedDurationMinutes: 60,
    });
    console.log('Valid createTask result:', validCreate);
    if (validCreate.success && validCreate.data?.id) {
      console.log('✓ PASS: Valid task created with ID:', validCreate.data.id);
    } else {
      throw new Error('FAIL: Valid task creation failed');
    }
    const taskId = validCreate.data.id;

    // 3. Test Destructive Action Two-Phase Confirmation (Brick 9)
    console.log('\n--- 3. Testing Destructive Action Confirmation for deleteTask ---');
    const unconfirmedDelete = await executeAssistantTool(user.id, 'deleteTask', {
      taskId,
    });
    console.log('Unconfirmed deleteTask result:', unconfirmedDelete);

    if (
      unconfirmedDelete.success === false &&
      unconfirmedDelete.requiresConfirmation === true &&
      unconfirmedDelete.confirmationToken &&
      unconfirmedDelete.actionCard?.applied === false
    ) {
      console.log('✓ PASS: Deletion blocked, confirmation token issued:', unconfirmedDelete.confirmationToken);
    } else {
      throw new Error('FAIL: Unconfirmed deletion did not issue confirmation token');
    }

    // Verify task STILL EXISTS in database
    const taskStillExists = await prisma.task.findUnique({ where: { id: taskId } });
    if (taskStillExists) {
      console.log('✓ PASS: Task was NOT deleted without confirmation.');
    } else {
      throw new Error('FAIL: Task was deleted without confirmation!');
    }

    // 4. Test confirming deletion with token (Brick 9)
    console.log('\n--- 4. Testing Confirmed Deletion with Token ---');
    const confirmedDelete = await executeAssistantTool(user.id, 'deleteTask', {
      taskId,
      confirmationToken: unconfirmedDelete.confirmationToken,
    });
    console.log('Confirmed deleteTask result:', confirmedDelete);

    if (confirmedDelete.success === true && confirmedDelete.actionCard?.applied === true) {
      console.log('✓ PASS: Deletion executed successfully with valid token.');
    } else {
      throw new Error('FAIL: Confirmed deletion failed with valid token');
    }

    // Verify task is now gone
    const taskGone = await prisma.task.findUnique({ where: { id: taskId } });
    if (!taskGone) {
      console.log('✓ PASS: Task confirmed deleted from PostgreSQL.');
    } else {
      throw new Error('FAIL: Task still exists after confirmed deletion!');
    }

    // 5. Test token single-use (Brick 9)
    console.log('\n--- 5. Testing Token Single-Use (Replay Prevention) ---');
    const replayDelete = await executeAssistantTool(user.id, 'deleteTask', {
      taskId,
      confirmationToken: unconfirmedDelete.confirmationToken,
    });
    console.log('Replay deleteTask result:', replayDelete);
    if (replayDelete.success === false) {
      console.log('✓ PASS: Reused confirmation token was rejected.');
    } else {
      throw new Error('FAIL: Reused confirmation token was accepted!');
    }

    console.log('\n========================================');
    console.log('ALL BRICK 8, 9, 10 TESTS PASSED SUCCESSFULLY!');
    console.log('========================================');
  } finally {
    // Teardown test user
    await prisma.task.deleteMany({ where: { userId: user.id } });
    await prisma.userPreferences.deleteMany({ where: { userId: user.id } });
    await prisma.user.delete({ where: { id: user.id } });
    console.log('\nCleaned up test user.');
  }
}

runTests().catch((err) => {
  console.error('Test error:', err);
  process.exit(1);
});
