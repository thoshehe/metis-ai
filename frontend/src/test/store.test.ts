import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePlanStore, planStoreActions, getPlanStoreSnapshot } from '../data/store';

describe('Shared In-Memory Plan Store', () => {
  beforeEach(() => {
    planStoreActions.resetStore();
  });

  it('correctly initializes state seeded from mock fixtures', () => {
    const snapshot = getPlanStoreSnapshot();

    expect(snapshot.tasks).toHaveLength(3);
    expect(snapshot.tasks[0].id).toBe('task-482');
    expect(snapshot.tasks[0].status).toBe('in_progress');
    expect(snapshot.tasks[1].id).toBe('task-483');
    expect(snapshot.tasks[1].status).toBe('scheduled');
    expect(snapshot.suggestionAccepted).toBe(false);
    expect(snapshot.suggestionDismissed).toBe(false);
  });

  it('synchronizes mutations across multiple consumers', () => {
    // Consumer 1 and Consumer 2 subscribe to the same store
    const { result: consumerA } = renderHook(() => usePlanStore());
    const { result: consumerB } = renderHook(() => usePlanStore());

    expect(consumerA.current[0].suggestionAccepted).toBe(false);
    expect(consumerB.current[0].suggestionAccepted).toBe(false);

    // Consumer A triggers acceptMove()
    act(() => {
      consumerA.current[1].acceptMove();
    });

    // Both Consumer A and Consumer B reflect the update immediately
    expect(consumerA.current[0].suggestionAccepted).toBe(true);
    expect(consumerB.current[0].suggestionAccepted).toBe(true);

    const task483InB = consumerB.current[0].tasks.find((t) => t.id === 'task-483');
    expect(task483InB?.startIso).toBe('2024-10-25T09:30:00-07:00');
    expect(task483InB?.pushesPastTarget).toBe(false);
  });

  it('updates task completion, extra done minutes, and next task promotion across consumers', () => {
    const { result: consumerA } = renderHook(() => usePlanStore());
    const { result: consumerB } = renderHook(() => usePlanStore());

    // Mark sprint task-482 complete via Consumer B
    act(() => {
      consumerB.current[1].markComplete('task-482');
    });

    // Consumer A sees task-482 completed and task-483 promoted to in_progress
    const sprintInA = consumerA.current[0].tasks.find((t) => t.id === 'task-482');
    expect(sprintInA?.status).toBe('completed');
    expect(sprintInA?.doneMinutes).toBe(270);

    const modelReviewInA = consumerA.current[0].tasks.find((t) => t.id === 'task-483');
    expect(modelReviewInA?.status).toBe('in_progress');

    // 86 minutes extra completed (270 planned - 184 done)
    expect(consumerA.current[0].completedTasksExtraMinutes).toBe(86);
  });

  it('allows dismissing suggestion across consumers', () => {
    const { result: consumerA } = renderHook(() => usePlanStore());
    const { result: consumerB } = renderHook(() => usePlanStore());

    act(() => {
      consumerA.current[1].dismissSuggestion();
    });

    expect(consumerA.current[0].suggestionDismissed).toBe(true);
    expect(consumerB.current[0].suggestionDismissed).toBe(true);
  });
});

