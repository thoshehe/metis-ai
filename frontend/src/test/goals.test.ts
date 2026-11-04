import { describe, it, expect } from 'vitest';
import { evaluateGoals, selectGoalsData } from '../data/goals';
import { goalsFixture, GoalPrimitive } from '../mocks/goals';

describe('Goals Workload Evaluation Engine (evaluateGoals)', () => {
  const nowIso = '2024-10-24T14:30:00-07:00';
  const capacityMinutes = 1200; // 20 hours / week
  const atRiskRatio = 0.75;

  it('correctly evaluates all 3 fixture goals in strict priority order', () => {
    const evaluated = evaluateGoals(goalsFixture.goals, nowIso, capacityMinutes, atRiskRatio);

    expect(evaluated).toHaveLength(3);

    // Goal 1: "Publish the evaluation paper"
    // Total 3600m, done 1440m -> remaining 2160m
    // Due 2024-12-13 (50 days -> 7.14 weeks)
    // Needed: 2160 / 7.14 = ~302.4m/wk (~5h/wk)
    // Room: 1200m (20h)
    // Verdict: 302.4 / 1200 = 0.25 <= 0.75 -> "realistic"
    const goal1 = evaluated[0];
    expect(goal1.id).toBe('goal-1');
    expect(goal1.title).toBe('Publish the evaluation paper');
    expect(goal1.progressPercent).toBe(40); // 1440 / 3600 = 40%
    expect(goal1.dueDisplay).toBe('Due Dec 13');
    expect(goal1.verdict).toBe('realistic');
    expect(goal1.verdictLabel).toBe('Realistic');
    expect(goal1.verdictMark).toBe('dot');
    expect(goal1.reasonLine).toBe('Needs 5h 02m a week; you have room for 20h.');

    // Goal 2: "Ship Metis v1 beta"
    // Total 4800m, done 1200m -> remaining 3600m
    // Due 2024-11-29 (36 days -> 5.14 weeks)
    // Needed: 3600 / 5.14 = 700m/wk (11h 40m/wk)
    // Room: 1200 - 302.4 = 897.6m -> 898m (14h 58m)
    // Verdict: 700 / 897.6 = 0.78 > 0.75 -> "at-risk"
    const goal2 = evaluated[1];
    expect(goal2.id).toBe('goal-2');
    expect(goal2.title).toBe('Ship Metis v1 beta');
    expect(goal2.progressPercent).toBe(25); // 1200 / 4800 = 25%
    expect(goal2.dueDisplay).toBe('Due Nov 29');
    expect(goal2.verdict).toBe('at-risk');
    expect(goal2.verdictLabel).toBe('At risk');
    expect(goal2.verdictMark).toBe('triangle');
    expect(goal2.reasonLine).toBe('Needs 11h 40m a week; you have room for 14h 58m.');

    // Goal 3: "Learn Rust basics"
    // Total 1440m, done 144m -> remaining 1296m
    // Due 2024-11-08 (15 days -> 2.14 weeks)
    // Needed: 1296 / 2.14 = ~604.8m/wk -> 605m (10h 05m/wk)
    // Room: 897.6 - 700 = 197.6m -> 198m (3h 18m)
    // Verdict: needed (604.8m) > room (197.6m) -> "not-realistic"
    const goal3 = evaluated[2];
    expect(goal3.id).toBe('goal-3');
    expect(goal3.title).toBe('Learn Rust basics');
    expect(goal3.progressPercent).toBe(10); // 144 / 1440 = 10%
    expect(goal3.dueDisplay).toBe('Due Nov 8');
    expect(goal3.verdict).toBe('not-realistic');
    expect(goal3.verdictLabel).toBe('Not realistic as set');
    expect(goal3.verdictMark).toBe('hatch');
    expect(goal3.reasonLine).toBe('Needs 10h 05m a week; you have room for 3h 18m.');
  });

  it('correctly handles boundary conditions at atRiskRatio (0.75)', () => {
    // 7 days away -> 1 week left. Capacity = 1000m.
    // Goal A needs 750m. 750 / 1000 = 0.75 -> realistic (not strictly greater than 0.75)
    const goalBoundaryRealistic: GoalPrimitive = {
      id: 'g-boundary-1',
      title: 'Boundary Realistic',
      totalEffortMinutes: 1000,
      doneMinutes: 250, // 750m left
      dueIso: '2024-10-31T17:00:00-07:00', // 7 days away
    };

    const res1 = evaluateGoals([goalBoundaryRealistic], nowIso, 1000, 0.75);
    expect(res1[0].verdict).toBe('realistic');

    // Goal B needs 751m. 751 / 1000 = 0.751 > 0.75 -> at-risk
    const goalBoundaryAtRisk: GoalPrimitive = {
      id: 'g-boundary-2',
      title: 'Boundary At Risk',
      totalEffortMinutes: 1000,
      doneMinutes: 249, // 751m left
      dueIso: '2024-10-31T17:00:00-07:00', // 7 days away
    };

    const res2 = evaluateGoals([goalBoundaryAtRisk], nowIso, 1000, 0.75);
    expect(res2[0].verdict).toBe('at-risk');
  });

  it('evaluates goals with no time left (weeksLeft <= 0) as not-realistic', () => {
    // Due date in the past
    const pastGoal: GoalPrimitive = {
      id: 'g-past',
      title: 'Past Due Goal',
      totalEffortMinutes: 600,
      doneMinutes: 100,
      dueIso: '2024-10-20T17:00:00-07:00', // Past
    };

    const resPast = evaluateGoals([pastGoal], nowIso, 1200, 0.75);
    expect(resPast[0].verdict).toBe('not-realistic');
    expect(resPast[0].verdictLabel).toBe('Not realistic as set');
    expect(resPast[0].reasonLine).toBe('Due date has passed; no room remaining.');

    // Due date today (0 days difference)
    const todayGoal: GoalPrimitive = {
      id: 'g-today',
      title: 'Today Due Goal',
      totalEffortMinutes: 600,
      doneMinutes: 100,
      dueIso: '2024-10-24T12:00:00-07:00',
    };

    const resToday = evaluateGoals([todayGoal], nowIso, 1200, 0.75);
    expect(resToday[0].verdict).toBe('not-realistic');
  });

  it('evaluates goal as not-realistic when higher-priority goals consume all available capacity', () => {
    // Goal 1 consumes 1200m (all of capacity)
    const goal1: GoalPrimitive = {
      id: 'g-huge',
      title: 'Huge Priority Goal',
      totalEffortMinutes: 1200,
      doneMinutes: 0,
      dueIso: '2024-10-31T17:00:00-07:00', // 1 week left, needs 1200m
    };

    // Goal 2 has 0 room left
    const goal2: GoalPrimitive = {
      id: 'g-blocked',
      title: 'Blocked Goal',
      totalEffortMinutes: 120,
      doneMinutes: 0,
      dueIso: '2024-10-31T17:00:00-07:00', // 1 week left, needs 120m
    };

    const res = evaluateGoals([goal1, goal2], nowIso, 1200, 0.75);
    expect(res[0].verdict).toBe('at-risk'); // 1200 / 1200 = 1.0 > 0.75
    expect(res[1].room).toBe(0);
    expect(res[1].verdict).toBe('not-realistic');
  });

  it('correctly constructs selectGoalsData dashboard model', () => {
    const data = selectGoalsData(goalsFixture);
    expect(data.header.title).toBe('Goals');
    expect(data.header.subtitle).toBe('Metis checks each goal against your real capacity.');
    expect(data.goals).toHaveLength(3);
  });
});

