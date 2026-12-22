import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  states: [] as unknown[], index: 0, effect: undefined as undefined | (() => () => void),
  start: vi.fn(), subscribe: vi.fn(), unsubscribe: vi.fn(),
}));
vi.mock('react', () => ({
  useState: (initial?: unknown) => {
    const i = h.index++;
    // PLAN PERF1 (Rabah, Dec 18): a start value may be a function, as in React (useActiveGym's kept read).
    if (!(i in h.states)) h.states[i] = typeof initial === 'function' ? (initial as () => unknown)() : initial;
    return [h.states[i], (value: unknown) => { h.states[i] = typeof value === 'function' ? (value as (old: unknown) => unknown)(h.states[i]) : value; }];
  },
  useEffect: (effect: () => () => void) => { h.effect = effect; },
}));
vi.mock('dexie', () => ({ liveQuery: (_query: () => unknown) => ({ subscribe: h.subscribe }) }));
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

const render = () => { h.index = 0; return useActiveGym(); };
const flush = async () => { await Promise.resolve(); await Promise.resolve(); };
let listeners: Map<string, EventListener>;

beforeEach(() => {
  vi.useFakeTimers();
  h.states = []; h.index = 0; h.effect = undefined;
  h.start.mockReset(); h.subscribe.mockReset(); h.unsubscribe.mockReset();
  h.subscribe.mockReturnValue({ unsubscribe: h.unsubscribe });
  listeners = new Map();
  vi.stubGlobal('document', {
    visibilityState: 'visible',
    addEventListener: (type: string, fn: EventListener) => listeners.set(type, fn),
    removeEventListener: (type: string, fn: EventListener) => { if (listeners.get(type) === fn) listeners.delete(type); },
  });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('useActiveGym', () => {
  it('publishes the initial and live gyms, ignores empty updates, and unsubscribes', async () => {
    const first = { id: 'home' }, second = { id: 'hotel' };
    h.start.mockResolvedValue(first);
    expect(render()).toBeUndefined();
    const cleanup = h.effect!();
    await flush();
    expect(render()).toEqual(first);
    const observer = h.subscribe.mock.calls[0]![0];
    observer.next(undefined);
    expect(render()).toEqual(first);
    observer.next(second);
    expect(render()).toEqual(second);
    cleanup();
    expect(h.unsubscribe).toHaveBeenCalledOnce();
    expect(listeners.size).toBe(0);
    observer.next(first);
    expect(render()).toEqual(second);
  });

  it('retries failed startup with exponential delay, stopping after four retries', async () => {
    h.start.mockRejectedValue(new Error('storage unavailable'));
    for (let attempt = 0; attempt <= 4; attempt++) {
      render();
      const cleanup = h.effect!();
      await flush();
      expect(h.start).toHaveBeenCalledTimes(attempt + 1);
      if (attempt < 4) {
        vi.advanceTimersByTime(1000 * 2 ** attempt - 1);
        expect(h.states[1]).toBe(attempt);
        vi.advanceTimersByTime(1);
        expect(h.states[1]).toBe(attempt + 1);
      } else {
        vi.advanceTimersByTime(30000);
        expect(h.states[1]).toBe(4);
      }
      cleanup();
    }
  });

  it('retries when visible after a failure and cancels pending retry on cleanup', async () => {
    h.start.mockRejectedValue(new Error('blocked'));
    render();
    const cleanup = h.effect!();
    await flush();
    listeners.get('visibilitychange')!(new Event('visibilitychange'));
    expect(h.states[1]).toBe(1);
    cleanup();
    vi.advanceTimersByTime(1000);
    expect(h.states[1]).toBe(1);
  });

  it('does not subscribe or publish if startup resolves after unmount', async () => {
    let resolve!: (value: unknown) => void;
    h.start.mockReturnValue(new Promise((r) => { resolve = r; }));
    render();
    const cleanup = h.effect!();
    cleanup();
    resolve({ id: 'late' });
    await flush();
    expect(render()).toBeUndefined();
    expect(h.subscribe).not.toHaveBeenCalled();
  });
});
