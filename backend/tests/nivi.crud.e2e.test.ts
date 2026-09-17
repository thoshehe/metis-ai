import { prisma } from '../src/core/database/prisma.js';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { TasksService } from '../src/modules/tasks/tasks.service.js';
import { AssistantService } from '../src/modules/assistant/assistant.service.js';
import { AssistantProposalService } from '../src/modules/assistant/assistant.proposal.service.js';
import { TaskType, TaskPriority, ProposalStatus } from '@prisma/client';

let passed = 0;
let total = 0;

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

async function runNiviCrudE2ETest() {
  console.log('===============================================================');
  console.log('🧪 RUNNING REAL END-TO-END NIVI CRUD PIPELINE TEST');
  console.log('===============================================================\n');

  const ts = Date.now();
  const authA = await AuthService.signup({
    email: `nivi_userA_${ts}@capstone.test`,
    name: 'User A',
    password: 'Password123!',
    timezone: 'UTC',
  });
  const userA = authA.user;

  const authB = await AuthService.signup({
    email: `nivi_userB_${ts}@capstone.test`,
    name: 'User B',
    password: 'Password123!',
    timezone: 'UTC',
  });
  const userB = authB.user;

  try {
    // =========================================================================
    // PART 1: Multi-Action Command ("Delete xyz and create abcd as Exam for 30m")
    // =========================================================================
    console.log('--- PART 1: Multi-Action Command (Delete xyz + Create abcd as Exam) ---');

    // 1. Setup initial task "xyz"
    const initialTask = await TasksService.createTask(userA.id, {
      title: 'xyz',
      taskType: TaskType.STUDY,
      estimatedDurationMinutes: 45,
      priority: TaskPriority.MEDIUM,
    });
    assert(initialTask.id !== undefined, 'Pre-condition: task "xyz" created in PostgreSQL');

    // 2. Send Nivi request through AssistantService
    const chatResult = await AssistantService.chat(
      userA.id,
      'Delete the task named xyz and add a task named abcd for 30 minutes and it is an Exam.'
    );

    const reply = chatResult.assistantMessage.text;
    const card = chatResult.assistantMessage.actionCard;

    // Verify agent stopped immediately without cycle detection error
    assert(!reply.includes('repeated operation cycle'), 'Agent halted immediately without repeated cycle loop error');
    assert(card !== undefined && card !== null, 'Action card emitted in assistant message');
    assert(card?.requiresConfirmation === true, 'Action card requiresConfirmation is true');
    assert(typeof card?.confirmationToken === 'string', 'Single-use confirmation token is present');

    const proposalId = card?.proposalId || card?.id;
    assert(proposalId !== undefined, 'Proposal ID is present in action card');

    // 3. Verify exactly ONE pending proposal exists in PostgreSQL
    const proposals = await prisma.actionProposal.findMany({
      where: { userId: userA.id, status: ProposalStatus.PENDING },
    });
    assert(proposals.length === 1, 'Exactly ONE pending proposal exists in PostgreSQL');

    const storedProposal = proposals[0];
    assert(storedProposal.id === proposalId, 'Stored proposal matches card proposalId');
    assert(storedProposal.sessionId === chatResult.sessionId, 'Stored proposal has active chat sessionId associated');

    const rawActions = storedProposal.actions as any[];
    assert(rawActions.length === 2, 'Stored proposal contains exactly 2 planned actions');

    const deleteAction = rawActions.find((a) => a.type === 'DELETE_TASK');
    const createAction = rawActions.find((a) => a.type === 'CREATE_TASK');

    assert(deleteAction !== undefined, 'Proposal includes DELETE_TASK action');
    assert(
      deleteAction?.target?.taskId === initialTask.id || deleteAction?.target?.title === 'xyz',
      'DELETE_TASK targets task "xyz"'
    );

    assert(createAction !== undefined, 'Proposal includes CREATE_TASK action');
    assert(createAction?.data?.title === 'abcd', 'CREATE_TASK title is "abcd"');
    assert(
      createAction?.data?.taskType === 'EXAM' || createAction?.displaySummary?.details?.taskType === 'EXAM',
      'CREATE_TASK taskType is EXAM'
    );
    assert(
      createAction?.data?.estimatedDurationMinutes === 30 ||
        createAction?.displaySummary?.details?.estimatedDurationMinutes === 30,
      'CREATE_TASK estimatedDurationMinutes is 30'
    );

    // 4. Verify ZERO mutations before user confirmation
    const xyzBeforeConfirm = await prisma.task.findFirst({ where: { id: initialTask.id } });
    assert(xyzBeforeConfirm !== null, 'Before confirmation: "xyz" STILL EXISTS in PostgreSQL');

    const abcdBeforeConfirm = await prisma.task.findFirst({ where: { userId: userA.id, title: 'abcd' } });
    assert(abcdBeforeConfirm === null, 'Before confirmation: "abcd" DOES NOT EXIST in PostgreSQL');

    // 5. User confirms proposal via AssistantProposalService
    const confirmResult = await AssistantProposalService.confirmProposal(
      userA.id,
      proposalId,
      card.confirmationToken
    );

    assert(confirmResult.alreadyExecuted === false, 'First confirmation executed actions');
    assert(confirmResult.results.length === 2, '2 action execution results returned');
    assert(confirmResult.results.every((r) => r.status === 'SUCCESS'), 'All approved actions succeeded');

    // 6. Verify real PostgreSQL changes after confirmation
    const xyzAfterConfirm = await prisma.task.findFirst({ where: { id: initialTask.id } });
    assert(xyzAfterConfirm === null, 'After confirmation: "xyz" DELETED from PostgreSQL');

    const abcdAfterConfirm = await prisma.task.findFirst({ where: { userId: userA.id, title: 'abcd' } });
    assert(abcdAfterConfirm !== null, 'After confirmation: "abcd" CREATED in PostgreSQL');
    assert(abcdAfterConfirm?.taskType === TaskType.EXAM, 'Created task "abcd" has taskType = EXAM in PostgreSQL');
    assert(
      abcdAfterConfirm?.estimatedDurationMinutes === 30,
      'Created task "abcd" has estimatedDurationMinutes = 30 in PostgreSQL'
    );

    // 7. Verify proposal status updated to CONFIRMED
    const finalProposal = await prisma.actionProposal.findUnique({ where: { id: proposalId } });
    assert(finalProposal?.status === ProposalStatus.CONFIRMED, 'Proposal status is CONFIRMED in PostgreSQL');

    // 8. Idempotency test: Double-click or retry must NOT duplicate task creation
    const retryResult = await AssistantProposalService.confirmProposal(
      userA.id,
      proposalId,
      card.confirmationToken
    );
    assert(retryResult.alreadyExecuted === true, 'Retry confirmation detected alreadyExecuted');

    const abcdCount = await prisma.task.count({ where: { userId: userA.id, title: 'abcd' } });
    assert(abcdCount === 1, 'Idempotency verified: "abcd" exists exactly ONCE (no duplicates)');

    // =========================================================================
    // PART 2: Sequential Follow-Up Test ("Make it high priority")
    // =========================================================================
    console.log('\n--- PART 2: Follow-Up Test (Update priority of newly created task) ---');

    const followUpChat = await AssistantService.chat(
      userA.id,
      'Make the abcd task high priority.',
      chatResult.sessionId
    );

    const followUpCard = followUpChat.assistantMessage.actionCard;
    assert(followUpCard !== undefined, 'Follow-up action card emitted');
    assert(followUpCard?.requiresConfirmation === true, 'Follow-up requires confirmation');

    const updateProposalId = followUpCard?.proposalId || followUpCard?.id;
    const updateProposal = await prisma.actionProposal.findUnique({ where: { id: updateProposalId } });
    assert(updateProposal?.status === ProposalStatus.PENDING, 'Update proposal is PENDING');

    // Confirm update
    await AssistantProposalService.confirmProposal(userA.id, updateProposalId, followUpCard.confirmationToken);

    const abcdUpdated = await prisma.task.findFirst({ where: { userId: userA.id, title: 'abcd' } });
    assert(abcdUpdated?.priority === TaskPriority.HIGH, 'Task "abcd" priority successfully updated to HIGH in PostgreSQL');

    // =========================================================================
    // PART 3: Security Isolation (User B cannot mutate User A data)
    // =========================================================================
    console.log('\n--- PART 3: Security & Isolation Boundary Verification ---');

    // Try to confirm User A's proposal as User B
    let userBSneakFailed = false;
    try {
      await AssistantProposalService.confirmProposal(userB.id, updateProposalId, followUpCard.confirmationToken);
    } catch {
      userBSneakFailed = true;
    }
    assert(userBSneakFailed, 'User B confirmation of User A proposal was rejected');

    // Verify task untouched
    const abcdCheck = await prisma.task.findFirst({ where: { userId: userA.id, title: 'abcd' } });
    assert(abcdCheck?.userId === userA.id, 'Task ownership untouched and isolated');

    console.log('\n===============================================================');
    console.log(`🎉 ALL E2E CRUD PIPELINE TESTS PASSED: ${passed}/${total}`);
    console.log('===============================================================\n');
  } finally {
    // Teardown test users
    await prisma.actionProposal.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.chatMessage.deleteMany({
      where: { session: { userId: { in: [userA.id, userB.id] } } },
    });
    await prisma.chatSession.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.task.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.goal.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.userPreferences.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.user.deleteMany({ where: { id: { in: [userA.id, userB.id] } } });
  }
}

runNiviCrudE2ETest().catch((err) => {
  console.error('Fatal test error in Nivi CRUD E2E suite:', err);
  process.exit(1);
});
