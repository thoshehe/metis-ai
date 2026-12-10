import assert from 'node:assert';
import { prisma } from '../src/core/database/prisma.js';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { UsersService } from '../src/modules/users/users.service.js';
import { PrimaryStruggle, EnergyPattern } from '@prisma/client';
import express from 'express';
import { usersRouter } from '../src/modules/users/users.routes.js';
import { authenticate } from '../src/core/middleware/auth.middleware.js';
import { errorHandler } from '../src/core/middleware/error.middleware.js';

/**
 * Phase 3B Integration Test:
 * Verifies that submitting onboarding from the frontend (with selectedAnswers,
 * mapped primaryStruggle, and energyPattern) results in a populated primaryStruggle
 * field in the database for a fresh test user.
 */
async function runPhase3BTests() {
  console.log('===============================================================');
  console.log('🧪 RUNNING PHASE 3B ONBOARDING SUBMISSION ACCEPTANCE TEST');
  console.log('===============================================================');

  // Set up mock express server matching production routing
  const app = express();
  app.use(express.json());
  app.use('/api/v1/users', authenticate, usersRouter);
  app.use(errorHandler);

  const server = app.listen(0);
  const port = (server.address() as any).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const testEmail = `phase3b_user_${Date.now()}@capstone.test`;
  let userId = '';

  try {
    // 1. Create fresh test user
    console.log('\n--- 1. Creating fresh test user ---');
    const authResult = await AuthService.signup({
      email: testEmail,
      password: 'StrongPassword123!',
      name: 'Phase 3B Test User',
      timezone: 'UTC',
    });
    userId = authResult.user.id;
    const token = authResult.tokens.accessToken;

    console.log(`Created user: ${userId} (${testEmail})`);
    assert(authResult.user.isOnboardingCompleted === false, 'Fresh user has isOnboardingCompleted: false');

    // 2. Check initial database state
    console.log('\n--- 2. Verifying database state before submission ---');
    const initialPrefs = await prisma.userPreferences.findUnique({ where: { userId } });
    assert(initialPrefs?.primaryStruggle === null, 'Initial database primaryStruggle is null');

    // 3. Complete onboarding with mapped selectedAnswers as sent by OnboardingPage.tsx
    console.log('\n--- 3. Posting onboarding submission payload from OnboardingPage.tsx ---');
    const frontendPayload = {
      primaryStruggle: 'DEADLINE_ANXIETY',
      selectedAnswers: {
        1: 'afternoon',
        2: 'DEADLINE_ANXIETY',
        3: 'fitness',
        4: 'skills',
      },
      preferences: {
        primaryStruggle: 'DEADLINE_ANXIETY',
        energyPattern: 'AFTERNOON_PEAK',
      },
    };

    const res = await fetch(`${baseUrl}/api/v1/users/onboarding/complete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(frontendPayload),
    });

    assert.strictEqual(res.status, 200, `POST onboarding complete returned 200 (got ${res.status})`);
    const resJson: any = await res.json();
    assert.strictEqual(resJson.success, true, 'Response reports success: true');
    assert.strictEqual(resJson.data.isOnboardingCompleted, true, 'Response reports isOnboardingCompleted: true');
    assert.strictEqual(resJson.data.preferences?.primaryStruggle, 'DEADLINE_ANXIETY', 'Response returns primaryStruggle: DEADLINE_ANXIETY');

    // 4. Directly query database with Prisma to ensure persistence
    console.log('\n--- 4. Querying database directly via Prisma Client ---');
    const dbUser = await prisma.user.findUnique({ where: { id: userId } });
    assert(dbUser !== null, 'User found in DB');
    assert.strictEqual(dbUser?.isOnboardingCompleted, true, 'DB User has isOnboardingCompleted: true');

    const dbPrefs = await prisma.userPreferences.findUnique({ where: { userId } });
    assert(dbPrefs !== null, 'UserPreferences record exists in DB');
    assert.strictEqual(dbPrefs?.primaryStruggle, PrimaryStruggle.DEADLINE_ANXIETY, 'DB UserPreferences has primaryStruggle populated as DEADLINE_ANXIETY');
    assert.strictEqual(dbPrefs?.energyPattern, EnergyPattern.AFTERNOON_PEAK, 'DB UserPreferences has energyPattern populated as AFTERNOON_PEAK');
    console.log('✅ Direct database inspection passed: primaryStruggle =', dbPrefs?.primaryStruggle);

    // 5. Canonical read path verification via UsersService
    console.log('\n--- 5. Verifying UsersService read path ---');
    const svcPrefs = await UsersService.getPreferences(userId);
    assert.strictEqual(svcPrefs.primaryStruggle, PrimaryStruggle.DEADLINE_ANXIETY, 'UsersService returns primaryStruggle: DEADLINE_ANXIETY');

    console.log('\n===============================================================');
    console.log('🎉 PHASE 3B ACCEPTANCE CRITERIA FULLY VERIFIED');
    console.log('===============================================================');
  } finally {
    server.close();
    if (userId) {
      console.log('Cleaning up test data...');
      await prisma.userPreferences.deleteMany({ where: { userId } });
      await prisma.refreshToken.deleteMany({ where: { userId } });
      await prisma.user.deleteMany({ where: { id: userId } });
      console.log('Teardown complete.');
    }
  }
}

runPhase3BTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Test failed:', err);
    process.exit(1);
  });
