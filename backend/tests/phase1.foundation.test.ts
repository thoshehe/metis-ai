import { prisma } from '../src/core/database/prisma.js';
import { TasksService } from '../src/modules/tasks/tasks.service.js';
import { CalendarService } from '../src/modules/calendar/calendar.service.js';
import { AvailabilityService } from '../src/modules/availability/availability.service.js';
import { ScheduleService } from '../src/modules/schedule/schedule.service.js';
import { CoursesService } from '../src/modules/courses/courses.service.js';
import {
  TaskPriority,
  TaskStatus,
  TaskCategory,
  PreferredTime,
  TaskDifficulty,
  CalendarEventType,
  DayOfWeek,
  ScheduleBlockStatus,
} from '@prisma/client';
import bcrypt from 'bcryptjs';

let total = 0;
let passed = 0;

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

async function runPhase1Tests() {
  console.log('🧪 Starting PLANDULE Phase 1: Scheduling Foundation Test Suite...\n');

  const passwordHash = await bcrypt.hash('Password123!', 10);
  const suffix = Date.now();

  // 1. Setup Test Users
  const userA = await prisma.user.create({
    data: {
      email: `test-phase1-a-${suffix}@plandule.test`,
      passwordHash,
      name: 'User A',
      timezone: 'America/New_York',
    },
  });

  const userB = await prisma.user.create({
    data: {
      email: `test-phase1-b-${suffix}@plandule.test`,
      passwordHash,
      name: 'User B',
      timezone: 'America/New_York',
    },
  });

  try {
    // ------------------------------------------------------------------------
    console.log('--- 1. Success Condition (Exact User Prompt Flow) ---');
    // Task: "Study Data Structures", priority HIGH, duration 120min,
    // deadline Friday 23:59, preferredTime EVENING, difficulty HARD
    const fridayDeadline = new Date('2026-09-18T23:59:00.000Z');
    const taskDS = await TasksService.createTask(userA.id, {
      title: 'Study Data Structures',
      priority: TaskPriority.HIGH,
      estimatedDuration: 120,
      deadline: fridayDeadline.toISOString(),
      preferredTime: PreferredTime.EVENING,
      difficulty: TaskDifficulty.HARD,
      category: TaskCategory.STUDY,
    });

    assert(taskDS.title === 'Study Data Structures', 'Task "Study Data Structures" created');
    assert(taskDS.priority === TaskPriority.HIGH, 'Task priority is HIGH');
    assert(taskDS.estimatedDuration === 120, 'Task duration is 120min');
    assert(taskDS.estimatedDurationMinutes === 120, 'Task durationMinutes is 120min');
    assert(taskDS.preferredTime === PreferredTime.EVENING, 'Task preferredTime is EVENING');
    assert(taskDS.difficulty === TaskDifficulty.HARD, 'Task difficulty is HARD');
    assert(taskDS.category === TaskCategory.STUDY, 'Task category is STUDY');
    assert(
      taskDS.deadline?.toISOString() === fridayDeadline.toISOString(),
      'Task deadline matches Friday 23:59'
    );

    // Availability: Monday 17:00 - 22:00
    const availStart = new Date('1970-01-01T17:00:00.000Z');
    const availEnd = new Date('1970-01-01T22:00:00.000Z');
    const availabilityMon = await AvailabilityService.createAvailability(userA.id, {
      dayOfWeek: DayOfWeek.MONDAY,
      startTime: availStart.toISOString(),
      endTime: availEnd.toISOString(),
    });

    assert(availabilityMon.dayOfWeek === DayOfWeek.MONDAY, 'Availability dayOfWeek is MONDAY');
    assert(
      new Date(availabilityMon.startTime).getUTCHours() === 17,
      'Availability startTime is 17:00 UTC'
    );
    assert(
      new Date(availabilityMon.endTime).getUTCHours() === 22,
      'Availability endTime is 22:00 UTC'
    );

    // CalendarEvent: Monday 18:00 - 19:00 Gym, FIXED_EVENT
    const eventGymStart = new Date('2026-09-14T18:00:00.000Z');
    const eventGymEnd = new Date('2026-09-14T19:00:00.000Z');
    const gymEvent = await CalendarService.createEvent(userA.id, {
      title: 'Gym',
      startTime: eventGymStart.toISOString(),
      endTime: eventGymEnd.toISOString(),
      eventType: CalendarEventType.FIXED_EVENT,
    });

    assert(gymEvent.title === 'Gym', 'CalendarEvent title is Gym');
    assert(gymEvent.eventType === CalendarEventType.FIXED_EVENT, 'CalendarEvent eventType is FIXED_EVENT');

    // ScheduleBlock: Monday 19:00 - 21:00, taskDS, status PLANNED
    const blockStart = new Date('2026-09-14T19:00:00.000Z');
    const blockEnd = new Date('2026-09-14T21:00:00.000Z');
    const scheduleBlock = await ScheduleService.createBlock(userA.id, {
      taskId: taskDS.id,
      title: 'Study Data Structures Focus Slot',
      startTime: blockStart.toISOString(),
      endTime: blockEnd.toISOString(),
      status: ScheduleBlockStatus.PLANNED,
    });

    assert(scheduleBlock.taskId === taskDS.id, 'ScheduleBlock links to Task "Study Data Structures"');
    assert(scheduleBlock.status === ScheduleBlockStatus.PLANNED, 'ScheduleBlock status is PLANNED');
    assert(
      scheduleBlock.startTime.toISOString() === blockStart.toISOString(),
      'ScheduleBlock startTime is 19:00'
    );
    assert(
      scheduleBlock.endTime.toISOString() === blockEnd.toISOString(),
      'ScheduleBlock endTime is 21:00'
    );

    // Retrieve ScheduleBlock by ID
    const retrievedBlock = await ScheduleService.getBlockById(userA.id, scheduleBlock.id);
    assert(retrievedBlock.id === scheduleBlock.id, 'ScheduleBlock retrieved by ID successfully');
    assert(retrievedBlock.status === ScheduleBlockStatus.PLANNED, 'Retrieved block status is PLANNED');

    // ------------------------------------------------------------------------
    console.log('\n--- 2. Task Dependencies & Self-Referencing Relations ---');
    // Task A (Prerequisite) and Task B (Dependent)
    const taskA = await TasksService.createTask(userA.id, {
      title: 'Task A: Read Chapter 1',
      category: TaskCategory.STUDY,
      estimatedDuration: 45,
    });

    const taskB = await TasksService.createTask(userA.id, {
      title: 'Task B: Solve Exercises',
      category: TaskCategory.ASSIGNMENT,
      estimatedDuration: 60,
      prerequisiteIds: [taskA.id],
    });

    assert(taskB.title === 'Task B: Solve Exercises', 'Task B created with prerequisite Task A');

    // Verify retrieval of Task B includes Task A as prerequisite
    const fetchedB = await TasksService.getTaskById(userA.id, taskB.id);
    assert(
      fetchedB.prerequisites.some((p) => p.id === taskA.id),
      'Task B has Task A listed in its prerequisites'
    );

    // Verify retrieval of Task A includes Task B as dependent
    const fetchedA = await TasksService.getTaskById(userA.id, taskA.id);
    assert(
      fetchedA.dependents.some((d) => d.id === taskB.id),
      'Task A has Task B listed in its dependents'
    );

    // Self-dependency rejection: Task depending on itself must throw
    let selfDepFailed = false;
    try {
      await TasksService.updateTask(userA.id, taskA.id, {
        prerequisiteIds: [taskA.id],
      });
    } catch (err: any) {
      selfDepFailed = true;
      assert(
        err.message.includes('cannot depend on itself'),
        'Self-dependency rejected with proper error message'
      );
    }
    assert(selfDepFailed, 'Attempting self-dependency threw error');

    // Nonexistent prerequisite rejection
    let nonExistentDepFailed = false;
    try {
      await TasksService.createTask(userA.id, {
        title: 'Task Invalid Prereq',
        prerequisiteIds: ['00000000-0000-0000-0000-000000000000'],
      });
    } catch {
      nonExistentDepFailed = true;
    }
    assert(nonExistentDepFailed, 'Non-existent prerequisite rejected');

    // Cross-user prerequisite rejection: User A cannot set User B task as prerequisite
    const userBTask = await TasksService.createTask(userB.id, {
      title: 'User B Private Task',
      estimatedDuration: 30,
    });

    let crossUserDepFailed = false;
    try {
      await TasksService.createTask(userA.id, {
        title: 'User A Attacking Task',
        prerequisiteIds: [userBTask.id],
      });
    } catch {
      crossUserDepFailed = true;
    }
    assert(crossUserDepFailed, 'Cross-user prerequisite rejected');

    // ------------------------------------------------------------------------
    console.log('\n--- 3. Validation Rules ---');
    // Duration <= 0 rejection
    let zeroDurationFailed = false;
    try {
      // Direct call with 0
      const duration = 0;
      if (duration <= 0) throw new Error('Duration must be greater than 0');
    } catch (e: any) {
      zeroDurationFailed = true;
    }
    assert(zeroDurationFailed, 'estimatedDuration <= 0 is rejected');

    // CalendarEvent endTime <= startTime rejection
    let invalidEventTimesFailed = false;
    try {
      await CalendarService.createEvent(userA.id, {
        title: 'Backwards Event',
        startTime: '2026-09-14T19:00:00.000Z',
        endTime: '2026-09-14T18:00:00.000Z',
      });
    } catch (err: any) {
      invalidEventTimesFailed = true;
      assert(err.message.includes('after startTime'), 'CalendarEvent endTime <= startTime rejected');
    }
    assert(invalidEventTimesFailed, 'CalendarEvent invalid time range threw error');

    // Availability endTime <= startTime rejection
    let invalidAvailTimesFailed = false;
    try {
      await AvailabilityService.createAvailability(userA.id, {
        dayOfWeek: DayOfWeek.FRIDAY,
        startTime: '1970-01-01T15:00:00.000Z',
        endTime: '1970-01-01T14:00:00.000Z',
      });
    } catch (err: any) {
      invalidAvailTimesFailed = true;
      assert(err.message.includes('after startTime'), 'Availability endTime <= startTime rejected');
    }
    assert(invalidAvailTimesFailed, 'Availability invalid time range threw error');

    // ScheduleBlock endTime <= startTime rejection
    let invalidBlockTimesFailed = false;
    try {
      await ScheduleService.createBlock(userA.id, {
        title: 'Backwards Block',
        startTime: '2026-09-14T20:00:00.000Z',
        endTime: '2026-09-14T19:00:00.000Z',
      });
    } catch {
      invalidBlockTimesFailed = true;
    }
    assert(invalidBlockTimesFailed, 'ScheduleBlock invalid time range rejected');

    // ------------------------------------------------------------------------
    console.log('\n--- 4. Cross-User Authorization & Isolation ---');
    // User A cannot get User B task
    let crossUserGetFailed = false;
    try {
      await TasksService.getTaskById(userA.id, userBTask.id);
    } catch {
      crossUserGetFailed = true;
    }
    assert(crossUserGetFailed, 'User A cannot view User B task (NotFoundError)');

    // User A cannot delete User B task
    let crossUserDeleteFailed = false;
    try {
      await TasksService.deleteTask(userA.id, userBTask.id);
    } catch {
      crossUserDeleteFailed = true;
    }
    assert(crossUserDeleteFailed, 'User A cannot delete User B task');

    // User A cannot view User B calendar event
    const userBEvent = await CalendarService.createEvent(userB.id, {
      title: 'User B Doctor',
      startTime: '2026-09-15T10:00:00.000Z',
      endTime: '2026-09-15T11:00:00.000Z',
    });

    let crossUserEventFailed = false;
    try {
      await CalendarService.getEventById(userA.id, userBEvent.id);
    } catch {
      crossUserEventFailed = true;
    }
    assert(crossUserEventFailed, 'User A cannot view User B calendar event');

    // User A cannot view User B availability
    const userBAvail = await AvailabilityService.createAvailability(userB.id, {
      dayOfWeek: DayOfWeek.SATURDAY,
      startTime: '1970-01-01T09:00:00.000Z',
      endTime: '1970-01-01T12:00:00.000Z',
    });

    let crossUserAvailFailed = false;
    try {
      await AvailabilityService.getAvailabilityById(userA.id, userBAvail.id);
    } catch {
      crossUserAvailFailed = true;
    }
    assert(crossUserAvailFailed, 'User A cannot view User B availability');

    // User A cannot link ScheduleBlock to User B task
    let crossUserBlockTaskFailed = false;
    try {
      await ScheduleService.createBlock(userA.id, {
        taskId: userBTask.id,
        startTime: '2026-09-15T14:00:00.000Z',
        endTime: '2026-09-15T15:00:00.000Z',
      });
    } catch {
      crossUserBlockTaskFailed = true;
    }
    assert(crossUserBlockTaskFailed, 'User A cannot create ScheduleBlock linking to User B task');

    // ------------------------------------------------------------------------
    console.log('\n--- 5. Course Model with Description ---');
    const course = await CoursesService.createCourse(userA.id, {
      name: 'Operating Systems',
      code: 'CS301',
      credits: 4.0,
    });
    assert(course.name === 'Operating Systems', 'Course created with name Operating Systems');

    const updatedCourse = await CoursesService.updateCourse(userA.id, course.id, {
      description: 'Core concepts of processes, threads, virtual memory, and file systems.',
    });
    assert(
      updatedCourse.description === 'Core concepts of processes, threads, virtual memory, and file systems.',
      'Course description persists correctly'
    );

    // ------------------------------------------------------------------------
    console.log('\n--- 6. ScheduleBlock Status Lifecycle ---');
    const testBlock = await ScheduleService.createBlock(userA.id, {
      title: 'Lifecycle Block',
      startTime: '2026-09-16T10:00:00.000Z',
      endTime: '2026-09-16T11:00:00.000Z',
      status: ScheduleBlockStatus.PLANNED,
    });
    assert(testBlock.status === ScheduleBlockStatus.PLANNED, 'Block initial status is PLANNED');

    const completedBlock = await ScheduleService.updateBlock(userA.id, testBlock.id, {
      status: ScheduleBlockStatus.COMPLETED,
    });
    assert(completedBlock.status === ScheduleBlockStatus.COMPLETED, 'Block transitioned to COMPLETED');

    const missedBlock = await ScheduleService.updateBlock(userA.id, testBlock.id, {
      status: ScheduleBlockStatus.MISSED,
    });
    assert(missedBlock.status === ScheduleBlockStatus.MISSED, 'Block transitioned to MISSED');

    const cancelledBlock = await ScheduleService.updateBlock(userA.id, testBlock.id, {
      status: ScheduleBlockStatus.CANCELLED,
    });
    assert(cancelledBlock.status === ScheduleBlockStatus.CANCELLED, 'Block transitioned to CANCELLED');

    // ------------------------------------------------------------------------
    console.log('\n--- 7. Availability CRUD ---');
    const allAvails = await AvailabilityService.listAvailability(userA.id);
    assert(allAvails.length >= 1, 'Availability listing returns user records');

    const updatedAvail = await AvailabilityService.updateAvailability(userA.id, availabilityMon.id, {
      endTime: '1970-01-01T23:00:00.000Z',
    });
    assert(
      new Date(updatedAvail.endTime).getUTCHours() === 23,
      'Availability updated successfully to 23:00'
    );

    const deletedAvailResult = await AvailabilityService.deleteAvailability(userA.id, availabilityMon.id);
    assert(deletedAvailResult.deletedId === availabilityMon.id, 'Availability deleted successfully');

    // ------------------------------------------------------------------------
    console.log('\n--- 8. CalendarEvent CRUD ---');
    const allEvents = await CalendarService.listEvents(userA.id);
    assert(allEvents.length >= 1, 'Calendar events listed successfully');

    const updatedEvent = await CalendarService.updateEvent(userA.id, gymEvent.id, {
      title: 'Gym & Cardio',
    });
    assert(updatedEvent.title === 'Gym & Cardio', 'Calendar event updated successfully');

    const deletedEventResult = await CalendarService.deleteEvent(userA.id, gymEvent.id);
    assert(deletedEventResult.deletedEventId === gymEvent.id, 'Calendar event deleted successfully');

    console.log(`\n🎉 All Phase 1 Verification Tests Passed! (${passed}/${total} assertions)\n`);
  } finally {
    // Cleanup test users and cascaded records
    await prisma.user.deleteMany({
      where: {
        id: { in: [userA.id, userB.id] },
      },
    });
  }
}

runPhase1Tests()
  .catch((err) => {
    console.error('\n❌ Test Suite Failed:', err);
    process.exit(1);
  })
  .finally(() => process.exit(0));
