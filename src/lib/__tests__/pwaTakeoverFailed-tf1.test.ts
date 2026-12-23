// TF1 follow-up 2 (Codex bug hunt Dec 24 03:06, item 1): the takeover reload waits for the writes
// running at the tap (logQueue.allLanded), but a write that FAILED before the tap has left the
// queue. If no store took its values (an Edit set or set type change whose journal write and both
// fallbacks failed, or a row whose drafts copy no store took), only this page's memory has them, and
// a reload would lose them. Try again then keeps the page until the change is saved or given up.
// A failure some store did take (a journaled change, a submitted row in the drafts copy) comes back
// after a reload exactly as after a kill, so it never blocks.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Load, MutationIntent } from '../../db/types';
import type { Draft } from '../drafts';

const kb: Load = { kind: 'single', unit: 'lb', total: 53 };
const edit = (reps: number): MutationIntent => ({ kind: 'edit', setId: 'a', change: { reps, load: kb } });
const refusing = () => ({
  getItem: () => null,
  setItem: () => {
    throw new Error('quota');
  },
  removeItem: () => {
    throw new Error('quota');
  },
});
const working = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

describe('an Edit set whose journal write and both fallbacks failed', () => {
  let n = 0;
  let name = '';
  let mods: {
    schema: typeof import('../../db/schema');
    workouts: typeof import('../../db/workouts');
    gyms: typeof import('../../db/gyms');
    mutations: typeof import('../../db/mutations');
    queue: typeof import('../logQueue');
    reload: typeof import('../reloadSafe');
  };
  let db: InstanceType<typeof import('../../db/schema').AnyGymDB>;
  beforeEach(async () => {
    vi.resetModules();
    mods = {
      schema: await import('../../db/schema'),
      workouts: await import('../../db/workouts'),
      gyms: await import('../../db/gyms'),
      mutations: await import('../../db/mutations'),
      queue: await import('../logQueue'),
      reload: await import('../reloadSafe'),
    };
    name = `anygym-tf1-failed-${n++}`;
    db = new mods.schema.AnyGymDB(name);
    await db.open();
  });
  afterEach(async () => {
    db.close();
    await new mods.schema.AnyGymDB(name).delete();
  });

  async function workoutWithSet() {
    await db.gyms.add({ ...mods.gyms.makeGym({ name: 'G', type: 'full', unit: 'lb', isActive: true }, 1), id: 'g' });
    const s = await mods.workouts.startWorkout('g', db, 1000);
    await mods.workouts.logSet({ id: 'a', sessionId: s.id, exerciseId: 'goblet', reps: 10, load: kb }, db);
    return s.id;
  }
  /** Journal and the held copy's IndexedDB row refused; returns how to let them work again. */
  function breakStores() {
    const put = db.journal.put.bind(db.journal);
    const bulkPut = db.kv.bulkPut.bind(db.kv);
    (db.journal as unknown as { put: unknown }).put = () => Promise.reject(new Error('journal'));
    (db.kv as unknown as { bulkPut: unknown }).bulkPut = () => Promise.reject(new Error('kv'));
    return () => {
      (db.journal as unknown as { put: unknown }).put = put;
      (db.kv as unknown as { bulkPut: unknown }).bulkPut = bulkPut;
    };
  }
  const safe = (q: import('../logQueue').LogQueue) => mods.reload.safeToReload(3000, { queue: q, changes: () => mods.mutations.changesOnlyInMemory(db), drafts: () => false });

  it('the hole: the queue says all landed, yet the change is only in memory; the reload is refused until it is saved', async () => {
    const sessionId = await workoutWithSet();
    const q = mods.queue.createLogQueue();
    const fix = breakStores();
    const ls = refusing();
    await expect(q.mutate(sessionId, () => mods.mutations.saveMutation(sessionId, 'goblet', edit(12), db, 2000, ls))).rejects.toThrow();
    expect(await q.allLanded(3000)).toBe(true); // what the first fix relied on
    expect(mods.mutations.changesOnlyInMemory(db)).toBe(true);
    expect(await safe(q)).toBe(false);
    expect(await safe(q)).toBe(false); // every Try again checks again: still refused

    // The person saves the edit again and it lands: it covers the held copy, which goes.
    fix();
    await q.mutate(sessionId, () => mods.mutations.saveMutation(sessionId, 'goblet', edit(12), db, 3000, ls));
    expect(mods.mutations.changesOnlyInMemory(db)).toBe(false);
    expect(await safe(q)).toBe(true);
    expect((await db.sets.get('a'))!.reps).toBe(12);
  });

  it('Try again at Finish saves it: the reload is allowed again', async () => {
    const sessionId = await workoutWithSet();
    const fix = breakStores();
    await expect(mods.mutations.saveMutation(sessionId, 'goblet', edit(13), db, 2000, refusing())).rejects.toThrow();
    expect(mods.mutations.changesOnlyInMemory(db)).toBe(true);
    fix();
    expect(await mods.mutations.retryMutations(sessionId, db, refusing())).toBe(true);
    expect(mods.mutations.changesOnlyInMemory(db)).toBe(false);
    expect((await db.sets.get('a'))!.reps).toBe(13);
  });

  it('given up by the person (Finish without it): the reload is allowed again', async () => {
    const sessionId = await workoutWithSet();
    breakStores();
    await expect(mods.mutations.saveMutation(sessionId, 'goblet', edit(14), db, 2000, refusing())).rejects.toThrow();
    expect(mods.mutations.changesOnlyInMemory(db)).toBe(true);
    await mods.mutations.dropMutations(sessionId, db, undefined, refusing());
    expect(mods.mutations.changesOnlyInMemory(db)).toBe(false);
  });

  it('a failed change some store took (the localStorage fallback) never blocks: it comes back after a reload', async () => {
    const sessionId = await workoutWithSet();
    breakStores();
    const ls = working();
    await expect(mods.mutations.saveMutation(sessionId, 'goblet', edit(15), db, 2000, ls)).rejects.toThrow();
    expect(mods.mutations.changesOnlyInMemory(db)).toBe(false);
    expect((await mods.mutations.pendingMutations(sessionId, db, ls)).length).toBe(1);
  });
});

