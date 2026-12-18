import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  states: [] as unknown[], index: 0, effect: undefined as undefined | (() => () => void),
  start: vi.fn(), subscribe: vi.fn(), unsubscribe: vi.fn(),
}));
vi.mock('react', () => ({
  useState: (initial?: unknown) => {
    const i = h.index++;
    // PLAN PERF1 (Rabah, Dec 18): a start value may be a function, as in React (useActiveGym's kept read).
    if (!(i in h.states)) h.states[i] = typeof initial === 'function' ? (initial as () => unknown)() : initial;
    return [h.states[i], (value: unknown) => {
      h.states[i] = typeof value === 'function' ? (value as (old: unknown) => unknown)(h.states[i]) : value;
    }];
  },
  useEffect: (effect: () => () => void) => { h.effect = effect; },
}));
vi.mock('dexie', () => ({ liveQuery: () => ({ subscribe: h.subscribe }) }));
vi.mock('../bootstrap', () => ({ startDb: h.start, getActiveGym: vi.fn() }));
// PLAN PERF1 (Rabah, Dec 18): useActiveGym reads through db/warmLive.ts now; this stand-in passes straight to the mocked live read.
vi.mock('../warmLive', async () => {
  const { liveQuery } = await import('dexie');
  return {
    warmStart: () => null,
    attachWarm: (_warm: unknown, query: () => Promise<unknown>, on: (s: { data: unknown; ready: boolean; error: unknown }) => void) => {
      const sub = liveQuery(query).subscribe({ next: (data: unknown) => on({ data, ready: true, error: null }), error: (error: unknown) => on({ data: undefined, ready: true, error }) });
      return () => sub.unsubscribe();
    },
  };
});
import { useActiveGym } from '../useActiveGym';

const home = { id: 'home', name: 'Home', equipment: [] };
const hotel = { id: 'hotel', name: 'Hotel', equipment: ['dumbbells'] };
const render = () => { h.index = 0; return useActiveGym(); };
const flush = async () => { await Promise.resolve(); await Promise.resolve(); };
let visible: EventListener;

beforeEach(() => {
  h.states = []; h.index = 0; h.effect = undefined;
  h.start.mockReset().mockResolvedValue(home);
  h.subscribe.mockReset().mockReturnValue({ unsubscribe: h.unsubscribe });
  h.unsubscribe.mockReset();
  vi.stubGlobal('document', {
    visibilityState: 'visible',
    addEventListener: (_type: string, listener: EventListener) => { visible = listener; },
    removeEventListener: () => {},
  });
});
afterEach(() => vi.unstubAllGlobals());

// audit-audit-theme-empty-and-error-states-20261201.md finding 1; SPEC 0, 3, 7.2:
// a gym whose current identity cannot be read must not drive equipment choices.
// Fixed in fix-bugs-1211b (useActiveGym.ts: the error handler withdraws the gym).
it('withdraws the last gym after its live read fails', async () => {
  render();
  const cleanup = h.effect!();
  await flush();
  expect(render()).toEqual(home);
  h.subscribe.mock.calls[0]![0].error(new Error('gym read failed'));
  expect(render()).toBeUndefined();
  cleanup();
});

// audit-audit-theme-empty-and-error-states-20261201.md finding 1; SPEC 3 and 7.2:
// foreground recovery must obtain the newly active gym and its equipment.
// Fixed in fix-bugs-1211b (the failed live read clears its subscription, so the foreground retry runs).
it('restarts a failed live read on foreground and obtains the switched gym', async () => {
  render();
  const cleanup = h.effect!();
  await flush();
  h.subscribe.mock.calls[0]![0].error(new Error('gym read failed'));
  h.start.mockResolvedValue(hotel);
  const previousAttempt = h.states[1];
  visible(new Event('visibilitychange'));
  expect(h.states[1]).not.toBe(previousAttempt);
  cleanup();
  render();
  const cleanupRetry = h.effect!();
  await flush();
  expect(render()).toEqual(hotel);
  expect(h.subscribe).toHaveBeenCalledTimes(2);
  cleanupRetry();
});
