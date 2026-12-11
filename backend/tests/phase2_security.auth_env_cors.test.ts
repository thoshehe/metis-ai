import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { CalendarProvider } from '@prisma/client';
import { buildConfig, KNOWN_INSECURE_JWT_SECRETS } from '../src/config/env.js';
import { createApp, isOriginAllowed } from '../src/app.js';
import { prisma } from '../src/core/database/prisma.js';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { CalendarService } from '../src/modules/calendar/calendar.service.js';

async function runSecurityTests() {
  console.log('===============================================================');
  console.log('RUNNING PHASE 2 PRODUCTION SECURITY REGRESSION SUITE');
  console.log('===============================================================\n');

  const origNodeEnv = process.env.NODE_ENV;
  const origEnableDemo = process.env.ENABLE_DEMO_AUTH;
  const origEnableMockCal = process.env.ENABLE_MOCK_CALENDAR;
  const origCorsOrigins = process.env.CORS_ORIGINS;
  const createdUserIds: string[] = [];

  try {
    // -------------------------------------------------------------------------
    // 1. JWT Configuration Validation Tests
    // -------------------------------------------------------------------------
    console.log('--- 1. JWT configuration validation ---');
    const devCfg = buildConfig({ NODE_ENV: 'development' });
    assert.ok(devCfg.jwt.accessSecret.length > 0, 'Development config stays usable without env secrets');
    assert.equal(devCfg.isProduction, false);
    assert.equal(devCfg.auth.enableDemoAuth, false, 'Demo auth defaults to false even in development');

    const explicitDevCfg = buildConfig({ NODE_ENV: 'development', ENABLE_DEMO_AUTH: 'true' });
    assert.equal(explicitDevCfg.auth.enableDemoAuth, true, 'Demo auth requires explicit ENABLE_DEMO_AUTH=true in dev');

    const prodWithDemoFlag = buildConfig({
      NODE_ENV: 'production',
      ENABLE_DEMO_AUTH: 'true',
      JWT_ACCESS_SECRET: 'A9x!ProdAccessSecretKey_2026_SecureRandom_01',
      JWT_REFRESH_SECRET: 'B8y@ProdRefreshSecretKey_2026_SecureRandom_02',
    });
    assert.equal(prodWithDemoFlag.auth.enableDemoAuth, false, 'Production never enables demo auth');

    const invalidProdCases: Array<{ name: string; env: NodeJS.ProcessEnv; secretToCheckNotLeaked?: string }> = [
      { name: 'missing secrets', env: { NODE_ENV: 'production' } },
      {
        name: 'empty access secret',
        env: {
          NODE_ENV: 'production',
          JWT_ACCESS_SECRET: '   ',
          JWT_REFRESH_SECRET: 'B8y@ProdRefreshSecretKey_2026_SecureRandom_02',
        },
      },
      {
        name: 'short access secret',
        env: {
          NODE_ENV: 'production',
          JWT_ACCESS_SECRET: 'too_short_secret_value_12345',
          JWT_REFRESH_SECRET: 'B8y@ProdRefreshSecretKey_2026_SecureRandom_02',
        },
        secretToCheckNotLeaked: 'too_short_secret_value_12345',
      },
      {
        name: 'known insecure default access secret',
        env: {
          NODE_ENV: 'production',
          JWT_ACCESS_SECRET: 'default_jwt_access_secret_for_development_mode',
          JWT_REFRESH_SECRET: 'B8y@ProdRefreshSecretKey_2026_SecureRandom_02',
        },
        secretToCheckNotLeaked: 'default_jwt_access_secret_for_development_mode',
      },
      {
        name: 'known insecure default refresh secret',
        env: {
          NODE_ENV: 'production',
          JWT_ACCESS_SECRET: 'A9x!ProdAccessSecretKey_2026_SecureRandom_01',
          JWT_REFRESH_SECRET: 'placeholder_redacted',
        },
        secretToCheckNotLeaked: 'placeholder_redacted',
      },
      {
        name: 'identical access and refresh secrets',
        env: {
          NODE_ENV: 'production',
          JWT_ACCESS_SECRET: 'SameLongSecretValueForBothTokens_2026_999999',
          JWT_REFRESH_SECRET: 'SameLongSecretValueForBothTokens_2026_999999',
        },
        secretToCheckNotLeaked: 'SameLongSecretValueForBothTokens_2026_999999',
      },
    ];

    for (const c of invalidProdCases) {
      let threw = false;
      try {
        buildConfig(c.env);
      } catch (err: any) {
        threw = true;
        if (c.secretToCheckNotLeaked) {
          assert.equal(
            String(err.message).includes(c.secretToCheckNotLeaked),
            false,
            `Error message must never print secret value (${c.name})`
          );
        }
      }
      assert.equal(threw, true, `Production config must throw for ${c.name}`);
    }

    for (const known of KNOWN_INSECURE_JWT_SECRETS) {
      assert.throws(() =>
        buildConfig({
          NODE_ENV: 'production',
          JWT_ACCESS_SECRET: known,
          JWT_REFRESH_SECRET: 'B8y@ProdRefreshSecretKey_2026_SecureRandom_02',
        })
      );
    }

    // Verify server startup refuses to boot in production with invalid JWT secret
    let startupRejected = false;
    try {
      execFileSync(process.execPath, ['./node_modules/tsx/dist/cli.mjs', 'src/server.ts'], {
        cwd: process.cwd(),
        env: {
          ...process.env,
          NODE_ENV: 'production',
          JWT_ACCESS_SECRET: '',
          JWT_REFRESH_SECRET: '',
        },
        stdio: 'pipe',
      });
    } catch {
      startupRejected = true;
    }
    assert.equal(startupRejected, true, 'Server process refuses to start in production without valid JWT secrets');
    console.log('  PASS: JWT production validation and dev usability');

    // -------------------------------------------------------------------------
    // 2. Auth Bypass Regression Tests
    // -------------------------------------------------------------------------
    console.log('--- 2. Authentication bypass regression tests ---');
    const existingDemoUser = await prisma.user.findUnique({ where: { email: 'alex@zeitplan.ai' } });
    const tempEmail = `sec_auth_${randomUUID()}@example.test`;
    const realPassword = `RealAuth!${randomUUID()}`;
    const signup = await AuthService.signup({
      name: 'Security Test User',
      email: tempEmail,
      password: realPassword,
      timezone: 'UTC',
    });
    createdUserIds.push(signup.user.id);

    // Legitimate login works in production
    process.env.NODE_ENV = 'production';
    process.env.ENABLE_DEMO_AUTH = 'true';
    const legitLogin = await AuthService.login({ email: tempEmail, password: realPassword });
    assert.equal(legitLogin.user.email, tempEmail, 'Legitimate user login succeeds in production');

    // Wrong password rejected in production
    await assert.rejects(
      () => AuthService.login({ email: tempEmail, password: 'password123' }),
      /Invalid email or password/
    );

    // Demo account bypass MUST fail in production
    if (existingDemoUser) {
      // Check if existing demo user already had a password123 hash (only fail if hash doesn't legitimately match)
      const legitMatchesLower = await bcrypt.compare('password123', existingDemoUser.passwordHash);
      if (!legitMatchesLower) {
        await assert.rejects(
          () => AuthService.login({ email: 'alex@zeitplan.ai', password: 'password123' }),
          /Invalid email or password/,
          'Hardcoded password123 fallback must not bypass bcrypt for alex@zeitplan.ai in production'
        );
      }
      const legitMatchesUpper = await bcrypt.compare('Password123!', existingDemoUser.passwordHash);
      if (!legitMatchesUpper) {
        await assert.rejects(
          () => AuthService.login({ email: 'alex@zeitplan.ai', password: 'Password123!' }),
          /Invalid email or password/,
          'Hardcoded Password123! fallback must not bypass bcrypt for alex@zeitplan.ai in production'
        );
      }
    } else {
      // No pre-existing alex@zeitplan.ai: create one with a distinct non-demo password, test production rejection, then clean up
      const distinctDemoPass = `DistinctPass!${randomUUID()}`;
      const createdDemo = await AuthService.signup({
        name: 'Alex Rivera',
        email: 'alex@zeitplan.ai',
        password: distinctDemoPass,
        timezone: 'America/New_York',
      });
      createdUserIds.push(createdDemo.user.id);

      await assert.rejects(
        () => AuthService.login({ email: 'alex@zeitplan.ai', password: 'password123' }),
        /Invalid email or password/,
        'Production must reject hardcoded password123 even for alex@zeitplan.ai'
      );
      await assert.rejects(
        () => AuthService.login({ email: 'alex@zeitplan.ai', password: 'Password123!' }),
        /Invalid email or password/,
        'Production must reject hardcoded Password123! even for alex@zeitplan.ai'
      );
      const validDemoLogin = await AuthService.login({ email: 'alex@zeitplan.ai', password: distinctDemoPass });
      assert.equal(validDemoLogin.user.email, 'alex@zeitplan.ai');
    }

    // Even in development, without ENABLE_DEMO_AUTH=true, demo auto-provision & fallback are disabled
    process.env.NODE_ENV = 'development';
    process.env.ENABLE_DEMO_AUTH = 'false';
    if (!existingDemoUser && createdUserIds.length > 1) {
      // Remove createdDemo so we can test !user auto-provision guard
      const demoId = createdUserIds.pop()!;
      await prisma.user.delete({ where: { id: demoId } });
      await assert.rejects(
        () => AuthService.login({ email: 'alex@zeitplan.ai', password: 'password123' }),
        /Invalid email or password/,
        'Development without ENABLE_DEMO_AUTH=true must not auto-provision demo user'
      );

      // In production, even with ENABLE_DEMO_AUTH=true, !user auto-provision is disabled
      process.env.NODE_ENV = 'production';
      process.env.ENABLE_DEMO_AUTH = 'true';
      await assert.rejects(
        () => AuthService.login({ email: 'alex@zeitplan.ai', password: 'password123' }),
        /Invalid email or password/,
        'Production must never auto-provision demo user even if ENABLE_DEMO_AUTH=true'
      );
    }
    console.log('  PASS: Hardcoded password bypass removed and demo auth isolated');

    // -------------------------------------------------------------------------
    // 3. CORS & Helmet CSP Tests
    // -------------------------------------------------------------------------
    console.log('--- 3. CORS & Helmet CSP checks ---');
    assert.equal(
      isOriginAllowed('https://app.metis.example', {
        isProduction: true,
        allowedOrigins: ['https://app.metis.example'],
      }),
      true
    );
    assert.equal(
      isOriginAllowed('https://evil.example', {
        isProduction: true,
        allowedOrigins: ['https://app.metis.example'],
      }),
      false
    );
    assert.equal(
      isOriginAllowed('http://localhost:3000', {
        isProduction: true,
        allowedOrigins: ['https://app.metis.example'],
      }),
      false,
      'Production rejects localhost unless explicitly allowlisted'
    );
    assert.equal(
      isOriginAllowed('http://localhost:3000', {
        isProduction: false,
        allowedOrigins: [],
      }),
      true,
      'Development preserves localhost frontend connectivity'
    );

    process.env.NODE_ENV = 'production';
    process.env.CORS_ORIGINS = 'https://app.metis.example';
    const prodApp = createApp();
    const server = prodApp.listen(0);
    const port = (server.address() as any).port;
    try {
      const allowedRes = await fetch(`http://127.0.0.1:${port}/health`, {
        headers: { Origin: 'https://app.metis.example' },
      });
      assert.equal(allowedRes.status, 200);
      assert.equal(allowedRes.headers.get('access-control-allow-origin'), 'https://app.metis.example');
      assert.ok(allowedRes.headers.get('content-security-policy')?.includes("default-src 'self'"));

      const blockedRes = await fetch(`http://127.0.0.1:${port}/health`, {
        headers: { Origin: 'https://evil.example' },
      });
      assert.equal(blockedRes.headers.get('access-control-allow-origin'), null);
    } finally {
      server.close();
    }
    console.log('  PASS: Explicit CORS origin policy and production CSP verified');

    // -------------------------------------------------------------------------
    // 4. Calendar Mock Guard Tests
    // -------------------------------------------------------------------------
    console.log('--- 4. Calendar OAuth mock guard checks ---');
    process.env.NODE_ENV = 'production';
    process.env.ENABLE_MOCK_CALENDAR = 'true';
    await assert.rejects(
      () =>
        CalendarService.connectCalendar(signup.user.id, {
          provider: CalendarProvider.GOOGLE,
          accessToken: 'fake',
          externalCalendarId: 'primary',
        }),
      /not implemented for production/i
    );
    await assert.rejects(
      () => CalendarService.syncCalendar(signup.user.id, { days: 3 }),
      /not implemented for production/i
    );
    const connCount = await prisma.calendarConnection.count({ where: { userId: signup.user.id } });
    assert.equal(connCount, 0, 'Production calendar stub must not persist mock connections');

    // Local fixed event CRUD continues working in production
    const localEv = await CalendarService.createEvent(signup.user.id, {
      title: 'Local Fixed Class',
      startTime: new Date(Date.now() + 3600000).toISOString(),
      endTime: new Date(Date.now() + 7200000).toISOString(),
    });
    assert.equal(localEv.title, 'Local Fixed Class');
    console.log('  PASS: Mock calendar OAuth blocked in production while local events remain functional');

    console.log('\nALL PHASE 2 SECURITY REGRESSION TESTS PASSED.');
  } finally {
    process.env.NODE_ENV = origNodeEnv;
    process.env.ENABLE_DEMO_AUTH = origEnableDemo;
    process.env.ENABLE_MOCK_CALENDAR = origEnableMockCal;
    process.env.CORS_ORIGINS = origCorsOrigins;
    for (const id of createdUserIds) {
      await prisma.user.deleteMany({ where: { id } }).catch(() => {});
    }
    await prisma.$disconnect();
  }
}

runSecurityTests().catch((err) => {
  console.error('Security test failure:', err);
  process.exit(1);
});
