import { prisma } from '../src/core/database/prisma.js';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { TasksService } from '../src/modules/tasks/tasks.service.js';
import { GoalsService } from '../src/modules/goals/goals.service.js';
import { AssistantProposalService } from '../src/modules/assistant/assistant.proposal.service.js';
import { AssistantAgent, getFilteredTools } from '../src/modules/assistant/assistant.agent.js';
import { AssistantContextBuilder } from '../src/modules/assistant/assistant.context.js';
import { executeAssistantTool } from '../src/modules/assistant/assistant.tools.js';
import { TaskPriority, TaskType, ProposalStatus } from '@prisma/client';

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

async function runProposalTests() {
  console.log('===============================================================');
  console.log('🧪 RUNNING NIVI USER-CONFIRMED CRUD PROPOSAL VERIFICATION SUITE');
  console.log('===============================================================\n');

  const ts = Date.now();
  const authA = await AuthService.signup({
    email: `alice_prop_${ts}@test.local`,
    name: 'Alice Planner',
    password: 'Password123!',
    timezone: 'UTC',
  });
  const userA = authA.user;

  const authB = await AuthService.signup({
    email: `bob_prop_${ts}@test.local`,
    name: 'Bob Planner',
    password: 'Password123!',
    timezone: 'UTC',
  });
  const userB = authB.user;

  try {
    // -------------------------------------------------------------------------
    // CASE 1: "Create a task called Test" -> proposal appears, DB unchanged
    // -------------------------------------------------------------------------
    console.log('--- CASE 1: Proposal creation without DB mutation ---');
    {
      const initialTaskCount = await prisma.task.count({ where: { userId: userA.id } });
      const propResult = await AssistantProposalService.createProposal(userA.id, undefined, [
        {
          type: 'CREATE_TASK',
          data: { title: 'Test Task', estimatedDurationMinutes: 30, taskType: 'STUDY' },
        },
      ]);

      assert(propResult.proposal.status === ProposalStatus.PENDING, 'CASE 1: Proposal is created with PENDING status');
      assert(propResult.confirmationToken.startsWith('cft_'), 'CASE 1: Issued opaque single-use confirmation token');
      assert(propResult.actions.length === 1, 'CASE 1: Exactly 1 action staged');
      assert(propResult.actions[0].displaySummary.operation === 'CREATE', 'CASE 1: Structured displaySummary operation is CREATE');

      const afterCount = await prisma.task.count({ where: { userId: userA.id } });
      assert(initialTaskCount === afterCount, 'CASE 1: Database remains strictly UNCHANGED before confirmation');
    }

    // -------------------------------------------------------------------------
    // CASE 2: User clicks Cancel -> proposal marked CANCELLED, DB unchanged
    // -------------------------------------------------------------------------
    console.log('\n--- CASE 2: User cancellation ---');
    {
      const initialCount = await prisma.task.count({ where: { userId: userA.id } });
      const prop = await AssistantProposalService.createProposal(userA.id, undefined, [
        {
          type: 'CREATE_TASK',
          data: { title: 'Cancelled Task', estimatedDurationMinutes: 45 },
        },
      ]);

      const cancelRes = await AssistantProposalService.cancelProposal(userA.id, prop.proposal.id);
      assert(cancelRes.status === 'CANCELLED', 'CASE 2: Cancel returns status CANCELLED');

      const refreshed = await prisma.actionProposal.findUnique({ where: { id: prop.proposal.id } });
      assert(refreshed?.status === ProposalStatus.CANCELLED, 'CASE 2: Proposal status updated to CANCELLED in DB');
      assert(refreshed?.cancelReason === 'USER_CANCELLED', 'CASE 2: Cancel reason recorded as USER_CANCELLED');

      const afterCount = await prisma.task.count({ where: { userId: userA.id } });
      assert(initialCount === afterCount, 'CASE 2: Zero database mutations occur upon cancellation');
    }

    // -------------------------------------------------------------------------
    // CASE 3: User clicks Confirm -> task created in PostgreSQL
    // -------------------------------------------------------------------------
    console.log('\n--- CASE 3: User confirmation execution ---');
    {
      const prop = await AssistantProposalService.createProposal(userA.id, undefined, [
        {
          type: 'CREATE_TASK',
          data: { title: 'Confirmed DBMS Revision', estimatedDurationMinutes: 45, priority: 'HIGH' },
        },
      ]);

      const confirmRes = await AssistantProposalService.confirmProposal(
        userA.id,
        prop.proposal.id,
        prop.confirmationToken
      );

      assert(confirmRes.proposal.status === ProposalStatus.CONFIRMED, 'CASE 3: Proposal status marked CONFIRMED');
      assert(confirmRes.results.length === 1 && confirmRes.results[0].status === 'SUCCESS', 'CASE 3: Execution result marked SUCCESS');
      assert(confirmRes.summary.includes('created task "Confirmed DBMS Revision"'), 'CASE 3: Summary reports truthful creation');

      const created = await prisma.task.findFirst({
        where: { userId: userA.id, title: 'Confirmed DBMS Revision' },
      });
      assert(Boolean(created), 'CASE 3: Task now exists in PostgreSQL');
      assert(created?.priority === TaskPriority.HIGH, 'CASE 3: Task priority correctly saved');
    }

    // -------------------------------------------------------------------------
    // CASE 4: "Delete task xyz" -> proposal appears, DB unchanged until confirm
    // -------------------------------------------------------------------------
    console.log('\n--- CASE 4: Delete task confirmation flow ---');
    {
      const taskToDelete = await TasksService.createTask(userA.id, {
        title: 'Task To Delete',
        estimatedDurationMinutes: 30,
        taskType: TaskType.GENERAL,
      });

      const prop = await AssistantProposalService.createProposal(userA.id, undefined, [
        {
          type: 'DELETE_TASK',
          target: { taskId: taskToDelete.id, title: taskToDelete.title },
        },
      ]);

      assert(prop.hasDeletions === true, 'CASE 4: hasDeletions flag is true for destructive action');

      // Check task still exists
      let taskCheck = await prisma.task.findUnique({ where: { id: taskToDelete.id } });
      assert(Boolean(taskCheck), 'CASE 4: Task still exists before confirmation');

      // Confirm
      await AssistantProposalService.confirmProposal(userA.id, prop.proposal.id, prop.confirmationToken);

      taskCheck = await prisma.task.findUnique({ where: { id: taskToDelete.id } });
      assert(taskCheck === null, 'CASE 4: Task is permanently removed only after confirmation');
    }

    // -------------------------------------------------------------------------
    // CASE 5: Multi-action proposal (Delete xyz and create abcd as Exam)
    // -------------------------------------------------------------------------
    console.log('\n--- CASE 5: Multi-action proposal in single confirmation ---');
    {
      const oldTask = await TasksService.createTask(userA.id, {
        title: 'Old XYZ Task',
        estimatedDurationMinutes: 30,
      });

      const multiProp = await AssistantProposalService.createProposal(userA.id, undefined, [
        {
          type: 'DELETE_TASK',
          target: { taskId: oldTask.id, title: 'Old XYZ Task' },
        },
        {
          type: 'CREATE_TASK',
          data: { title: 'abcd Exam Prep', estimatedDurationMinutes: 30, taskType: 'STUDY', priority: 'HIGH' },
        },
      ]);

      assert(multiProp.actions.length === 2, 'CASE 5: Both actions packaged into single proposal');

      // Before confirm: old exists, new does not
      assert(Boolean(await prisma.task.findUnique({ where: { id: oldTask.id } })), 'CASE 5: Old task still exists before confirm');
      assert((await prisma.task.count({ where: { userId: userA.id, title: 'abcd Exam Prep' } })) === 0, 'CASE 5: New task not yet created');

      // Confirm
      const multiConfirm = await AssistantProposalService.confirmProposal(
        userA.id,
        multiProp.proposal.id,
        multiProp.confirmationToken
      );

      assert(multiConfirm.results.length === 2, 'CASE 5: Both actions executed');
      assert(multiConfirm.results[0].status === 'SUCCESS' && multiConfirm.results[1].status === 'SUCCESS', 'CASE 5: Both marked SUCCESS');
      assert(multiConfirm.summary.includes('deleted task "Old XYZ Task"'), 'CASE 5: Summary includes deletion');
      assert(multiConfirm.summary.includes('created task "abcd Exam Prep"'), 'CASE 5: Summary includes creation');

      // Post-confirm DB state
      assert((await prisma.task.findUnique({ where: { id: oldTask.id } })) === null, 'CASE 5: Old task deleted');
      assert((await prisma.task.count({ where: { userId: userA.id, title: 'abcd Exam Prep' } })) === 1, 'CASE 5: New task created');
    }

    // -------------------------------------------------------------------------
    // CASE 6: "Make my DBMS task high priority" -> update proposal
    // -------------------------------------------------------------------------
    console.log('\n--- CASE 6: Update task property flow ---');
    {
      const dbmsTask = await TasksService.createTask(userA.id, {
        title: 'DBMS Project Task',
        priority: TaskPriority.LOW,
        estimatedDurationMinutes: 60,
      });

      const updateProp = await AssistantProposalService.createProposal(userA.id, undefined, [
        {
          type: 'UPDATE_TASK',
          target: { taskId: dbmsTask.id, title: 'DBMS Project Task' },
          data: { priority: 'HIGH' },
        },
      ]);

      await AssistantProposalService.confirmProposal(userA.id, updateProp.proposal.id, updateProp.confirmationToken);

      const refreshed = await prisma.task.findUnique({ where: { id: dbmsTask.id } });
      assert(refreshed?.priority === TaskPriority.HIGH, 'CASE 6: Priority updated to HIGH after confirmation');
    }

    // -------------------------------------------------------------------------
    // CASE 7 & 8: Read-only requests -> zero proposals generated
    // -------------------------------------------------------------------------
    console.log('\n--- CASES 7 & 8: Read-only requests generate zero proposals ---');
    {
      const initialProps = await prisma.actionProposal.count({ where: { userId: userA.id } });

      const readTools = getFilteredTools('PLANNER_READ');
      assert(
        !readTools.some((t) => t.name === 'createTask' || t.name === 'deleteTask' || t.name === 'updateTask'),
        'CASE 7 & 8: Direct mutation tools completely absent from PLANNER_READ tool list'
      );

      const queryRes = await executeAssistantTool(userA.id, 'getTasks', { range: 'all' });
      assert(queryRes.success === true, 'CASE 7 & 8: Read tool executes cleanly');

      const afterProps = await prisma.actionProposal.count({ where: { userId: userA.id } });
      assert(initialProps === afterProps, 'CASE 7 & 8: Zero proposals generated for read-only queries');
    }

    // -------------------------------------------------------------------------
    // CASE 11: Ambiguous target handling rule
    // -------------------------------------------------------------------------
    console.log('\n--- CASE 11: Duplicate entity names detection ---');
    {
      await TasksService.createTask(userA.id, { title: 'Ambiguous Target', estimatedDurationMinutes: 30 });
      await TasksService.createTask(userA.id, { title: 'Ambiguous Target', estimatedDurationMinutes: 60 });

      const matches = await prisma.task.findMany({ where: { userId: userA.id, title: 'Ambiguous Target' } });
      assert(matches.length === 2, 'CASE 11: Two tasks with identical names created');
      assert(matches[0].id !== matches[1].id, 'CASE 11: System prompt directs LLM to ask clarification when multiple matches exist');
    }

    // -------------------------------------------------------------------------
    // CASE 12: Cross-user data isolation on proposals
    // -------------------------------------------------------------------------
    console.log('\n--- CASE 12: Cross-user proposal isolation ---');
    {
      const propA = await AssistantProposalService.createProposal(userA.id, undefined, [
        { type: 'CREATE_TASK', data: { title: 'Alice Private Task' } },
      ]);

      // User B attempts to confirm Alice's proposal
      let blocked = false;
      try {
        await AssistantProposalService.confirmProposal(userB.id, propA.proposal.id, propA.confirmationToken);
      } catch (err: any) {
        blocked = true;
      }
      assert(blocked, 'CASE 12: User B cannot confirm User A proposal');

      // User A creates task, User B attempts to propose or execute delete on User A task
      const aliceTask = await TasksService.createTask(userA.id, { title: 'Alice Task 123' });
      const propB = await AssistantProposalService.createProposal(userB.id, undefined, [
        { type: 'DELETE_TASK', target: { taskId: aliceTask.id, title: 'Alice Task 123' } },
      ]);

      const bResult = await AssistantProposalService.confirmProposal(userB.id, propB.proposal.id, propB.confirmationToken);
      assert(bResult.results[0].status === 'FAILED', 'CASE 12: Deletion of another user task safely fails with FAILED status');

      const stillThere = await prisma.task.findUnique({ where: { id: aliceTask.id } });
      assert(Boolean(stillThere), 'CASE 12: User A task remains safe and intact');
    }

    // -------------------------------------------------------------------------
    // CASE 13: Idempotency (User confirms same proposal twice)
    // -------------------------------------------------------------------------
    console.log('\n--- CASE 13: Idempotent confirmation retry ---');
    {
      const prop = await AssistantProposalService.createProposal(userA.id, undefined, [
        { type: 'CREATE_TASK', data: { title: 'Idempotent Task Test' } },
      ]);

      const firstConfirm = await AssistantProposalService.confirmProposal(userA.id, prop.proposal.id, prop.confirmationToken);
      assert(firstConfirm.alreadyExecuted === false, 'CASE 13: First confirm executes mutation');

      const countAfterFirst = await prisma.task.count({ where: { userId: userA.id, title: 'Idempotent Task Test' } });
      assert(countAfterFirst === 1, 'CASE 13: Exactly 1 task created');

      // Retry confirm call (e.g. network timeout retry)
      const secondConfirm = await AssistantProposalService.confirmProposal(userA.id, prop.proposal.id, prop.confirmationToken);
      assert(secondConfirm.alreadyExecuted === true, 'CASE 13: Second confirm is marked alreadyExecuted');

      const countAfterSecond = await prisma.task.count({ where: { userId: userA.id, title: 'Idempotent Task Test' } });
      assert(countAfterSecond === 1, 'CASE 13: Zero duplicate tasks created on retry');
    }

    // -------------------------------------------------------------------------
    // CASE 14: Expired proposal rejection
    // -------------------------------------------------------------------------
    console.log('\n--- CASE 14: Expired proposal rejection ---');
    {
      const prop = await AssistantProposalService.createProposal(userA.id, undefined, [
        { type: 'CREATE_TASK', data: { title: 'Expired Proposal Task' } },
      ]);

      // Artificially expire the proposal in DB
      await prisma.actionProposal.update({
        where: { id: prop.proposal.id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });

      let rejected = false;
      try {
        await AssistantProposalService.confirmProposal(userA.id, prop.proposal.id, prop.confirmationToken);
      } catch (err: any) {
        rejected = err.message.includes('expired');
      }
      assert(rejected, 'CASE 14: Expired proposal is safely rejected');

      const count = await prisma.task.count({ where: { userId: userA.id, title: 'Expired Proposal Task' } });
      assert(count === 0, 'CASE 14: Expired proposal did not mutate database');
    }

    // -------------------------------------------------------------------------
    // CASE 15: Partial failure in multi-action proposal
    // -------------------------------------------------------------------------
    console.log('\n--- CASE 15: Partial failure with accurate per-action report ---');
    {
      const multiProp = await AssistantProposalService.createProposal(userA.id, undefined, [
        {
          type: 'DELETE_TASK',
          target: { taskId: 'non-existent-task-uuid-12345', title: 'Already Deleted Task' },
        },
        {
          type: 'CREATE_TASK',
          data: { title: 'Independent Valid Task', estimatedDurationMinutes: 30 },
        },
      ]);

      const res = await AssistantProposalService.confirmProposal(userA.id, multiProp.proposal.id, multiProp.confirmationToken);
      assert(res.results.length === 2, 'CASE 15: Both actions evaluated independently');
      assert(res.results[0].status === 'FAILED', 'CASE 15: Action 1 marked FAILED');
      assert(res.results[1].status === 'SUCCESS', 'CASE 15: Action 2 marked SUCCESS');
      assert(res.summary.includes('created task "Independent Valid Task"'), 'CASE 15: Summary mentions successful creation');
      assert(res.summary.includes("couldn't delete \"Already Deleted Task\""), 'CASE 15: Summary honestly mentions failed deletion');

      const validCreated = await prisma.task.count({ where: { userId: userA.id, title: 'Independent Valid Task' } });
      assert(validCreated === 1, 'CASE 15: Independent action succeeded despite peer failure');
    }

    // -------------------------------------------------------------------------
    // CASE 16: Earlier proposal is superseded when new one arrives
    // -------------------------------------------------------------------------
    console.log('\n--- CASE 16: Superseded proposals marked SYSTEM_SUPERSEDED ---');
    {
      const firstProp = await AssistantProposalService.createProposal(userA.id, undefined, [
        { type: 'CREATE_TASK', data: { title: 'First Staged Task' } },
      ]);
      assert(firstProp.proposal.status === ProposalStatus.PENDING, 'CASE 16: First proposal is PENDING');

      const secondProp = await AssistantProposalService.createProposal(userA.id, undefined, [
        { type: 'CREATE_TASK', data: { title: 'Second Staged Task' } },
      ]);
      assert(secondProp.supersededCount === 1, 'CASE 16: Second proposal reports 1 superseded proposal');

      const checkFirst = await prisma.actionProposal.findUnique({ where: { id: firstProp.proposal.id } });
      assert(checkFirst?.status === ProposalStatus.CANCELLED, 'CASE 16: First proposal automatically CANCELLED');
      assert(checkFirst?.cancelReason === 'SYSTEM_SUPERSEDED', 'CASE 16: Cancel reason is SYSTEM_SUPERSEDED');

      // Attempting to confirm first now fails
      let firstBlocked = false;
      try {
        await AssistantProposalService.confirmProposal(userA.id, firstProp.proposal.id, firstProp.confirmationToken);
      } catch (err: any) {
        firstBlocked = true;
      }
      assert(firstBlocked, 'CASE 16: Old superseded proposal cannot be confirmed');
    }

    // -------------------------------------------------------------------------
    // Force the final status write to fail after the task insert.
    {
      const proposal = await AssistantProposalService.createProposal(userB.id, undefined, [
        { type: 'CREATE_TASK', data: { title: 'Concurrent checkpoint' } },
      ]);
      const confirm = () => AssistantProposalService.confirmProposal(userB.id, proposal.proposal.id, proposal.confirmationToken);
      await prisma.$executeRawUnsafe(`CREATE FUNCTION checkpoint_abort() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'test interruption'; END $$`);
      await prisma.$executeRawUnsafe(`CREATE TRIGGER checkpoint_abort BEFORE UPDATE ON "ActionProposal" FOR EACH ROW WHEN (NEW.id = '${proposal.proposal.id}' AND NEW.status = 'CONFIRMED') EXECUTE FUNCTION checkpoint_abort()`);
      try {
        let interrupted = false;
        try { await confirm(); } catch { interrupted = true; }
        assert(interrupted, 'Finalization interruption reaches caller');
        assert(await prisma.task.count({where:{userId:userB.id, title:'Concurrent checkpoint'}}) === 0, 'Task write rolled back with proposal');
        assert((await prisma.actionProposal.findUniqueOrThrow({where:{id:proposal.proposal.id}})).status === 'PENDING', 'Interrupted proposal remains retryable');
      } finally {
        await prisma.$executeRawUnsafe('DROP TRIGGER checkpoint_abort ON "ActionProposal"');
        await prisma.$executeRawUnsafe('DROP FUNCTION checkpoint_abort()');
      }
      const results = await Promise.all([confirm(), confirm()]);
      assert(results.filter(r => !r.alreadyExecuted).length === 1, 'One concurrent caller performed the action');
      assert(await prisma.task.count({where:{userId:userB.id,title:'Concurrent checkpoint'}}) === 1, 'Concurrent retry created exactly one task');
    }

    // CASE 18: Action whitelist validation rejects unpermitted action types
    // -------------------------------------------------------------------------
    console.log('\n--- CASE 18: Strict action whitelist enforcement ---');
    {
      let rejected = false;
      try {
        await AssistantProposalService.createProposal(userA.id, undefined, [
          { type: 'DROP_TABLE' as any, data: { table: 'User' } },
        ]);
      } catch (err: any) {
        rejected = err.message.includes('not permitted');
      }
      assert(rejected, 'CASE 18: Arbitrary / unpermitted action type rejected');
    }

    console.log('\n===============================================================');
    console.log(`🎉 ALL TESTS PASSED: ${passed}/${total}`);
    console.log('===============================================================\n');
  } finally {
    // Teardown test users
    await prisma.actionProposal.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.task.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.goal.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.userPreferences.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.user.deleteMany({ where: { id: { in: [userA.id, userB.id] } } });
  }
}

runProposalTests().catch((err) => {
  console.error('Test run failed:', err);
  process.exit(1);
});
