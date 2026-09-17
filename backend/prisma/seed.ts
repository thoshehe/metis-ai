import {
  PrismaClient,
  EnergyPattern,
  AutonomyLevel,
  ReplanSensitivity,
  GoalStatus,
  TaskPriority,
  TaskStatus,
  TaskType,
  ScheduleBlockType,
  ScheduleBlockSource,
  CalendarProvider,
  CalendarSyncStatus,
  ReplanTrigger,
  ReplanUserAction,
  ReflectionPeriod,
} from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding for ZeitPlan...');

  // Clean existing data for clean seed idempotency
  await prisma.chatMessage.deleteMany();
  await prisma.chatSession.deleteMany();
  await prisma.reflectionMetric.deleteMany();
  await prisma.replanEvent.deleteMany();
  await prisma.scheduleBlock.deleteMany();
  await prisma.task.deleteMany();
  await prisma.goal.deleteMany();
  await prisma.course.deleteMany();
  await prisma.userPreferences.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.calendarConnection.deleteMany();
  await prisma.user.deleteMany();

  console.log('🧹 Cleared existing database records.');

  // 1. Create Demo User
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash('Password123!', salt);

  const user = await prisma.user.create({
    data: {
      email: 'alex@zeitplan.ai',
      passwordHash,
      name: 'Alex Rivera',
      timezone: 'America/New_York',
      isOnboardingCompleted: true,
      preferences: {
        create: {
          workHoursStart: '09:00',
          workHoursEnd: '17:30',
          workDays: '1,2,3,4,5',
          energyPattern: EnergyPattern.MORNING_BIRD,
          autonomyLevel: AutonomyLevel.SUGGEST_ONLY,
          replanSensitivity: ReplanSensitivity.MEDIUM,
          notificationsEnabled: true,
          notificationSettings: {
            morningBriefing: '08:30',
            eveningReflection: '17:45',
            replanAlerts: true,
          },
        },
      },
    },
  });

  console.log(`👤 Created user: ${user.name} (${user.email})`);

  const now = new Date();

  // 2. Create Student Courses
  const examDate1 = new Date(now);
  examDate1.setDate(examDate1.getDate() + 5); // Exam in 5 days
  examDate1.setHours(14, 0, 0, 0);

  const examDate2 = new Date(now);
  examDate2.setDate(examDate2.getDate() + 18); // Exam in 18 days
  examDate2.setHours(10, 0, 0, 0);

  const course1 = await prisma.course.create({
    data: {
      userId: user.id,
      name: 'Distributed Systems & Cloud Computing',
      code: 'CS401',
      credits: 4.0,
      examDate: examDate1,
      color: '#6366f1',
    },
  });

  const course2 = await prisma.course.create({
    data: {
      userId: user.id,
      name: 'Cellular & Molecular Biology',
      code: 'BIO210',
      credits: 3.0,
      examDate: examDate2,
      color: '#10b981',
    },
  });

  const course3 = await prisma.course.create({
    data: {
      userId: user.id,
      name: 'Human-Computer Interaction',
      code: 'CS330',
      credits: 3.0,
      examDate: null,
      color: '#f59e0b',
    },
  });

  console.log('📚 Created 3 student courses with exam dates.');

  // 3. Create Goals
  const goal1Date = new Date(now);
  goal1Date.setDate(goal1Date.getDate() + 30);

  const goal2Date = new Date(now);
  goal2Date.setDate(goal2Date.getDate() + 60);

  const goal3Date = new Date(now);
  goal3Date.setDate(goal3Date.getDate() + 90);

  const goal1 = await prisma.goal.create({
    data: {
      userId: user.id,
      courseId: course1.id,
      title: 'Ace CS401 Distributed Systems Midterm',
      description: 'Master consensus algorithms (Raft, Paxos), CRDTs, and fault-tolerant architecture.',
      targetDate: examDate1,
      status: GoalStatus.ACTIVE,
    },
  });

  const goal2 = await prisma.goal.create({
    data: {
      userId: user.id,
      courseId: null,
      title: 'Complete Half-Marathon Training Program',
      description: 'Progressive cardio and endurance conditioning targeting a sub-1:45:00 finish.',
      targetDate: goal2Date,
      status: GoalStatus.ACTIVE,
    },
  });

  const goal3 = await prisma.goal.create({
    data: {
      userId: user.id,
      courseId: course2.id,
      title: 'Master BIO210 Cellular Pathways & Genetics',
      description: 'Memorize metabolic pathways, signaling cascades, and DNA replication mechanisms.',
      targetDate: examDate2,
      status: GoalStatus.ACTIVE,
    },
  });

  console.log('🎯 Created 3 realistic goals.');

  // 4. Create Tasks with Student Task Types
  const task1 = await prisma.task.create({
    data: {
      userId: user.id,
      goalId: goal1.id,
      courseId: course1.id,
      title: 'Read Raft Consensus Paper & Notes',
      description: 'Analyze leader election and log replication safety invariants.',
      taskType: TaskType.READING,
      estimatedDurationMinutes: 60,
      actualDurationMinutes: 60,
      priority: TaskPriority.HIGH,
      status: TaskStatus.COMPLETED,
      completedAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
      dueDate: new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000),
    },
  });

  const task2 = await prisma.task.create({
    data: {
      userId: user.id,
      goalId: goal1.id,
      courseId: course1.id,
      title: 'Practice Raft State Machine Simulation Problem Sets',
      description: 'Solve past exam questions on network partition splits and quorum healing.',
      taskType: TaskType.PRACTICE,
      estimatedDurationMinutes: 90,
      priority: TaskPriority.URGENT,
      status: TaskStatus.SCHEDULED,
      dueDate: new Date(now.getTime() + 1 * 24 * 60 * 60 * 1000),
    },
  });

  const task3 = await prisma.task.create({
    data: {
      userId: user.id,
      goalId: goal3.id,
      courseId: course2.id,
      title: 'Active Recall Flashcards: Krebs Cycle & Glycolysis',
      description: 'Review 45 Anki flashcards for high-yield enzyme intermediates.',
      taskType: TaskType.FLASHCARDS,
      estimatedDurationMinutes: 30,
      actualDurationMinutes: 30,
      priority: TaskPriority.HIGH,
      status: TaskStatus.COMPLETED,
      completedAt: new Date(now.getTime() - 12 * 60 * 60 * 1000),
      dueDate: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000),
    },
  });

  const task4 = await prisma.task.create({
    data: {
      userId: user.id,
      goalId: goal2.id,
      courseId: null,
      title: 'Zone-2 Aerobic Base Run (8 km)',
      description: 'Keep heart rate in 130-145 BPM bracket for mitochondrial density building.',
      taskType: TaskType.GENERAL,
      estimatedDurationMinutes: 50,
      priority: TaskPriority.MEDIUM,
      status: TaskStatus.SCHEDULED,
      dueDate: new Date(now.getTime() + 1 * 24 * 60 * 60 * 1000),
    },
  });

  const task5 = await prisma.task.create({
    data: {
      userId: user.id,
      goalId: goal1.id,
      courseId: course1.id,
      title: 'Comprehensive CS401 Revision: Vector Clocks & Byzantine Faults',
      description: 'Review summary mind map and test edge cases.',
      taskType: TaskType.REVISION,
      estimatedDurationMinutes: 90,
      priority: TaskPriority.HIGH,
      status: TaskStatus.PENDING,
      dueDate: new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000),
    },
  });

  const task6 = await prisma.task.create({
    data: {
      userId: user.id,
      goalId: null,
      courseId: course3.id,
      title: 'HCI Usability Testing Lab Report Submission',
      description: 'Document heuristic evaluation findings and submit PDF.',
      taskType: TaskType.ASSIGNMENT,
      estimatedDurationMinutes: 75,
      priority: TaskPriority.MEDIUM,
      status: TaskStatus.PENDING,
      dueDate: new Date(now.getTime() + 6 * 24 * 60 * 60 * 1000),
    },
  });

  console.log('📝 Created 6 student-oriented tasks with task types.');

  // 5. Create Schedule Blocks with rich reasons
  const todayMorningStart = new Date(now);
  todayMorningStart.setHours(9, 30, 0, 0);
  const todayMorningEnd = new Date(now);
  todayMorningEnd.setHours(11, 0, 0, 0);

  const block1 = await prisma.scheduleBlock.create({
    data: {
      userId: user.id,
      taskId: task2.id,
      title: task2.title,
      startTime: todayMorningStart,
      endTime: todayMorningEnd,
      type: ScheduleBlockType.FLEXIBLE,
      source: ScheduleBlockSource.AI,
      reason: `Scheduled here because this is your peak morning focus period (09:00 - 12:00) and the CS401 exam is in 5 days.`,
    },
  });

  const todayExtStart = new Date(now);
  todayExtStart.setHours(13, 0, 0, 0);
  const todayExtEnd = new Date(now);
  todayExtEnd.setHours(14, 0, 0, 0);

  const block2 = await prisma.scheduleBlock.create({
    data: {
      userId: user.id,
      title: 'CS401 Distributed Systems Lecture (Demo Sync)',
      startTime: todayExtStart,
      endTime: todayExtEnd,
      type: ScheduleBlockType.EXTERNAL,
      source: ScheduleBlockSource.CALENDAR_SYNC,
      reason: 'Synced external commitment (Fixed)',
      isLocked: true,
    },
  });

  const tomorrowRunStart = new Date(now);
  tomorrowRunStart.setDate(tomorrowRunStart.getDate() + 1);
  tomorrowRunStart.setHours(7, 30, 0, 0);
  const tomorrowRunEnd = new Date(now);
  tomorrowRunEnd.setDate(tomorrowRunEnd.getDate() + 1);
  tomorrowRunEnd.setHours(8, 20, 0, 0);

  const block3 = await prisma.scheduleBlock.create({
    data: {
      userId: user.id,
      taskId: task4.id,
      title: task4.title,
      startTime: tomorrowRunStart,
      endTime: tomorrowRunEnd,
      type: ScheduleBlockType.FLEXIBLE,
      source: ScheduleBlockSource.AI,
      reason: 'Scheduled in morning wellness buffer before core study hours.',
    },
  });

  console.log('📅 Created schedule blocks with explanations.');

  // 6. Create Calendar Connection
  await prisma.calendarConnection.create({
    data: {
      userId: user.id,
      provider: CalendarProvider.GOOGLE,
      accessToken: 'ya29.a0AfH6SMD_mock_token_for_seeding_purpose',
      refreshToken: '1//0gM_mock_refresh_token',
      externalCalendarId: 'primary',
      syncStatus: CalendarSyncStatus.CONNECTED,
      lastSyncedAt: new Date(),
    },
  });

  console.log('🔗 Created Calendar connection (Demo Sync).');

  // 7. Create Chat Sessions & Persistent Messages
  const chatSession = await prisma.chatSession.create({
    data: {
      userId: user.id,
      title: 'Exam Preparation & Weekly Strategy',
      messages: {
        create: [
          {
            sender: 'assistant',
            text: "Hello Alex! I'm your ZeitPlan Adaptive AI Assistant. I'm actively tracking your CS401 and BIO210 courses, upcoming exams, and energy curve.",
          },
          {
            sender: 'user',
            text: 'I have my CS401 exam in 5 days. Can you prioritize my study tasks during my morning peak?',
          },
          {
            sender: 'assistant',
            text: "I analyzed your calendar and your Morning Bird energy profile. I've placed 'Practice Raft State Machine Simulation' at 09:30 AM today to guarantee 90 minutes of uninterrupted high-cognitive focus.",
            actionCard: {
              id: 'seed_action_1',
              title: 'Exam Prep Focus Prioritization',
              whatChanged: 'Placed CS401 Practice Session at 09:30 AM - 11:00 AM.',
              whyItChanged: 'CS401 Midterm is in 5 days; Morning Bird peak provides maximum retention.',
              whatIsAffected: 'Prioritizes 4 credit course over general tasks.',
              applied: true,
            },
          },
        ],
      },
    },
  });

  console.log('💬 Created initial persistent chat session.');

  // 8. Create Replan Events
  await prisma.replanEvent.create({
    data: {
      userId: user.id,
      triggeredBy: ReplanTrigger.NEW_EVENT,
      affectedTaskIds: [task2.id],
      reason: 'CS401 Lecture was added to calendar. Rescheduled Practice task to 09:30 AM.',
      newScheduleBlockId: block1.id,
      userAction: ReplanUserAction.ACCEPTED,
      metadata: {
        previousSlot: '13:00 - 14:30',
        newSlot: '09:30 - 11:00',
      },
    },
  });

  console.log('🔄 Created replan event.');

  // 9. Create Reflection Metrics
  for (let i = 6; i >= 0; i--) {
    const metricDate = new Date(now);
    metricDate.setDate(metricDate.getDate() - i);
    metricDate.setHours(0, 0, 0, 0);

    const adherence = 0.8 + (i % 3) * 0.08;
    await prisma.reflectionMetric.create({
      data: {
        userId: user.id,
        date: metricDate,
        periodType: ReflectionPeriod.DAILY,
        tasksCompleted: 4 + (i % 3),
        tasksSkipped: i === 2 ? 1 : 0,
        totalFocusMinutes: 180 + (i % 4) * 30,
        scheduleAdherenceRate: Math.min(1.0, adherence),
        replanAcceptanceRate: 1.0,
      },
    });
  }

  console.log('📊 Created 7 days of daily reflection metrics.');
  console.log('✨ Seed completed successfully! Test user: alex@zeitplan.ai / Password123!');
}

main()
  .catch((e) => {
    console.error('❌ Error during seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
