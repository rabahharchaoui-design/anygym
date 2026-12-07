// PLAN SV3 (saving audit 1126 items 4 and 7, GitHub issue #8): Discard, Undo and Keep deleted end
// exactly as the user's newest action says. (a) Discard is refused while a Log or a correction is
// unresolved; (b) Undo of Discard puts back the workout, its order counter and its drafts in one
// transaction and says so only after it committed; (c) an older Keep deleted never removes a set
// that was restored and then corrected. Deterministic: writes are held by promises the test ends.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Draft } from '../../lib/drafts';
import type { Load } from '../types';

const load: Load = { kind: 'single', unit: 'lb', total: 53 };
const pick: Draft = { id: 'pick', load, reps: 8, rev: 1 };

async function modules() {
  return {
    ...(await import('../schema')),
    ...(await import('../workouts')),
    ...(await import('../tombstones')),
    ...(await import('../discard')),
    ...(await import('../mutations')),
    ...(await import('../rowReceipts')),
    ...(await import('../../lib/drafts')),
    ...(await import('../../lib/durable')),
    ...(await import('../../lib/logQueue')),
    ...(await import('../../screens/workout/rowLog')),
    ...(await import('../../lib/setTable')),
    ...(await import('../../hooks/discardWorkout')),
  };
}
type M = Awaited<ReturnType<typeof modules>>;

/** The app started again: memory copies gone, the durable mirrors put back from IndexedDB. */
async function restart(): Promise<M> {
  vi.resetModules();
  const m = await modules();
  await m.restoreMirrors(null, m.db, { [m.DRAFTS_KEY]: (v: string | null) => m.hydrateDrafts(v) });
  return m;
}

/** This workout's rows in the durable drafts row, as IndexedDB holds them right now. */
const storedRows = async (m: M, sessionId: string) => JSON.parse((await m.db.kv.get(m.DRAFTS_KEY))?.value ?? '{}')[sessionId] as Record<string, Draft> | undefined;

beforeEach(async () => {
  vi.resetModules();
  const { db } = await import('../schema');
  await Promise.all(db.tables.map((t) => t.clear()));
});
afterEach(async () => {
  const { db } = await import('../schema');
  db.close();
});

