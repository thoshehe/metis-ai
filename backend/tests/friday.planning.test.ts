import assert from 'node:assert/strict';
import { prisma } from '../src/core/database/prisma.js';
import { PlannerService } from '../src/modules/planner/planner.service.js';
import { ReplanningService } from '../src/modules/planner/replanning.service.js';
import { getDateRangeBounds } from '../src/core/utils/date.js';
import { TasksService } from '../src/modules/tasks/tasks.service.js';
import { randomUUID } from 'node:crypto';

async function verify() {
  const week = getDateRangeBounds('week', new Date('2026-12-01T12:00Z'), 'Asia/Kolkata');
  assert.equal(week.start.toISOString(), '2026-11-29T18:30:00.000Z');
  assert.equal(week.end.toISOString(), '2026-12-06T18:29:59.999Z');
  const dst = getDateRangeBounds('week', new Date('2026-11-01T12:00Z'), 'America/New_York');
  assert.equal(+dst.end + 1 - +dst.start, 169 * 3600000);
  const friday = (time: string) => '2026-12-11T' + time + ':00.000Z';
  const user = await prisma.user.create({ data: { name: 'Friday regression', email: randomUUID() + '@example.test',
    passwordHash: 'test-only', timezone: 'Asia/Kolkata', preferences: { create: {workDays:'5', workHoursStart:'18:00', workHoursEnd:'21:00'} } } });
  try {
    const task = await prisma.task.create({data:{userId:user.id, title:'Draft', estimatedDurationMinutes:60, deadline:friday('12:30')}});
    await prisma.calendarEvent.create({data:{userId:user.id, title:'Class', startTime:friday('09:00'), endTime:friday('10:00')}});
    const window = {startDate:friday('00:00'), endDate:friday('12:30')};
    const preview = await PlannerService.previewPlan(user.id, window);
    assert.equal(preview.unscheduledTasks[0]?.remainingMinutes, 60);
    const plan = await PlannerService.generatePlan(user.id, window);
    assert.equal(plan.createdBlocks.length, 0);
    assert.equal(plan.unscheduledTasks[0]?.remainingMinutes, 60);
    const missed = await prisma.scheduleBlock.create({data:{userId:user.id, taskId:task.id, title:'Missed study', startTime:friday('08:00'), endTime:friday('09:00')}});
    // PostgreSQL rejects the event insert after the transaction has claimed the missed block.
    await prisma.$executeRawUnsafe(`CREATE FUNCTION fail_friday_event() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'injected failure'; END $$`);
    await prisma.$executeRawUnsafe(`CREATE TRIGGER fail_friday_event BEFORE INSERT ON "ReplanEvent" FOR EACH ROW WHEN (NEW."userId" = '${user.id}') EXECUTE FUNCTION fail_friday_event()`);
    try {
      await assert.rejects(ReplanningService.replanSchedule(user.id, {...window, trigger:'MISSED_TASK', scheduleBlockId:missed.id}));
      assert.equal((await prisma.scheduleBlock.findUniqueOrThrow({where:{id:missed.id}})).status,'PLANNED');
    } finally {
      await prisma.$executeRawUnsafe('DROP TRIGGER fail_friday_event ON "ReplanEvent"');
      await prisma.$executeRawUnsafe('DROP FUNCTION fail_friday_event()');
    }
    const repair = await ReplanningService.replanSchedule(user.id, {...window, trigger:'MISSED_TASK', scheduleBlockId:missed.id});
    assert.equal(repair.metadata.newBlocksCount, 0);
    assert.equal(repair.unscheduledTasks[0]?.remainingMinutes, 60);
    const retry = await ReplanningService.replanSchedule(user.id, {...window, trigger:'MISSED_TASK',scheduleBlockId:missed.id});
    assert.equal(retry.replanEvent.id,repair.replanEvent.id);
    await prisma.task.update({where:{id:task.id}, data:{deadline:friday('15:30')}});
    const feasiblePreview = await PlannerService.previewPlan(user.id, {...window, endDate:friday('15:30')});
    assert.equal(feasiblePreview.scheduleBlocks.length, 1);
    assert.equal(await prisma.scheduleBlock.count({where:{userId:user.id, status:'PLANNED'}}), 0);
    assert.equal((await prisma.task.findUniqueOrThrow({where:{id:task.id}})).status, 'PENDING');
    const feasible = await PlannerService.generatePlan(user.id, {...window,endDate:friday('15:30')});
    assert.equal(feasible.createdBlocks.length, 1);
    assert.ok(feasible.createdBlocks[0].startTime >= new Date(friday('12:30')));
    assert.ok(feasible.createdBlocks[0].endTime <= new Date(friday('15:30')));
    const completion = {scheduleBlockId:feasible.createdBlocks[0].id};
    await TasksService.completeTask(user.id,task.id,completion);
    await TasksService.completeTask(user.id,task.id,completion);
    assert.equal((await prisma.task.findUniqueOrThrow({where:{id:task.id}})).actualDurationMinutes,null);
    console.log('Friday generation, repair, feasible placement and local bounds passed');
  } finally {
    await prisma.user.delete({where:{id:user.id}});
    await prisma.$disconnect();
  }
}
verify().catch(error => { console.error(error); process.exitCode = 1; });
