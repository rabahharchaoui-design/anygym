// Issue 17: a failed saved-plan read leaves the registry empty, so the schedule read has no plan
// (resolved is null). Today then falls back to Day 1 and Plan shows no "Next". Try again fills the
// registry in memory and does not write, so the 30s clock must not be what refreshes the schedule.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AnyGymDB as AnyGymDatabase } from '../../db/schema';

type Effect = { deps: readonly unknown[]; clean?: () => void };
type StoreBox = { snap: unknown; unsub: () => void };
type View = {
  ready: boolean;
  error: unknown;
  data?: { resolved: { dayIndex: number | null } | null } | null;
};

const h = vi.hoisted(() => {
  const slots: unknown[] = [];
  const filled = new Set<number>();
  const effects: Effect[] = [];
  const stores: Array<StoreBox | undefined> = [];
  const unsubs: Array<() => void> = [];
  let pending: { fn: () => void | (() => void); deps: readonly unknown[] }[] = [];
  let at = 0;
  let rendering = false;
  let queued = false;
  let current: View | undefined;
  let draw: () => void = () => {};

  function schedule() {
    if (rendering) {
      queued = true;
      return;
    }
    if (queued) return;
    queued = true;
    queueMicrotask(flush);
  }
  function flush() {
    if (rendering) {
      queued = true;
      return;
    }
    rendering = true;
    queued = false;
    try {
      draw();
    } finally {
      rendering = false;
    }
    if (queued) queueMicrotask(flush);
  }
  function runEffects() {
    for (let i = 0; i < pending.length; i++) {
      const next = pending[i];
      if (!next) continue;
      const prev = effects[i];
      const same = !!prev && prev.deps.length === next.deps.length && next.deps.every((d, j) => Object.is(d, prev.deps[j]));
      if (same) continue;
      prev?.clean?.();
      const clean = next.fn();
      effects[i] = { deps: next.deps, clean: typeof clean === 'function' ? clean : undefined };
    }
  }

  return {
    now: new Date(2026, 10, 10, 12).getTime(),
    reads: [] as number[],
    db: null as AnyGymDatabase | null,
    get current() {
      return current;
    },
    setDraw(fn: () => void) {
      draw = fn;
    },
    flush,
    reset() {
      for (const e of effects) e?.clean?.();
      for (const u of unsubs) u();
      effects.length = 0;
      unsubs.length = 0;
      stores.length = 0;
      slots.length = 0;
      filled.clear();
      this.reads.length = 0;
      current = undefined;
      queued = false;
    },
    begin() {
      at = 0;
      pending = [];
    },
    end() {
      runEffects();
    },
    show(v: View) {
      current = v;
    },
    react: {
      useState<T>(init: T | (() => T)): [T, (v: T | ((p: T) => T)) => void] {
        const i = at++;
        if (!filled.has(i)) {
          slots[i] = typeof init === 'function' ? (init as () => T)() : init;
          filled.add(i);
        }
        const set = (v: T | ((p: T) => T)) => {
          const prev = slots[i] as T;
          const next = typeof v === 'function' ? (v as (p: T) => T)(prev) : v;
          if (Object.is(next, prev)) return;
          slots[i] = next;
          schedule();
        };
        return [slots[i] as T, set];
      },
      useEffect(fn: () => void | (() => void), deps: readonly unknown[] = []) {
        pending[at++] = { fn, deps };
      },
      useCallback<T>(fn: T) {
        at++;
        return fn;
      },
      useSyncExternalStore(subscribe: (l: () => void) => () => void, get: () => unknown) {
        const i = at++;
        let box = stores[i];
        if (!box) {
          box = { snap: get(), unsub: () => {} };
          const mine = box;
          mine.unsub = subscribe(() => {
            const snap = get();
            if (Object.is(snap, mine.snap)) return;
            mine.snap = snap;
            schedule();
          });
          stores[i] = box;
          unsubs.push(box.unsub);
        }
        box.snap = get();
        return box.snap;
      },
    },
  };
});