describe('(a) Discard is refused while a write is unresolved', () => {
  it('a Log write still running: refused as still saving; once it settled, Discard works', async () => {
    const m = await modules();
    const s = await m.startWorkout('g', m.db, 1000);
    let land!: (ok: boolean) => void;
    const held = m.logQueue.submit(m.logKey(s.id, 'lift'), 'row-1', () => new Promise<boolean>((r) => (land = r)));
    expect(await m.discardBlocker(s.id)).toBe('saving');
    expect(await m.discardWorkout(s.id)).toBeNull();
    expect(await m.db.sessions.get(s.id)).toMatchObject({ id: s.id });
    land(true);
    await held;
    expect(await m.discardBlocker(s.id)).toBeNull();
    expect(await m.discardWorkout(s.id)).not.toBeNull();
    expect(await m.db.sessions.get(s.id)).toBeUndefined();
  });

  it('a failed Log (marked, not given up) in memory: refused as not saved', async () => {
    const m = await modules();
    const s = await m.startWorkout('g', m.db, 1000);
    m.saveDraft(s.id, m.rowKey('lift', 0), { ...pick, id: 'failed', submitted: 1, op: 'op-1' });
    expect(await m.discardBlocker(s.id)).toBe('failed');
    expect(await m.discardWorkout(s.id)).toBeNull();
    expect(await m.db.sessions.get(s.id)).toBeDefined();
  });

  it('a failed Log known only to another tab (the durable drafts row): refused inside the Discard transaction', async () => {
    const m = await modules();
    const s = await m.startWorkout('g', m.db, 1000);
    const other = { [s.id]: { [m.rowKey('lift', 0)]: { ...pick, id: 'theirs', submitted: 1 } } };
    await m.db.kv.put({ key: m.DRAFTS_KEY, value: JSON.stringify(other), at: 1 });
    expect(await m.discardEmptyWorkout(s.id, m.db)).toBeNull();
    expect(await m.db.sessions.get(s.id)).toBeDefined();
  });

  it('a failed Log the user gave up (its cancellation stored) does not block Discard', async () => {
    const m = await modules();
    const s = await m.startWorkout('g', m.db, 1000);
    const draft = { ...pick, id: 'given-up', submitted: 1 };
    m.saveDraft(s.id, m.rowKey('lift', 0), draft);
    await m.db.kv.put({ key: m.DRAFTS_KEY, value: JSON.stringify({ [s.id]: { [m.rowKey('lift', 0)]: draft } }), at: 1 });
    await m.db.kv.put({ key: m.cancelKey(s.id, 'given-up'), value: '1', at: 1 });
    expect(await m.discardBlocker(s.id)).toBeNull();
    expect(await m.discardWorkout(s.id)).not.toBeNull();
  });

  it('a correction held in memory (its journal write failed): refused as not saved', async () => {
    const m = await modules();
    const s = await m.startWorkout('g', m.db, 1000);
    m.restoreHeldMutations([{ id: 'mem:1', sessionId: s.id, exerciseId: 'lift', key: 'edit:gone', rev: -1, draft: { id: 'mem:1', load: null }, at: 5, mutation: { kind: 'edit', setId: 'gone', change: { reps: 9, load } } }], m.db, null);
    expect(await m.discardBlocker(s.id)).toBe('failed');
    expect(await m.discardWorkout(s.id)).toBeNull();
  });

  it('an empty workout with nothing pending is still discarded, and its plain pick goes with it', async () => {
    const m = await modules();
    const s = await m.startWorkout('g', m.db, 1000);
    m.saveDraft(s.id, m.rowKey('lift', 0), pick);
    expect(await m.discardWorkout(s.id)).not.toBeNull();
    expect(await m.db.sessions.get(s.id)).toBeUndefined();
    expect(m.sessionDrafts(s.id).size).toBe(0);
  });
});

