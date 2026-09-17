import { prisma } from '../src/core/database/prisma.js';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { AssistantService } from '../src/modules/assistant/assistant.service.js';
import { TaskType, TaskStatus } from '@prisma/client';

async function verifyDirectCrud() {
  console.log('🧪 Testing AI Direct CRUD Access...');
  const ts = Date.now();
  const auth = await AuthService.signup({
    email: `direct_crud_${ts}@capstone.test`,
    name: 'Direct CRUD User',
    password: 'Password123!',
    timezone: 'UTC',
  });
  const user = auth.user;

  try {
    console.log('\n1. Testing direct task creation...');
    const chatRes1 = await AssistantService.chat(
      user.id,
      'Add a task named Study Biology for 45 minutes as an Exam'
    );

    console.log('AI Response 1:', chatRes1.assistantMessage.text);
    console.log('ActionCard 1:', chatRes1.assistantMessage.actionCard);

    // Verify task ACTUALLY exists in PostgreSQL
    const createdTask = await prisma.task.findFirst({
      where: { userId: user.id, title: { contains: 'Study Biology', mode: 'insensitive' } },
    });

    if (!createdTask) {
      throw new Error('FAILED: Task "Study Biology" was NOT found in PostgreSQL after AI claimed to add it!');
    }

    console.log('✅ Found task in PostgreSQL:', {
      id: createdTask.id,
      title: createdTask.title,
      taskType: createdTask.taskType,
      duration: createdTask.estimatedDurationMinutes,
      status: createdTask.status,
    });

    if (createdTask.taskType !== TaskType.EXAM) {
      throw new Error(`Expected taskType EXAM, got ${createdTask.taskType}`);
    }
    if (createdTask.estimatedDurationMinutes !== 45) {
      throw new Error(`Expected duration 45, got ${createdTask.estimatedDurationMinutes}`);
    }

    console.log('\n2. Testing direct task completion...');
    const chatRes2 = await AssistantService.chat(
      user.id,
      'Mark the Study Biology task as completed',
      chatRes1.sessionId
    );

    console.log('AI Response 2:', chatRes2.assistantMessage.text);

    const completedTask = await prisma.task.findUnique({
      where: { id: createdTask.id },
    });

    if (completedTask?.status !== TaskStatus.COMPLETED) {
      throw new Error(`Expected task status COMPLETED, got ${completedTask?.status}`);
    }

    console.log('✅ Task in PostgreSQL is COMPLETED!');
    console.log('\n🎉 Direct CRUD test passed completely: AI successfully performed real database CRUD operations!');
  } finally {
    await prisma.actionProposal.deleteMany({ where: { userId: user.id } });
    await prisma.chatMessage.deleteMany({
      where: { session: { userId: user.id } },
    });
    await prisma.chatSession.deleteMany({ where: { userId: user.id } });
    await prisma.task.deleteMany({ where: { userId: user.id } });
    await prisma.userPreferences.deleteMany({ where: { userId: user.id } });
    await prisma.user.deleteMany({ where: { id: user.id } });
  }
}

verifyDirectCrud().catch((err) => {
  console.error('Test error:', err);
  process.exit(1);
});
