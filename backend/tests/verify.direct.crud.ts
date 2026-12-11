import { prisma } from '../src/core/database/prisma.js';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { AssistantService } from '../src/modules/assistant/assistant.service.js';
import { AssistantProposalService } from '../src/modules/assistant/assistant.proposal.service.js';
import { ProposalStatus, TaskType, TaskStatus } from '@prisma/client';

async function verifyProposalCrudLifecycle() {
  console.log('🧪 Testing AI Confirmed-Proposal CRUD Lifecycle...');
  const ts = Date.now();
  const auth = await AuthService.signup({
    email: `direct_crud_${ts}@capstone.test`,
    name: 'Direct CRUD User',
    password: 'Password123!',
    timezone: 'UTC',
  });
  const user = auth.user;

  try {
    console.log('\n1. Testing proposal-gated task creation...');
    const chatRes1 = await AssistantService.chat(
      user.id,
      'Add a task named Study Biology for 45 minutes as an Exam'
    );

    const card1 = chatRes1.assistantMessage.actionCard as any;
    console.log('AI Response 1:', chatRes1.assistantMessage.text);
    console.log('ActionCard 1:', card1);

    if (!card1?.requiresConfirmation || !card1?.confirmationToken || !card1?.proposalId) {
      throw new Error('Expected confirmation-gated ActionCard with proposalId and confirmationToken for task creation');
    }

    // Before user confirmation, PostgreSQL must remain unchanged
    const beforeConfirmTask = await prisma.task.findFirst({
      where: { userId: user.id, title: { contains: 'Study Biology', mode: 'insensitive' } },
    });
    if (beforeConfirmTask) {
      throw new Error('FAILED: Task "Study Biology" was persisted before user confirmation!');
    }

    const proposalRecord1 = await prisma.actionProposal.findUnique({ where: { id: card1.proposalId } });
    if (proposalRecord1?.status !== ProposalStatus.PENDING) {
      throw new Error(`Expected PENDING proposal before confirmation, got ${proposalRecord1?.status}`);
    }

    const confirm1 = await AssistantProposalService.confirmProposal(
      user.id,
      card1.proposalId,
      card1.confirmationToken
    );
    if (confirm1.results[0]?.status !== 'SUCCESS') {
      throw new Error(`Expected CREATE_TASK confirmation to succeed, got ${JSON.stringify(confirm1.results)}`);
    }

    // Verify task ACTUALLY exists in PostgreSQL after explicit confirmation
    const createdTask = await prisma.task.findFirst({
      where: { userId: user.id, title: { contains: 'Study Biology', mode: 'insensitive' } },
    });

    if (!createdTask) {
      throw new Error('FAILED: Task "Study Biology" was NOT found in PostgreSQL after proposal confirmation!');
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

    console.log('\n2. Testing proposal-gated task completion...');
    const chatRes2 = await AssistantService.chat(
      user.id,
      'Mark the Study Biology task as completed',
      chatRes1.sessionId
    );

    const card2 = chatRes2.assistantMessage.actionCard as any;
    console.log('AI Response 2:', chatRes2.assistantMessage.text);
    console.log('ActionCard 2:', card2);

    if (!card2?.requiresConfirmation || !card2?.confirmationToken || !card2?.proposalId) {
      throw new Error('Expected confirmation-gated ActionCard with proposalId and confirmationToken for task completion');
    }

    // Status must still be PENDING before user confirms completion
    const preCompleteTask = await prisma.task.findUnique({ where: { id: createdTask.id } });
    if (preCompleteTask?.status !== TaskStatus.PENDING) {
      throw new Error(`Expected status PENDING before confirmation, got ${preCompleteTask?.status}`);
    }

    const confirm2 = await AssistantProposalService.confirmProposal(
      user.id,
      card2.proposalId,
      card2.confirmationToken
    );
    if (confirm2.results[0]?.status !== 'SUCCESS') {
      throw new Error(`Expected COMPLETE_TASK confirmation to succeed, got ${JSON.stringify(confirm2.results)}`);
    }

    const completedTask = await prisma.task.findUnique({
      where: { id: createdTask.id },
    });

    if (completedTask?.status !== TaskStatus.COMPLETED) {
      throw new Error(`Expected task status COMPLETED, got ${completedTask?.status}`);
    }

    console.log('✅ Task in PostgreSQL is COMPLETED after confirmation!');
    console.log('\n🎉 Proposal-gated CRUD test passed completely: AI staged proposals and PostgreSQL persisted only upon confirmation!');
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

verifyProposalCrudLifecycle().catch((err) => {
  console.error('Test error:', err);
  process.exit(1);
});
