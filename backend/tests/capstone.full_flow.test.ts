import { z } from 'zod';
import { createApp } from '../src/app.js';
import { prisma } from '../src/core/database/prisma.js';
import { TaskStatus, TaskPriority, TaskType, EnergyPattern, DayOfWeek } from '@prisma/client';
import { Server } from 'http';

let passed = 0;
let total = 0;

const entity = z.object({ id: z.string().min(1) });
const quality = z.object({
  overallScore: z.number(),
  factors: z.array(z.unknown()),
  summary: z.string(),
});

async function readSuccess<T>(response: Response, data: z.ZodType<T>) {
  return z.object({ success: z.literal(true), data }).parse(await response.json());
}

function assert(condition: boolean | undefined | null, name: string, details?: any) {
  total++;
  if (Boolean(condition)) {
    console.log(`  ✅ [PASS] ${name}`);
    passed++;
  } else {
    console.error(`  ❌ [FAIL] ${name}`);
    if (details) console.error('     Details:', details);
    throw new Error(`Assertion failed: ${name}`);
  }
}

async function runCapstoneFullFlow() {
  console.log('================================================================================');
  console.log('🚀 RUNNING CAPSTONE MANDATORY REAL PIPELINE FLOW (CONSTRAINT 4)');
  console.log('   Client/HTTP -> Backend -> Database -> Calendar -> Nivi -> Replanning -> Quality');
  console.log('================================================================================\n');

  const app = createApp();
  let server: Server | null = null;
  let baseUrl = '';

  const timestamp = Date.now();
  const testEmail = `capstone_flow_${timestamp}@zeitplan.test`;
  let userId = '';
  let token = '';

  try {
    // 1. Boot up real ephemeral Express listener
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const port = (server!.address() as any).port;
        baseUrl = `http://localhost:${port}/api/v1`;
        console.log(`Ephemeral API server active on ${baseUrl}`);
        resolve();
      });
    });

    // -------------------------------------------------------------------------
    // STEP 1: Client Authentication (Frontend -> Backend -> Database)
    // -------------------------------------------------------------------------
    console.log('\n--- STEP 1: User Signup & Authentication via HTTP ---');
    const signupRes = await fetch(`${baseUrl}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        name: 'Capstone Student',
        password: 'Password123!',
        timezone: 'UTC',
      }),
    });

    assert(signupRes.status === 201, 'HTTP POST /auth/signup returns 201 Created');
    const signupJson = await readSuccess(signupRes, z.object({ user: entity, tokens: z.object({ accessToken: z.string().min(1) }) }));
    assert(signupJson.success === true, 'Auth signup response indicates success: true');
    assert(typeof signupJson.data?.tokens?.accessToken === 'string', 'JWT access token issued to client');

    userId = signupJson.data.user.id;
    token = signupJson.data.tokens.accessToken;
    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };

    // Set user preferences to known focus hours
    await prisma.userPreferences.upsert({
      where: { userId },
      update: {
        workHoursStart: '09:00',
        workHoursEnd: '17:00',
        energyPattern: EnergyPattern.BALANCED,
        workDays: '1,2,3,4,5',
      },
      create: {
        userId,
        workHoursStart: '09:00',
        workHoursEnd: '17:00',
        energyPattern: EnergyPattern.BALANCED,
        workDays: '1,2,3,4,5',
      },
    });

    // Setup basic weekday availability (Mon-Fri 09:00 - 17:00)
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
          userId,
          dayOfWeek: day,
          startTime: new Date('1970-01-01T09:00:00.000Z'),
          endTime: new Date('1970-01-01T17:00:00.000Z'),
        },
      });
    }

    // -------------------------------------------------------------------------
    // STEP 2: Academic Setup (Course & Tasks via HTTP)
    // -------------------------------------------------------------------------
    console.log('\n--- STEP 2: Create Course & Tasks in Database via HTTP API ---');

    // Create course
    const courseRes = await fetch(`${baseUrl}/courses`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        name: 'Operating Systems & Concurrency',
        code: 'CS301',
        credits: 4,
        examDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
        color: '#6366f1',
      }),
    });
    assert(courseRes.status === 201, 'HTTP POST /courses creates academic course');
    const courseJson = await readSuccess(courseRes, entity);
    const courseId = courseJson.data.id;

    // Create Task 1: High priority OS Kernel project (60 min)
    const task1DueDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
    const task1Res = await fetch(`${baseUrl}/tasks`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'OS Kernel Scheduler Implementation',
        courseId,
        estimatedDurationMinutes: 60,
        priority: 'HIGH',
        dueDate: task1DueDate,
        taskType: TaskType.ASSIGNMENT,
      }),
    });
    assert(task1Res.status === 201, 'HTTP POST /tasks creates Task 1 (OS Kernel)');
    const task1Json = await readSuccess(task1Res, entity);
    const task1Id = task1Json.data.id;

    // Create Task 2: Urgent memory management review (90 min)
    const task2DueDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
    const task2Res = await fetch(`${baseUrl}/tasks`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Virtual Memory & Page Replacement',
        courseId,
        estimatedDurationMinutes: 90,
        priority: 'URGENT',
        dueDate: task2DueDate,
        taskType: 'STUDY',
      }),
    });
    assert(task2Res.status === 201, 'HTTP POST /tasks creates Task 2 (Virtual Memory)');
    const task2Json = await readSuccess(task2Res, entity);
    const task2Id = task2Json.data.id;

    // -------------------------------------------------------------------------
    // STEP 3: Deterministic Scheduling Engine (Backend Engine -> Database Blocks)
    // -------------------------------------------------------------------------
    console.log('\n--- STEP 3: Run Deterministic Scheduler to Place Tasks ---');

    const planStart = new Date(Date.now() + 24 * 60 * 60 * 1000); // Tomorrow
    planStart.setUTCHours(8, 0, 0, 0);
    const planEnd = new Date(planStart.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days window

    const generateRes = await fetch(`${baseUrl}/planner/generate`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        startDate: planStart.toISOString(),
        endDate: planEnd.toISOString(),
        bufferMinutes: 10,
      }),
    });

    assert(generateRes.status === 200, 'HTTP POST /planner/generate returns 200 OK');
    const generateJson = await readSuccess(generateRes, z.object({ createdBlocks: z.array(entity) }));
    assert(generateJson.data?.createdBlocks?.length >= 2, 'Scheduler placed tasks and persisted ScheduleBlocks');

    // Verify ScheduleBlocks are in real PostgreSQL database
    const dbBlocks = await prisma.scheduleBlock.findMany({
      where: { userId },
      orderBy: { startTime: 'asc' },
    });
    assert(dbBlocks.length >= 2, 'Verified ScheduleBlock records exist in PostgreSQL database');

    // Verify task statuses transitioned to SCHEDULED in PostgreSQL
    const scheduledTask1 = await prisma.task.findUnique({ where: { id: task1Id } });
    assert(scheduledTask1?.status === TaskStatus.SCHEDULED, 'Task 1 status transitioned to SCHEDULED');

    // -------------------------------------------------------------------------
    // STEP 4: Calendar Endpoint Verification
    // -------------------------------------------------------------------------
    console.log('\n--- STEP 4: Query Calendar & Schedule Endpoints ---');

    const scheduleRes = await fetch(`${baseUrl}/schedule?range=week`, {
      method: 'GET',
      headers: authHeaders,
    });
    assert(scheduleRes.status === 200, 'HTTP GET /schedule?range=week returns 200 OK');
    const scheduleJson = await readSuccess(scheduleRes, z.object({ blocks: z.array(entity) }));
    assert(Array.isArray(scheduleJson.data?.blocks), 'Schedule week returned array of scheduled blocks');

    // Create and query an external calendar event (e.g. sync meeting)
    const calEventStart = new Date(planStart.getTime() + 2 * 60 * 60 * 1000).toISOString();
    const calEventEnd = new Date(planStart.getTime() + 3 * 60 * 60 * 1000).toISOString();
    const calCreateRes = await fetch(`${baseUrl}/calendar/events`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Academic Advising Meeting',
        startTime: calEventStart,
        endTime: calEventEnd,
        isAllDay: false,
      }),
    });
    assert(calCreateRes.status === 201, 'HTTP POST /calendar/events creates calendar event');

    const calListRes = await fetch(`${baseUrl}/calendar/events`, {
      method: 'GET',
      headers: authHeaders,
    });
    assert(calListRes.status === 200, 'HTTP GET /calendar/events returns 200 OK');
    const calListJson = await readSuccess(calListRes, z.array(entity));
    assert(Array.isArray(calListJson.data) && calListJson.data.length >= 1, 'Calendar events query returned registered event');

    // -------------------------------------------------------------------------
    // STEP 5: Schedule Quality Score (Constraint 1: Single Source of Truth)
    // -------------------------------------------------------------------------
    console.log('\n--- STEP 5: Calculate Schedule Quality via ConstraintSchedulerEngine ---');

    const qualityRes = await fetch(`${baseUrl}/planner/quality`, {
      method: 'GET',
      headers: authHeaders,
    });
    assert(qualityRes.status === 200, 'HTTP GET /planner/quality returns 200 OK');
    const qualityJson = await readSuccess(qualityRes, quality);

    assert(typeof qualityJson.data?.overallScore === 'number', 'Quality overallScore is a valid number');
    assert(qualityJson.data.overallScore >= 50 && qualityJson.data.overallScore <= 100, 'Quality score is bounded between 50 and 100');
    assert(Array.isArray(qualityJson.data?.factors), 'Schedule quality factors returned');
    assert(qualityJson.data.factors.length > 0, 'At least one scoring factor evaluated');
    console.log(`     Initial Schedule Quality: ${qualityJson.data.overallScore}/100 ("${qualityJson.data.summary}")`);

    // -------------------------------------------------------------------------
    // STEP 6: Real Nivi AI Assistant Interaction (Real Gemini or Agent Flow)
    // -------------------------------------------------------------------------
    console.log('\n--- STEP 6: Interact with Nivi AI Assistant via HTTP ---');

    const chatRes = await fetch(`${baseUrl}/assistant/chat`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        message: 'What tasks do I have scheduled for this week?',
      }),
    });

    assert(chatRes.status === 200, 'HTTP POST /assistant/chat returns 200 OK');
    const chatJson = await readSuccess(chatRes, z.object({ assistantMessage: z.object({ text: z.string() }), sessionId: z.string() }));
    assert(chatJson.data?.assistantMessage?.text !== undefined, 'Nivi returned assistantMessage text');
    assert(chatJson.data?.sessionId !== undefined, 'Chat session ID generated and tracked');
    console.log(`     Nivi response: "${chatJson.data.assistantMessage.text.slice(0, 100)}..."`);

    // -------------------------------------------------------------------------
    // STEP 7: Adaptive Replanning Flow (Missed Task Recovery)
    // -------------------------------------------------------------------------
    console.log('\n--- STEP 7: Trigger Adaptive Replanning on Missed Block ---');

    const targetBlock = dbBlocks[0];
    const replanRes = await fetch(`${baseUrl}/planner/replan`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        trigger: 'MISSED_TASK',
        scheduleBlockId: targetBlock.id,
        missedMinutes: 60,
      }),
    });

    assert(replanRes.status === 200, 'HTTP POST /planner/replan returns 200 OK');
    const replanJson = await readSuccess(replanRes, z.object({ replanEvent: entity.extend({ triggeredBy: z.string() }) }));
    assert(replanJson.data?.replanEvent?.id !== undefined, 'ReplanEvent record created in PostgreSQL');
    assert(replanJson.data?.replanEvent?.triggeredBy === 'MISSED_TASK', 'ReplanEvent recorded trigger = MISSED_TASK');

    // Verify replan history in database
    const replanDbRecord = await prisma.replanEvent.findUnique({
      where: { id: replanJson.data.replanEvent.id },
    });
    assert(replanDbRecord !== null, 'ReplanEvent verified in PostgreSQL database');

    // -------------------------------------------------------------------------
    // STEP 8: Post-Replan Schedule Quality Re-evaluation
    // -------------------------------------------------------------------------
    console.log('\n--- STEP 8: Verify Schedule Quality Post-Replanning ---');

    const postQualityRes = await fetch(`${baseUrl}/planner/quality`, {
      method: 'GET',
      headers: authHeaders,
    });
    assert(postQualityRes.status === 200, 'HTTP GET /planner/quality returns 200 OK post-replan');
    const postQualityJson = await readSuccess(postQualityRes, quality);
    assert(typeof postQualityJson.data?.overallScore === 'number', 'Post-replan overallScore is a valid number');
    console.log(`     Post-Replan Quality: ${postQualityJson.data.overallScore}/100 ("${postQualityJson.data.summary}")`);

    console.log('\n================================================================================');
    console.log(`🎉 CAPSTONE REAL PIPELINE FLOW FULLY VERIFIED: ${passed}/${total} ASSERTIONS PASSED!`);
    console.log('================================================================================\n');
  } finally {
    // Teardown HTTP listener
    if (server) {
      (server as any).close();
    }

    // Teardown test user and related entities
    if (userId) {
      await prisma.replanEvent.deleteMany({ where: { userId } });
      await prisma.scheduleBlock.deleteMany({ where: { userId } });
      await prisma.actionProposal.deleteMany({ where: { userId } });
      await prisma.chatMessage.deleteMany({
        where: { session: { userId } },
      });
      await prisma.chatSession.deleteMany({ where: { userId } });
      await prisma.task.deleteMany({ where: { userId } });
      await prisma.goal.deleteMany({ where: { userId } });
      await prisma.course.deleteMany({ where: { userId } });
      await prisma.availability.deleteMany({ where: { userId } });
      await prisma.userPreferences.deleteMany({ where: { userId } });
      await prisma.user.deleteMany({ where: { id: userId } });
    }
  }
}

runCapstoneFullFlow().catch((err) => {
  console.error('Fatal error in Capstone Full Flow test:', err);
  process.exit(1);
});