vi.mock('react', () => h.react);
vi.mock('../useNow', () => ({ useNow: () => h.now }));
vi.mock('../../db/schedule', async () => {
  const actual = await vi.importActual<typeof import('../../db/schedule')>('../../db/schedule');
  return {
    ...actual,
    readSchedule: (now?: number, db?: AnyGymDatabase) => {
      h.reads.push(now ?? -1);
      const target = db ?? h.db;
      if (!target) return Promise.reject(new Error('schedule test has no database'));
      return actual.readSchedule(now, target);
    },
  };
});

const { AnyGymDB } = await import('../../db/schema');
const { ensureFirstGym } = await import('../../db/bootstrap');
const { loadPlanRegistry, registryStatus, retryPlanRegistry } = await import('../../db/planRegistry');
const { planById } = await import('../../data/plans');
const { readSchedule } = await import('../../db/schedule');
const { useSchedule } = await import('../useSchedule');

const planId = 'mine-issue-17-rotation';
const exercises = ['dumbbell-bench-press', 'cable-seated-close-grip-row', 'barbell-back-squat'];
const load = { kind: 'dumbbell_each' as const, unit: 'lb' as const, total: 10 };

function draw() {
  h.begin();
  h.show(useSchedule(true));
  h.end();
}
h.setDraw(draw);

let db: AnyGymDatabase;
afterEach(async () => {
  h.reset();
  vi.restoreAllMocks();
  db.close();
  await db.delete();
});

describe('Try again after the plan registry failed (issue 17)', () => {
  it('reads the next day again as soon as the registry is ready, without the 30s clock', async () => {
    db = new AnyGymDB(`issue-17-schedule-${Math.random()}`);
    h.db = db;
    await db.open();
    await ensureFirstGym(db);
    await db.profile.add({ id: 'me', defaultUnit: 'lb', createdAt: 1, intake: { scheduleStyle: 'flexible' } });
    await db.plans.add({
      id: planId,
      name: 'Test rotation',
      source: 'generated',
      createdAt: h.now,
      definition: {
        id: planId,
        name: 'Test rotation',
        daysPerWeek: 3,
        progressionMode: 'double',
        days: exercises.map((id, i) => ({ n: i + 1, name: `Day ${i + 1}`, blocks: [{ type: 'single', id, exercise: id, sets: 3, reps: [8, 12], restSec: 120 }] })),
      },
    });
    await db.planState.put({ id: 'active', planId, startedAt: h.now, weekIndex: 0, nextDayIndex: 0, doneDays: [] });
    // Three hard chest sets: the same case as a Quick Push workout, which moves Day 1 off Next up.
    await db.sessions.add({ id: 'chest', gymId: 'another-gym', startedAt: h.now - 60_000, endedAt: h.now - 30_000, imported: false });
    for (let i = 0; i < 3; i++) await db.sets.add({ id: `chest-${i}`, sessionId: 'chest', exerciseId: exercises[0]!, order: i, kind: 'work', reps: 8, load, uncertain: false });

    vi.spyOn(db.plans, 'filter').mockImplementationOnce(() => {
      throw new Error('read failed');
    });
    await expect(loadPlanRegistry(db)).rejects.toThrow();
    expect(registryStatus()).toEqual({ state: 'failed', missing: 0 });
    expect(planById(planId)).toBeUndefined();
    expect((await readSchedule(h.now, db)).resolved).toBeNull();

    h.flush();
    await vi.waitFor(() => expect(h.current?.ready).toBe(true));
    // What Today and Plan are reading: no resolved day, so Today says Day 1 and Plan has no "Next".
    expect(h.current?.error).toBeNull();
    expect(h.current?.data?.resolved).toBeNull();
    const staleReads = h.reads.length;

    await retryPlanRegistry();
    expect(registryStatus().state).toBe('ready');
    expect(planById(planId)?.id).toBe(planId);
    await vi.waitFor(() => expect(h.current?.data?.resolved?.dayIndex).toBe(1));
    expect(h.reads.length).toBeGreaterThan(staleReads);
    // The clock never moved: every read used the same instant useNow is stuck on.
    expect(new Set(h.reads)).toEqual(new Set([h.now]));
    expect(await readSchedule(h.now, db)).toMatchObject({ resolved: { dayIndex: 1, deferred: [0] } });
  });
});
