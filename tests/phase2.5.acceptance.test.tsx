import React from 'react';
import { renderToString } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createApp } from '../backend/src/app.js';
import { prisma } from '../backend/src/core/database/prisma.js';
import { AuthService } from '../backend/src/modules/auth/auth.service.js';
import { api } from '../frontend/src/lib/api.js';
import { RiskAlertBanner } from '../frontend/src/components/ui/RiskAlertBanner.js';
import { ReplanHistory } from '../frontend/src/components/ui/ReplanHistory.js';
import {
  TaskPriority,
  TaskStatus,
  TaskType,
  ReplanTrigger,
  ReplanUserAction,
  DayOfWeek,
} from '../backend/node_modules/@prisma/client/index.js';

let totalTests = 0;
let passedTests = 0;

function assert(condition: boolean, name: string, details?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✅ [PASS] ${name}`);
  } else {
    console.error(`  ❌ [FAIL] ${name}`);
    if (details) console.error(`     Details: ${details}`);
    throw new Error(`Assertion failed: ${name}`);
  }
}

async function runAcceptanceTest() {
  console.log('===============================================================');
  console.log('🧪 RUNNING PHASE 2.5 ACCEPTANCE TEST: RISK & REPLAN FEED');
  console.log('===============================================================\n');

  // 1. Start Express App
  const app = createApp();
  const server = app.listen(0);
  const port = (server.address() as any).port;
  console.log(`📡 Ephemeral Test Server running on http://127.0.0.1:${port}`);

  // Setup mock storage and polyfill fetch for Node environment
  const storage = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => storage.set(k, String(v)),
    removeItem: (k: string) => storage.delete(k),
    clear: () => storage.clear(),
  };

  const originalFetch = globalThis.fetch;
  (globalThis as any).fetch = (input: any, init?: any) => {
    let url = typeof input === 'string' ? input : input.url;
    if (url.startsWith('/')) {
      url = `http://127.0.0.1:${port}${url}`;
    }
    return originalFetch(url, init);
  };

  const timestamp = Date.now();
  const testEmail = `phase25_tester_${timestamp}@zeitplan.test`;

  let testUserId = '';

  try {
    // 2. Setup Test Account with real risk & real replan event
    console.log('\n--- 1. Setting up Isolated Test Account ---');
    const authResult = await AuthService.signup({
      email: testEmail,
      password: 'Password123!',
      name: 'Phase 2.5 Acceptance Tester',
      timezone: 'UTC',
    });
    testUserId = authResult.user.id;
    const token = authResult.tokens.accessToken;

    // Set token in localStorage so api.ts picks it up
    localStorage.setItem('zeitplan_access_token', token);
    localStorage.setItem('zeitplan_refresh_token', authResult.tokens.refreshToken);

    // Create Availability so capacity analysis runs cleanly
    const now = new Date();
    const startTime = new Date(now);
    startTime.setUTCHours(9, 0, 0, 0);
    const endTime = new Date(now);
    endTime.setUTCHours(17, 0, 0, 0);

    const days: DayOfWeek[] = [
      DayOfWeek.MONDAY,
      DayOfWeek.TUESDAY,
      DayOfWeek.WEDNESDAY,
      DayOfWeek.THURSDAY,
      DayOfWeek.FRIDAY,
    ];
    for (const d of days) {
      await prisma.availability.create({
        data: {
          userId: testUserId,
          dayOfWeek: d,
          startTime,
          endTime,
        },
      });
    }

    // Create an unscheduled high-priority task with a deadline in 2 days (produces UNSCHEDULED_DEADLINE risk)
    const taskDue = new Date(now.getTime() + 2 * 24 * 3600 * 1000);
    const testTask = await prisma.task.create({
      data: {
        userId: testUserId,
        title: 'Complete Distributed Systems Raft Lab',
        description: 'Implement leader election and log replication',
        taskType: TaskType.ASSIGNMENT,
        estimatedDurationMinutes: 180,
        priority: TaskPriority.HIGH,
        status: TaskStatus.PENDING,
        dueDate: taskDue,
      },
    });
    console.log(`Created test task ${testTask.id} with deadline in 2 days`);

    // Create a real ReplanEvent in PENDING status
    const replanReason = 'CS401 Lecture conflict detected. Shifted Raft Lab to 15:00 focus slot.';
    const replanEvent = await prisma.replanEvent.create({
      data: {
        userId: testUserId,
        triggeredBy: ReplanTrigger.SCHEDULE_DRIFT,
        affectedTaskIds: [testTask.id],
        reason: replanReason,
        userAction: ReplanUserAction.PENDING,
        metadata: {
          driftMinutes: 45,
          explanation: 'Automatic drift repair triggered due to schedule overrun.',
        },
      },
    });
    console.log(`Created test replan event ${replanEvent.id} with status PENDING`);

    // 3. Verify Real API Endpoints
    console.log('\n--- 2. Verifying Real API Endpoints via Frontend Client ---');
    const risksResponse: any = await api.get('/planner/risks');
    assert(risksResponse && Array.isArray(risksResponse.risks), 'GET /planner/risks returns valid response');
    assert(risksResponse.risks.length >= 1, `Proactive engine detected ${risksResponse.risks.length} active risk(s)`);

    const detectedRisk = risksResponse.risks[0];
    console.log(`  🔍 Detected Risk: [${detectedRisk.severity}] ${detectedRisk.title}`);
    console.log(`     Explanation: ${detectedRisk.explanation}`);
    assert(Boolean(detectedRisk.title), 'Detected risk has title');
    assert(Boolean(detectedRisk.severity), 'Detected risk has severity');
    assert(Boolean(detectedRisk.explanation), 'Detected risk has explanation');

    const feedResponse: any = await api.get('/replan/feed');
    assert(Array.isArray(feedResponse), 'GET /replan/feed returns an array');
    assert(feedResponse.length >= 1, `Replan feed returns ${feedResponse.length} event(s)`);
    const fetchedReplan = feedResponse.find((e: any) => e.id === replanEvent.id);
    assert(Boolean(fetchedReplan), 'Replan feed contains created event');
    assert(fetchedReplan.userAction === 'PENDING', 'Initial replan status is PENDING');

    // 4. Actually Render Both Components against real API data
    console.log('\n--- 3. Actually Rendering Components Against Real Data ---');
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
        },
      },
    });

    // Populate QueryClient cache with real data from the API
    queryClient.setQueryData(['planner', 'risks', { horizonDays: 7 }], risksResponse);
    queryClient.setQueryData(['replan', 'feed'], feedResponse);

    // Render RiskAlertBanner
    const riskBannerHtml = renderToString(
      <QueryClientProvider client={queryClient}>
        <RiskAlertBanner horizonDays={7} />
      </QueryClientProvider>
    );

    console.log('\nRendered RiskAlertBanner Output Preview:');
    console.log(riskBannerHtml.substring(0, 300) + '...\n');

    assert(riskBannerHtml.includes('data-testid="risk-alert-banner"'), 'RiskAlertBanner renders root testid');
    assert(riskBannerHtml.includes('data-testid="highest-risk-title"'), 'RiskAlertBanner renders highest-risk-title testid');
    const escapedTitle = detectedRisk.title.replace(/"/g, '&quot;');
    const escapedExplanation = detectedRisk.explanation.replace(/"/g, '&quot;');
    assert(
      riskBannerHtml.includes(detectedRisk.title) || riskBannerHtml.includes(escapedTitle),
      'RiskAlertBanner displays real risk title from API'
    );
    assert(
      riskBannerHtml.includes(detectedRisk.explanation) || riskBannerHtml.includes(escapedExplanation),
      'RiskAlertBanner displays real risk explanation from API'
    );

    // Render ReplanHistory
    const replanHistoryHtml = renderToString(
      <QueryClientProvider client={queryClient}>
        <ReplanHistory />
      </QueryClientProvider>
    );

    console.log('Rendered ReplanHistory Output Preview:');
    console.log(replanHistoryHtml.substring(0, 300) + '...\n');

    assert(replanHistoryHtml.includes('data-testid="replan-history"'), 'ReplanHistory renders root testid');
    assert(replanHistoryHtml.includes(`replan-event-${replanEvent.id}`), 'ReplanHistory renders replan event item');
    assert(replanHistoryHtml.includes(replanReason), 'ReplanHistory displays real replan event reason');
    assert(replanHistoryHtml.includes('Pending'), 'ReplanHistory displays PENDING status badge');
    assert(replanHistoryHtml.includes(`replan-accept-${replanEvent.id}`), 'ReplanHistory renders Accept button');
    assert(replanHistoryHtml.includes(`replan-undo-${replanEvent.id}`), 'ReplanHistory renders Undo button');

    // 5. Test Accept Mutation invoking existing endpoint
    console.log('\n--- 4. Exercising Accept Replan Mutation ---');
    const acceptRes: any = await api.post(`/replan/${replanEvent.id}/accept`, {});
    const acceptedEvent = acceptRes.replanEvent || acceptRes;
    assert(acceptedEvent.userAction === 'ACCEPTED', 'Accept API returned userAction ACCEPTED');

    // Verify DB reflects ACCEPTED
    const dbEventAfterAccept = await prisma.replanEvent.findUnique({ where: { id: replanEvent.id } });
    assert(dbEventAfterAccept?.userAction === ReplanUserAction.ACCEPTED, 'Database reflects ACCEPTED action');

    // Update query cache and re-render ReplanHistory
    const feedAfterAccept: any = await api.get('/replan/feed');
    queryClient.setQueryData(['replan', 'feed'], feedAfterAccept);
    const replanHistoryAcceptedHtml = renderToString(
      <QueryClientProvider client={queryClient}>
        <ReplanHistory />
      </QueryClientProvider>
    );
    assert(replanHistoryAcceptedHtml.includes('Accepted'), 'ReplanHistory re-renders with Accepted badge');
    assert(
      !replanHistoryAcceptedHtml.includes(`replan-accept-${replanEvent.id}`) &&
        !replanHistoryAcceptedHtml.includes(`replan-undo-${replanEvent.id}`),
      'Accept and Undo action buttons are omitted once status is ACCEPTED'
    );

    // 6. Test Undo Mutation invoking existing endpoint
    console.log('\n--- 5. Exercising Undo Replan Mutation ---');
    const undoRes: any = await api.post(`/replan/${replanEvent.id}/undo`, {});
    const undoneEvent = undoRes.replanEvent || undoRes;
    assert(undoneEvent.userAction === 'UNDONE', 'Undo API returned userAction UNDONE');

    // Verify DB reflects UNDONE
    const dbEventAfterUndo = await prisma.replanEvent.findUnique({ where: { id: replanEvent.id } });
    assert(dbEventAfterUndo?.userAction === ReplanUserAction.UNDONE, 'Database reflects UNDONE action');

    // Update query cache and re-render ReplanHistory
    const feedAfterUndo: any = await api.get('/replan/feed');
    queryClient.setQueryData(['replan', 'feed'], feedAfterUndo);
    const replanHistoryUndoneHtml = renderToString(
      <QueryClientProvider client={queryClient}>
        <ReplanHistory />
      </QueryClientProvider>
    );
    assert(replanHistoryUndoneHtml.includes('Undone'), 'ReplanHistory re-renders with Undone badge');

    console.log('\n===============================================================');
    console.log(`🎉 ALL PHASE 2.5 ACCEPTANCE TESTS PASSED (${passedTests}/${totalTests})`);
    console.log('===============================================================');
  } finally {
    // Clean up test data
    if (testUserId) {
      await prisma.calendarEvent.deleteMany({ where: { userId: testUserId } });
      await prisma.replanEvent.deleteMany({ where: { userId: testUserId } });
      await prisma.planningRisk.deleteMany({ where: { userId: testUserId } });
      await prisma.scheduleBlock.deleteMany({ where: { userId: testUserId } });
      await prisma.task.deleteMany({ where: { userId: testUserId } });
      await prisma.availability.deleteMany({ where: { userId: testUserId } });
      await prisma.userPreferences.deleteMany({ where: { userId: testUserId } });
      await prisma.refreshToken.deleteMany({ where: { userId: testUserId } });
      await prisma.user.deleteMany({ where: { id: testUserId } });
    }
    server.close();
    await prisma.$disconnect();
  }
}

runAcceptanceTest().catch((err) => {
  console.error('Acceptance test failed:', err);
  process.exit(1);
});