describe('(b) Undo of Discard is one transaction, reported after it committed', () => {
  it('session, counter and the unsent draft are all stored when Undo resolves true (a kill right after keeps them)', async () => {
    let m = await modules();
    const s = await m.startWorkout('g', m.db, 1000);
    await m.db.orderCounters.put({ sessionId: s.id, next: 4 });
    m.saveDraft(s.id, m.rowKey('lift', 0), pick);
    const d = (await m.discardWorkout(s.id))!;
    await vi.waitFor(async () => expect(await storedRows(m, s.id)).toBeUndefined());
    expect(await d.undo()).toBe(true);
    // Already durable, no waiting: the same transaction wrote all three.
    expect(await m.db.sessions.get(s.id)).toMatchObject({ id: s.id });
    expect(await m.db.orderCounters.get(s.id)).toEqual({ sessionId: s.id, next: 4 });
    expect(await storedRows(m, s.id)).toEqual({ [m.rowKey('lift', 0)]: pick });
    m = await restart();
    expect(m.rowsOf(s.id, 'lift')).toEqual([pick]);
  });

  it('an Undo whose transaction fails says so (rejects), leaves the workout discarded and no draft back; Try again works', async () => {
    const m = await modules();
    const s = await m.startWorkout('g', m.db, 1000);
    m.saveDraft(s.id, m.rowKey('lift', 0), pick);
    const d = (await m.discardWorkout(s.id))!;
    await vi.waitFor(async () => expect(await storedRows(m, s.id)).toBeUndefined());
    const fail = () => {
      throw new Error('synthetic session restore failure');
    };
    m.db.sessions.hook('creating', fail);
    try {
      await expect(d.undo()).rejects.toThrow('synthetic session restore failure');
    } finally {
      m.db.sessions.hook('creating').unsubscribe(fail);
    }
    expect(await m.db.sessions.get(s.id)).toBeUndefined();
    expect(await storedRows(m, s.id)).toBeUndefined();
    expect(m.sessionDrafts(s.id).size).toBe(0);
    expect(await d.undo()).toBe(true);
    expect(await storedRows(m, s.id)).toEqual({ [m.rowKey('lift', 0)]: pick });
    expect(m.sessionDrafts(s.id).get(m.rowKey('lift', 0))).toEqual(pick);
  });

  it('the drafts cannot be stored: the whole Undo is rolled back (no workout without its drafts), and it says so', async () => {
    const m = await modules();
    const s = await m.startWorkout('g', m.db, 1000);
    await m.db.orderCounters.put({ sessionId: s.id, next: 2 });
    m.saveDraft(s.id, m.rowKey('lift', 0), pick);
    const d = (await m.discardWorkout(s.id))!;
    await vi.waitFor(async () => expect(await storedRows(m, s.id)).toBeUndefined());
    const fail = (key: unknown) => {
      if (key === m.DRAFTS_KEY) throw new Error('synthetic drafts write failure');
    };
    const failUpdate = (_mods: object, key: unknown) => fail(key);
    m.db.kv.hook('creating', fail);
    m.db.kv.hook('updating', failUpdate);
    let result: boolean | 'rejected';
    try {
      result = await d.undo().catch(() => 'rejected' as const);
    } finally {
      m.db.kv.hook('creating').unsubscribe(fail);
      m.db.kv.hook('updating').unsubscribe(failUpdate);
    }
    expect(result).toBe('rejected');
    expect(await m.db.sessions.get(s.id)).toBeUndefined();
    expect(await m.db.orderCounters.get(s.id)).toBeUndefined();
  });

  it('another workout started meanwhile: Undo is refused and puts no draft back', async () => {
    const m = await modules();
    const s = await m.startWorkout('g', m.db, 1000);
    m.saveDraft(s.id, m.rowKey('lift', 0), pick);
    const d = (await m.discardWorkout(s.id))!;
    await m.startWorkout('g', m.db, 2000);
    expect(await d.undo()).toBe(false);
    expect(await m.db.sessions.get(s.id)).toBeUndefined();
    expect(await storedRows(m, s.id)).toBeUndefined();
    expect(m.sessionDrafts(s.id).size).toBe(0);
  });
});

describe('(c) the newest action wins over an older Keep deleted', () => {
  async function restored(m: M) {
    const s = await m.startWorkout('g', m.db, 1000);
    const set = await m.logSet({ id: 'set', sessionId: s.id, exerciseId: 'lift', reps: 10, load }, m.db);
    const deleted = (await m.deleteSetToken('set', m.db))!;
    await m.undoDelete('set', m.db, deleted.token, true);
    return { s, set, token: deleted.token };
  }

  it('restored and not touched since: Keep deleted is the newest word and takes it out again', async () => {
    const m = await modules();
    const { s, token } = await restored(m);
    await m.cancelUndo('set', m.db, s.id, token, true);
    expect(await m.db.sets.get('set')).toBeUndefined();
  });

  it('restored, then a correction journaled but not landed: the stale Keep deleted leaves the set', async () => {
    const m = await modules();
    const { s, set, token } = await restored(m);
    const fail = () => {
      throw new Error('synthetic edit failure');
    };
    m.db.sets.hook('updating', fail);
    try {
      await expect(m.saveMutation(s.id, 'lift', { kind: 'edit', setId: 'set', change: { reps: 12, load } }, m.db, 2000, null)).rejects.toThrow();
    } finally {
      m.db.sets.hook('updating').unsubscribe(fail);
    }
    await m.cancelUndo('set', m.db, s.id, token, true);
    expect(await m.db.sets.get('set')).toEqual(set);
    // The correction is still there to land.
    expect(await m.retryMutations(s.id, m.db, null)).toBe(true);
    expect((await m.db.sets.get('set'))?.reps).toBe(12);
  });

  it('restored, edited, deleted again and restored again: Keep deleted of the first deletion touches nothing', async () => {
    const m = await modules();
    const { s, token } = await restored(m);
    const edited = await m.updateSet('set', { reps: 7, load }, m.db);
    const again = (await m.deleteSetToken('set', m.db))!;
    await m.undoDelete('set', m.db, again.token, true);
    await m.cancelUndo('set', m.db, s.id, token, true);
    expect(await m.db.sets.get('set')).toEqual(edited);
  });
});

