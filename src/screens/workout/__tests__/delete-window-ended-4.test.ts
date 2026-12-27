// Issue #4: what is left of a delete once its Undo window ended, in this app run, in another open copy of
// the app, and after a clear that failed. Two copies: two sets of modules over one database (twoContexts).
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDeleteUndo } from '../../../lib/deleteUndo';
import { UNDO_MS } from '../../../lib/undoQueue';
import { freshPhone, lb, tab } from './twoContexts';

type Copy = Awaited<ReturnType<typeof copy>>;
async function copy() {
  const t = await tab();
  return { ...t, recovery: await import('../sessionRecovery') };
}
/** A workout with sets a and b in it. */
async function workout(t: Copy) {
  const s = await t.workouts.startWorkout('g', t.db, 1);
  for (const id of ['a', 'b']) await t.workouts.logSet({ id, sessionId: s.id, exerciseId: 'ex', reps: 8, load: lb(100) }, t.db);
  return { sid: s.id, b: (await t.db.sets.get('b'))! };
}
const timersOnly = () => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
const later = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const real = async () => {
  vi.useRealTimers();
  await new Promise((r) => setTimeout(r, 30));
};

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Deletes b in this copy and lets its window end; `before` runs inside the window. */
async function deleteAndEnd(t: Copy, sid: string, b: Awaited<ReturnType<typeof workout>>['b'], before: () => Promise<unknown> = async () => undefined) {
  const set = globalThis.setTimeout;
  // Only the window's own timer is held (fake-indexeddb runs on the others).
  let end = () => {};
  vi.stubGlobal('setTimeout', ((fn: () => void, ms?: number, ...a: unknown[]) => (ms === UNDO_MS ? ((end = fn), 0) : set(fn, ms, ...a))) as typeof setTimeout);
  await t.recovery.deletesFor(sid, t.db).remove(b);
  await before();
  end();
  vi.stubGlobal('setTimeout', set);
  await new Promise((r) => set(r, 30));
}

describe('a delete whose window ended', () => {
  it('is cleared although its stored end is later than the timer', async () => {
    const t = await copy();
    await freshPhone(t);
    const { sid, b } = await workout(t);
    await deleteAndEnd(t, sid, b, async () => expect((await t.db.tombstones.get('b'))!.expiresAt).toBeGreaterThan(Date.now()));
    expect(await t.db.tombstones.count()).toBe(0);
    expect(await t.db.sets.count()).toBe(1);
  });

  it('is never a question in the same app run, also when its clear failed', async () => {
    const t = await copy();
    await freshPhone(t);
    const { sid, b } = await workout(t);
    const del = IDBObjectStore.prototype.delete;
    IDBObjectStore.prototype.delete = function (this: IDBObjectStore, ...a: [IDBValidKey]) {
      if (this.name === 'tombstones') throw new DOMException('injected', 'UnknownError');
      return del.apply(this, a);
    } as typeof del;
    try {
      await deleteAndEnd(t, sid, b);
      expect(await t.db.tombstones.count()).toBe(1);
      await t.recovery.recoverSession(sid, t.db);
      expect(t.recovery.isLeftOver(sid, 'b')).toBe(false);
      expect(t.recovery.deletesFor(sid, t.db).unresolved()).toEqual([]);
    } finally {
      IDBObjectStore.prototype.delete = del;
    }
    await t.recovery.recoverSession(sid, t.db);
    expect(await t.db.tombstones.count()).toBe(0);
  });

  it('another copy opened inside the window: asks while it is open, asks nothing once the first copy saw it end', async () => {
    const one = await copy();
    const two = await copy();
    await freshPhone(one, two);
    const { sid, b } = await workout(one);
    await deleteAndEnd(one, sid, b, async () => {
      await two.recovery.recoveryReady(sid, two.db);
      expect(two.recovery.isLeftOver(sid, 'b')).toBe(true);
      expect(two.recovery.deletesFor(sid, two.db).unresolved()).toEqual(['b']);
    });
    expect(await two.recovery.undoEnded('b', two.db)).toBe(true);
    await two.recovery.recoveryReady(sid, two.db);
    expect(two.recovery.deletesFor(sid, two.db).unresolved()).toEqual([]);
    expect(two.recovery.isLeftOver(sid, 'b')).toBe(false);
  });

  it('an Undo tapped in the other copy inside the window wins over the first copy\'s end', async () => {
    const one = await copy();
    const two = await copy();
    await freshPhone(one, two);
    const { sid, b } = await workout(one);
    await deleteAndEnd(one, sid, b, async () => {
      await two.recovery.recoveryReady(sid, two.db);
      expect(await two.recovery.deletesFor(sid, two.db).undo('b')).toMatchObject({ id: 'b' });
    });
    expect(await one.db.sets.get('b')).toEqual(b);
  });

  it('Undo in the other copy after the end puts nothing back and says so (undefined), never a false success', async () => {
    const one = await copy();
    const two = await copy();
    await freshPhone(one, two);
    const { sid, b } = await workout(one);
    await deleteAndEnd(one, sid, b, () => two.recovery.recoveryReady(sid, two.db));
    expect(await two.recovery.deletesFor(sid, two.db).undo('b')).toBeUndefined();
    expect(await one.db.sets.get('b')).toBeUndefined();
  });
});

describe('createDeleteUndo: the clear at the end of the window', () => {
  it('waits for a delete that is still being written', async () => {
    timersOnly();
    const log: string[] = [];
    let land = () => {};
    const d = createDeleteUndo<{ id: string }>({ remove: () => new Promise<void>((r) => (land = () => (log.push('deleted'), r()))), restore: async () => undefined, expire: async () => void log.push('cleared') }, 1000);
    const removing = d.remove({ id: 'x' });
    await later(1500);
    expect(log).toEqual([]);
    land();
    await removing;
    await later(0);
    expect(log).toEqual(['deleted', 'cleared']);
    await real();
  });

  it('is tried again until it lands, but never for an item deleted anew meanwhile', async () => {
    timersOnly();
    let fails = 2;
    const expire = vi.fn(async () => {
      if (fails-- > 0) throw new Error('busy');
    });
    const d = createDeleteUndo<{ id: string }>({ remove: async () => undefined, restore: async () => undefined, expire }, 1000);
    await d.remove({ id: 'x' });
    await later(1000);
    expect(expire).toHaveBeenCalledTimes(1);
    await later(1000);
    expect(expire).toHaveBeenCalledTimes(2);
    // Deleted anew just before the next try: that try is dropped, the new delete keeps its whole window.
    fails = 0;
    await later(900);
    await d.remove({ id: 'x' });
    await later(500);
    expect(expire).toHaveBeenCalledTimes(2);
    expect(d.canUndo('x')).toBe(true);
    await later(600);
    expect(expire).toHaveBeenCalledTimes(3);
    await later(5000);
    expect(expire).toHaveBeenCalledTimes(3);
    await real();
  });
});
