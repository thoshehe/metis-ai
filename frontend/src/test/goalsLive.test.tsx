import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGoalsData } from '../data/goals';
import { api } from '../lib/api';

function mount(account: string | null = 'first') {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  const setAccount = (id: string | null) => client.setQueryData(['auth', 'me'],
    id ? { id, timezone: 'Asia/Kolkata' } : null);
  setAccount(account);
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { ...renderHook(useGoalsData, { wrapper }), setAccount };
}

const goal = {
  id: 'exam', title: 'Exam revision', userId: 'first', targetDate: '2027-01-01T23:00:00Z',
  feasibilityStatus: 'FEASIBLE',
  tasks: [
    { status: 'COMPLETED', estimatedDurationMinutes: 40 },
    { status: 'PENDING', estimatedDurationMinutes: 90 },
  ],
};

describe('authenticated Goals directory', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_METIS_PREVIEW', 'false');
    window.history.replaceState({}, '', '/goals?state=empty');
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('maps the authenticated list, account timezone and estimated work', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue([goal]);
    const { result } = mount();
    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(result.current.data?.goals[0]).toMatchObject({
      title: 'Exam revision', dueDisplay: 'Due Jan 2, 2027', progressLabel: '1 of 2 tasks completed',
      progressPercent: 50, reasonLine: '2h 10m estimated work', verdictLabel: 'Capacity not assessed',
    });
    expect(get.mock.calls).toEqual([['/goals']]);
  });

  it('does not count missing estimates as a measured total', async () => {
    vi.spyOn(api, 'get').mockResolvedValue([{ ...goal, tasks: [...goal.tasks, { status: 'PENDING' }] }]);
    const { result } = mount();
    await waitFor(() => expect(result.current.data?.goals[0].reasonLine).toBe('Estimated work unavailable'));
  });

  it('clears displayed rows during an account switch, including while the next list is pending', async () => {
    let finish!: (rows: unknown[]) => void;
    vi.spyOn(api, 'get').mockResolvedValueOnce([goal])
      .mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    const { result, setAccount } = mount();
    await waitFor(() => expect(result.current.status).toBe('success'));
    act(() => { setAccount('second'); });
    await waitFor(() => expect(result.current.status).toBe('loading'));
    expect(result.current.data).toBeUndefined();
    finish([]);
    await waitFor(() => expect(result.current.status).toBe('empty'));
  });

  it.each([
    ['network failure', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['wrong owner', () => Promise.resolve([{ ...goal, userId: 'other' }])],
    ['malformed list', () => Promise.resolve({})],
  ] as const)('shows an error without cached or preview rows for %s', async (_, response) => {
    vi.spyOn(api, 'get').mockImplementation(response);
    const { result } = mount();
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.data).toBeUndefined();
  });

  it('requires authentication in production even with preview and simulation flags set', () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_METIS_PREVIEW', 'true');
    const get = vi.spyOn(api, 'get');
    const { result } = mount(null);
    expect(result.current.status).toBe('error');
    expect(result.current.data).toBeUndefined();
    expect(get).not.toHaveBeenCalled();
  });
});