describe('(b) the other Undos: a deleted set and Finish', () => {
  it('a deleted set stays deleted after a restart; its Undo puts back exactly that record (id, values, order, type) in one transaction', async () => {
    let m = await modules();
    const s = await m.startWorkout('g', m.db, 1000);
    const a = await m.logSet({ id: 'a', sessionId: s.id, exerciseId: 'lift', reps: 10, load }, m.db);
    const b = await m.logSet({ id: 'b', sessionId: s.id, exerciseId: 'lift', reps: 8, load, kind: 'work', failure: true }, m.db);
    const gone = (await m.deleteSetToken('a', m.db))!;
    m = await restart();
    expect(await m.db.sets.get('a')).toBeUndefined();
    expect(await m.db.tombstones.get('a')).toMatchObject({ token: gone.token });
    // A failed restore writes nothing: the tombstone stays for a retry, the set stays out.
    const fail = () => {
      throw new Error('synthetic restore failure');
    };
    m.db.sets.hook('creating', fail);
    try {
      await expect(m.undoDelete('a', m.db, gone.token, true)).rejects.toThrow('synthetic restore failure');
    } finally {
      m.db.sets.hook('creating').unsubscribe(fail);
    }
    expect(await m.db.sets.get('a')).toBeUndefined();
    expect(await m.db.tombstones.get('a')).toBeDefined();
    expect(await m.undoDelete('a', m.db, gone.token, true)).toEqual(a);
    expect(await m.setsOf(s.id, m.db)).toEqual([a, b]);
    expect(await m.db.tombstones.count()).toBe(0);
  });

  it('Undo of Finish: a failed write reopens nothing and keeps the kept drafts for the next try', async () => {
    const m = await modules();
    const s = await m.startWorkout('g', m.db, 1000);
    await m.logSet({ id: 'a', sessionId: s.id, exerciseId: 'lift', reps: 10, load }, m.db);
    const drafts = JSON.stringify({ [s.id]: { [m.rowKey('lift', 1)]: pick } });
    await m.finishWorkout(s.id, m.db, 5000, { drafts, extra: null, rest: null });
    const fail = (key: unknown) => {
      if (key === m.DRAFTS_KEY) throw new Error('synthetic drafts write failure');
    };
    const failUpdate = (_mods: object, key: unknown) => fail(key);
    m.db.kv.hook('creating', fail);
    m.db.kv.hook('updating', failUpdate);
    try {
      await expect(m.reopenWorkoutWithPending(s.id, undefined, m.db)).rejects.toThrow('synthetic drafts write failure');
    } finally {
      m.db.kv.hook('creating').unsubscribe(fail);
      m.db.kv.hook('updating').unsubscribe(failUpdate);
    }
    expect((await m.db.sessions.get(s.id))?.endedAt).toBe(5000);
    const again = await m.reopenWorkoutWithPending(s.id, undefined, m.db);
    expect(again.ok).toBe(true);
    expect(again.pending?.drafts).toBe(drafts);
    expect(JSON.parse((await m.db.kv.get(m.DRAFTS_KEY))!.value!)[s.id]).toEqual({ [m.rowKey('lift', 1)]: pick });
  });
});
