import { createApp } from '../src/app.js';
import { prisma } from '../src/core/database/prisma.js';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { UsersService } from '../src/modules/users/users.service.js';
import { PrimaryStruggle, EnergyPattern } from '@prisma/client';
import http from 'http';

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
    throw new Error(`Assertion failed: ${testName} - ${details || ''}`);
  }
}

async function runOnboardingStruggleTests() {
  console.log('========================================================================');
  console.log('🧪 RUNNING PHASE 3A: PERSIST ONBOARDING STRUGGLE DATA ACCEPTANCE TEST');
  console.log('========================================================================\n');

  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address() as any;
  const baseUrl = `http://localhost:${address.port}`;

  const timestamp = Date.now();
  const email = `test-struggle-${timestamp}@plandule.test`;
  let userId = '';

  try {
    // 1. Create test user through AuthService
    console.log('--- 1. Setting up authenticated test user ---');
    const signupRes = await AuthService.signup({
      email,
      name: 'Test Struggle User',
      password: 'Password123!',
      timezone: 'America/New_York',
    });
    userId = signupRes.user.id;
    const token = signupRes.tokens.accessToken;
    assert(Boolean(userId && token), 'User registered with auth token');

    // 2. Initial state verification: primaryStruggle should initially be null/undefined
    console.log('\n--- 2. Checking initial UserPreferences state ---');
    const initialPrefs = await UsersService.getPreferences(userId);
    assert(initialPrefs.primaryStruggle === null || initialPrefs.primaryStruggle === undefined, 'Initial primaryStruggle is unset (null)');
    const initialUser = await UsersService.getUserById(userId);
    assert(initialUser.isOnboardingCompleted === false, 'Initial isOnboardingCompleted is false');

    // 3. Test Real Path: POST /api/v1/users/onboarding/complete with primaryStruggle & preferences
    console.log('\n--- 3. Testing POST /api/v1/users/onboarding/complete ---');
    const postPayload = {
      primaryStruggle: 'PROCRASTINATION',
      preferences: {
        energyPattern: 'MORNING_BIRD',
      },
    };

    const res = await fetch(`${baseUrl}/api/v1/users/onboarding/complete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(postPayload),
    });

    assert(res.status === 200, `POST /api/v1/users/onboarding/complete returned 200 OK (got ${res.status})`);
    const resData: any = await res.json();
    assert(resData.success === true, 'Response payload has success: true');
    assert(resData.data.isOnboardingCompleted === true, 'Response payload reports isOnboardingCompleted: true');
    assert(
      resData.data.preferences?.primaryStruggle === 'PROCRASTINATION',
      'Response payload returns primaryStruggle: PROCRASTINATION'
    );
    assert(
      resData.data.preferences?.energyPattern === 'MORNING_BIRD',
      'Response payload returns energyPattern: MORNING_BIRD'
    );

    // 4. Test Canonical Read Path: UsersService.getPreferences & UsersService.getUserById
    console.log('\n--- 4. Verifying persistence via canonical UsersService read path ---');
    const persistedPrefs = await UsersService.getPreferences(userId);
    assert(
      persistedPrefs.primaryStruggle === PrimaryStruggle.PROCRASTINATION,
      'UsersService.getPreferences confirms primaryStruggle === PROCRASTINATION'
    );
    assert(
      persistedPrefs.energyPattern === EnergyPattern.MORNING_BIRD,
      'UsersService.getPreferences confirms energyPattern === MORNING_BIRD'
    );

    const persistedUser = await UsersService.getUserById(userId);
    assert(
      persistedUser.isOnboardingCompleted === true,
      'UsersService.getUserById confirms isOnboardingCompleted === true'
    );

    // 5. Test Schema Validation Rejection for invalid enum value
    console.log('\n--- 5. Testing validation rejection for invalid struggle value ---');
    const invalidRes = await fetch(`${baseUrl}/api/v1/users/onboarding/complete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        primaryStruggle: 'INVALID_STRUGGLE_ENUM_VALUE',
      }),
    });

    assert(invalidRes.status === 422, `Invalid enum rejected with 422 Unprocessable Entity (got ${invalidRes.status})`);
    const invalidData: any = await invalidRes.json();
    assert(invalidData.success === false, 'Validation failure returns success: false');

    // 6. Test Backwards Compatibility: POST /api/v1/users/me/onboarding-complete
    console.log('\n--- 6. Testing backwards compatibility with /api/v1/users/me/onboarding-complete ---');
    const compatRes = await fetch(`${baseUrl}/api/v1/users/me/onboarding-complete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        primaryStruggle: 'DEADLINE_ANXIETY',
      }),
    });

    assert(compatRes.status === 200, `POST /api/v1/users/me/onboarding-complete returned 200 OK (got ${compatRes.status})`);
    const updatedPrefs = await UsersService.getPreferences(userId);
    assert(
      updatedPrefs.primaryStruggle === PrimaryStruggle.DEADLINE_ANXIETY,
      'UsersService.getPreferences confirms primaryStruggle updated to DEADLINE_ANXIETY via alias route'
    );

    console.log('\n========================================================================');
    console.log(`🎉 ALL PHASE 3A ONBOARDING STRUGGLE ACCEPTANCE TESTS PASSED: ${passed}/${total}`);
    console.log('========================================================================\n');
  } finally {
    server.close();
    if (userId) {
      console.log('Cleaning up test data...');
      await prisma.userPreferences.deleteMany({ where: { userId } });
      await prisma.refreshToken.deleteMany({ where: { userId } });
      await prisma.user.deleteMany({ where: { id: userId } });
      console.log('Teardown complete. Zero test residue left in database.\n');
    }
  }
}

runOnboardingStruggleTests().catch((err) => {
  console.error('Fatal Test Runner Error:', err);
  process.exit(1);
});
