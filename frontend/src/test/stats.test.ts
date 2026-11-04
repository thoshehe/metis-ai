import { describe, it, expect } from 'vitest';
import { layoutDayBar, selectStatsData } from '../data/stats';
import { statsFixture } from '../mocks/stats';

describe('Stats Screen Calculations & Layout Helper', () => {
  it('calculates correct day bar segment percentages via layoutDayBar', () => {
    // 1. Tuesday: Exactly 360m on 360m target (scale 480m)
    const tue = layoutDayBar(360, 0, 360, 480);
    expect(tue.solidPercent).toBe(75);
    expect(tue.overagePercent).toBe(0);
    expect(tue.scheduledPercent).toBe(0);
    expect(tue.targetLinePercent).toBe(75);

    // 2. Monday: 390m (30m over 360m target)
    const mon = layoutDayBar(390, 0, 360, 480);
    expect(mon.solidPercent).toBe(75);
    expect(mon.overagePercent).toBe(6.25); // (30 / 480) * 100 = 6.25%
    expect(mon.scheduledPercent).toBe(0);

    // 3. Wednesday: 450m (90m over 360m target)
    const wed = layoutDayBar(450, 0, 360, 480);
    expect(wed.solidPercent).toBe(75);
    expect(wed.overagePercent).toBe(18.75); // (90 / 480) * 100 = 18.75%
    expect(wed.scheduledPercent).toBe(0);

    // 4. Thursday: 252m actual + 191m scheduled
    const thu = layoutDayBar(252, 191, 360, 480);
    expect(thu.solidPercent).toBe(52.5); // (252 / 480) * 100 = 52.5%
    expect(thu.overagePercent).toBe(0);
    expect(thu.scheduledPercent).toBe(39.79); // (191 / 480) * 100 = 39.79%

    // 5. Friday: 0m actual + 285m scheduled baseline
    const fri = layoutDayBar(0, 285, 360, 480);
    expect(fri.solidPercent).toBe(0);
    expect(fri.overagePercent).toBe(0);
    expect(fri.scheduledPercent).toBe(59.38); // (285 / 480) * 100 = 59.38%

    // 6. Rest day: 0m actual + 0m scheduled
    const rest = layoutDayBar(0, 0, 360, 480);
    expect(rest.solidPercent).toBe(0);
    expect(rest.overagePercent).toBe(0);
    expect(rest.scheduledPercent).toBe(0);
  });

  it('correctly selects and derives stats dashboard models', () => {
    // Initial Thursday actual 252m (4h 12m), scheduled 191m (3h 11m), Friday scheduled 285m (4h 45m)
    const data = selectStatsData(statsFixture, 252, 191, 285);

    // 1. Header
    expect(data.header.title).toBe('Stats');
    expect(data.header.subtitle).toBe('October so far');

    // 2. Inverted Card (8% derived from 1.08)
    expect(data.invertedCard.headline).toBe('Your tasks run about 8% longer than you estimate.');
    expect(data.invertedCard.evidenceText).toBe('High evidence · 26 tasks');
    expect(data.invertedCard.linkHref).toBe('/learned');

    // 3. Three Stat Cards
    expect(data.statCards).toHaveLength(3);
    expect(data.statCards[0].title).toBe('Focus time');
    expect(data.statCards[0].valueDisplay).toBe('98h');
    expect(data.statCards[0].metaDisplay).toContain('75%');
    expect(data.statCards[0].definition).toBe('Total focus time logged against your monthly goal');

    expect(data.statCards[1].title).toBe('Completion');
    expect(data.statCards[1].valueDisplay).toBe('28 of 31');
    expect(data.statCards[1].metaDisplay).toBe('planned blocks = 90%');
    expect(data.statCards[1].definition).toBe('Planned blocks completed without cancellation');

    expect(data.statCards[2].title).toBe('On-time starts');
    expect(data.statCards[2].valueDisplay).toBe('23 of 28');
    expect(data.statCards[2].metaDisplay).toBe('= 82%');
    expect(data.statCards[2].definition).toBe('Started within 15 minutes of plan');

    // 4. This Week (Oct 21–27)
    expect(data.thisWeek.days).toHaveLength(7);
    expect(data.thisWeek.totalLoggedDisplay).toBe('24h 12m'); // Mon 390 + Tue 360 + Wed 450 + Thu 252 = 1452m
    expect(data.thisWeek.caption).toBe('You went over your 6h target on 2 of 3 finished days.');

    const thuRow = data.thisWeek.days.find((d) => d.dayKey === 'thu');
    expect(thuRow?.isToday).toBe(true);
    expect(thuRow?.primaryMetricText).toBe('4h 12m logged');
    expect(thuRow?.secondaryMetricText).toBe('3h 11m planned');

    // 5. When You Finish Work
    expect(data.whenYouFinish.rows).toHaveLength(3);
    expect(data.whenYouFinish.rows[0].label).toBe('Morning');
    expect(data.whenYouFinish.rows[0].ratioDisplay).toBe('14 of 15');
    expect(data.whenYouFinish.rows[0].isLowData).toBe(false);

    expect(data.whenYouFinish.rows[1].label).toBe('Afternoon');
    expect(data.whenYouFinish.rows[1].ratioDisplay).toBe('10 of 11');
    expect(data.whenYouFinish.rows[1].isLowData).toBe(false);

    expect(data.whenYouFinish.rows[2].label).toBe('Evening');
    expect(data.whenYouFinish.rows[2].ratioDisplay).toBe('4 of 5');
    expect(data.whenYouFinish.rows[2].isLowData).toBe(true); // 5 planned < 6 minBlocksForEvidence
  });

  it('dynamically adapts Friday scheduled metrics when Model Review is moved to Friday', () => {
    // When moved: Friday scheduled increases from 285m to 390m (6h 30m)
    const data = selectStatsData(statsFixture, 252, 86, 390);

    const friRow = data.thisWeek.days.find((d) => d.dayKey === 'fri');
    expect(friRow?.primaryMetricText).toBe('6h 30m planned');
    expect(friRow?.secondaryMetricText).toBe('+30m overage');
    expect(friRow?.barLayout.scheduledPercent).toBe(81.25); // (390 / 480) * 100 = 81.25%
  });
});
