import { describe, it, expect } from 'vitest';
import { homeFixture } from '../mocks/home';
import { selectHomeData } from '../data/home';

describe('Home Data Selectors', () => {
  it('correctly derives home screen numbers from raw primitive fixtures', () => {
    const data = selectHomeData(homeFixture, homeFixture.tasks, false, false);

    // 1. User & Header
    expect(data.user.greetingFull).toBe('Good afternoon, Alex');
    expect(data.tasksLeftText).toBe('2 tasks left today.');

    // 2. At-risk banner with 1h 23m overage
    expect(data.isAtRisk).toBe(true);
    expect(data.bannerText).toBe("Today's plan runs 1h 23m past your 6h focus target.");

    // 3. Now task (#482 AI Research Sprint)
    expect(data.currentTask).not.toBeNull();
    expect(data.currentTask?.title).toBe('AI Research Sprint');
    expect(data.currentTask?.ticketDisplay).toBe('#482 · Metis Core');
    expect(data.currentTask?.plannedFormatted).toBe('4h 30m');
    expect(data.currentTask?.doneFormatted).toBe('3h 04m');
    expect(data.currentTask?.leftFormatted).toBe('1h 26m');
    expect(data.currentTask?.progressPercent).toBe(68);

    // 4. Today / Week / Month focus
    expect(data.todayFocus.doneFormatted).toBe('4h 12m');
    expect(data.todayFocus.targetFormatted).toBe('6h');
    expect(data.todayFocus.summaryText).toBe('4h 12m of 6h focus target');
    expect(data.todayFocus.percent).toBe(70);

    expect(data.weekFocus.ratioFormatted).toBe('24h 12m / 30h');
    expect(data.weekFocus.percent).toBe(81);

    expect(data.monthFocus.ratioFormatted).toBe('98h / 130h');
    expect(data.monthFocus.percent).toBe(75);

    // 5. Plan Rows
    expect(data.planRows).toHaveLength(3);
    expect(data.planRows[0].title).toBe('AI Research Sprint');
    expect(data.planRows[0].statusDot).toBe('current');
    expect(data.planRows[0].timeDisplay).toBe('now, 1h 26m left');

    expect(data.planRows[1].title).toBe('Model Review');
    expect(data.planRows[1].statusDot).toBe('risk');
    expect(data.planRows[1].pushesPastTarget).toBe(true);
    expect(data.planRows[1].timeDisplay).toBe('4:00 PM · 1h 45m');

    expect(data.planRows[2].title).toBe('Stakeholder Update');
    expect(data.planRows[2].statusDot).toBe('scheduled');
    expect(data.planRows[2].timeDisplay).toBe('Fri 10:00 AM · 45m');

    // 6. Suggested Action (dynamically derived copy)
    expect(data.suggestedAction).not.toBeNull();
    expect(data.suggestedAction?.title).toBe('Move Model Review to Fri, Oct 25, 10:45 AM.');
    expect(data.suggestedAction?.description).toBe('Brings today to 5h 38m, and tomorrow stays under target.');
  });

  it('derives suggestion copy with overage when tomorrow would exceed daily target', () => {
    // Tomorrow already has 285m planned; adding 105m brings tomorrow to 390m (30m over 360m target)
    const customTasks = [
      ...homeFixture.tasks,
      {
        id: 'task-extra-tomorrow',
        ticketId: '999',
        title: 'Extra Tomorrow Work',
        project: 'Metis Core',
        status: 'scheduled' as const,
        startIso: '2024-10-25T13:00:00-07:00',
        endIso: '2024-10-25T17:00:00-07:00',
        plannedMinutes: 240, // 45m initial + 240m = 285m; + 105m = 390m
        doneMinutes: 0,
      },
    ];

    const data = selectHomeData(homeFixture, customTasks, false, false);
    expect(data.suggestedAction?.description).toBe('Brings today to 5h 38m, but tomorrow would run 30m over.');
  });

  it('updates banner to "Today fits your plan: 5h 38m of 6h target." and clears suggestion when accepted', () => {
    // When suggestion is accepted
    const data = selectHomeData(homeFixture, homeFixture.tasks, false, true);

    expect(data.isAtRisk).toBe(false);
    expect(data.bannerText).toBe('Today fits your plan: 5h 38m of 6h target.');
    expect(data.suggestedAction).toBeNull();
  });

  it('removes suggestion card when dismissed', () => {
    const data = selectHomeData(homeFixture, homeFixture.tasks, true, false);

    expect(data.suggestedAction).toBeNull();
    expect(data.isAtRisk).toBe(true);
  });
});