describe('a drafts row no store took (localStorage blocked, its IndexedDB copy refused)', () => {
  const row = (id: string, reps: number, rev: number): Draft => ({ id, load: null, reps, rev, submitted: 1 });
  let unblock = () => {};
  afterEach(() => unblock());
  beforeEach(() => {
    const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
    unblock = () => (before ? Object.defineProperty(globalThis, 'localStorage', before) : delete (globalThis as { localStorage?: unknown }).localStorage);
  });

  it('refused while only memory has it, waited for while its copy is being written, allowed once stored', async () => {
    vi.resetModules();
    const drafts = await import('../drafts');
    const { db } = await import('../../db/schema');
    const { safeToReload } = await import('../reloadSafe');
    const { createLogQueue } = await import('../logQueue');
    const q = createLogQueue();
    await db.kv.clear();
    drafts.hydrateDrafts(null, null);
    const check = () => safeToReload(3000, { queue: q, changes: () => false });

    // Its IndexedDB copy refused: only memory has the submitted row.
    const put = db.kv.put.bind(db.kv);
    (db.kv as unknown as { put: unknown }).put = () => Promise.reject(new Error('kv'));
    drafts.saveDraft('s', 'ex@0', row('a', 7, 1), null);
    await vi.waitFor(() => expect(drafts.draftsOnlyInMemory(null)).toBe(true));
    await new Promise((r) => setTimeout(r, 20)); // the refused transaction has finished
    expect(drafts.draftsOnlyInMemory(null)).toBe(true);
    vi.useFakeTimers();
    const refused = check();
    await vi.advanceTimersByTimeAsync(3000);
    expect(await refused).toBe(false);
    vi.useRealTimers();

    // Storage works again and the next write stores it: allowed (the check waits for that write).
    (db.kv as unknown as { put: unknown }).put = put;
    drafts.saveDraft('s', 'ex@1', row('b', 8, 1), null);
    expect(await check()).toBe(true);
    expect(drafts.draftsOnlyInMemory(null)).toBe(false);
  });
});
