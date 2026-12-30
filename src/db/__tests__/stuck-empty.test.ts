// A workout whose only sets were deleted before a restart can always be ended. Two things kept it: the
// stored delete (its question had to be asked first) and the deleted set's Log receipt, which outlives
// the delete for good. A set really logged by another copy of the app must still refuse the discard.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Load } from '../types';

const load: Load = { kind: 'barbell', unit: 'lb', total: 135, barWeight: 45, perSide: [45] };

async function modules() {
  return {
    ...(await import('../schema')),
    ...(await import('../workouts')),
    ...(await import('../discard')),
    ...(await import('../undoIntents')),
    ...(await import('../tombstones')),
    ...(await import('../../hooks/discardWorkout')),
    ...(await import('../../screens/workout/sessionRecovery')),
    ...(await import('../../screens/workout/deletedAnswers')),
  };
}
type M = Awaited<ReturnType<typeof modules>>;

/** The app started again: everything held in memory is gone, the database stays. */
async function restart(m: M): Promise<M> {
  m.db.close();
  vi.resetModules();
  return modules();
}

let m: M;
beforeEach(async () => {
  vi.resetModules();
  m = await modules();
  await Promise.all(m.db.tables.map((t) => t.clear()));
});

/** Every table as stored; a kv row with no value is the drafts mirror saying "no drafts", the same as no row. */
const dump = async () => Object.fromEntries(await Promise.all(m.db.tables.map(async (t) => [t.name, (await t.toArray()).filter((r) => t.name !== 'kv' || (r as { value?: unknown }).value !== null)] as const)));
const log = (sessionId: string, id: string) => m.logSet({ id, sessionId, exerciseId: 'lift', reps: 10, load }, m.db);

/** `n` sets logged and deleted through the workout's own delete, then the app is closed inside the window. */
async function deletedThenRestart(n: number) {
  const s = await m.startWorkout('g', m.db, 1000);
  for (let i = 0; i < n; i++) {
    const set = await log(s.id, `set-${i}`);
    await m.deletesFor(s.id).remove(set);
  }
  m = await restart(m);
  return s;
}

describe('a stored delete', () => {
  for (const n of [1, 2]) {
    it(`${n} deleted before a restart: Discard says why, asks about ${n}, and goes through once they are kept deleted`, async () => {
      const s = await deletedThenRestart(n);
      expect(await m.discardWorkout(s.id)).toBeNull();
      expect(await m.discardBlocker(s.id)).toBe('deleted');
      const { ask: ids } = await m.deletedToAsk(s.id);
      expect(ids.sort()).toEqual(['set-0', 'set-1'].slice(0, n));
      expect(await m.db.tombstones.count()).toBe(n);
      expect(await m.keepAllDeleted(m.deletesFor(s.id), ids)).toBe(true);
      expect(await m.discardBlocker(s.id)).toBeNull();
      expect(await m.discardWorkout(s.id)).not.toBeNull();
      expect(await m.db.sessions.get(s.id)).toBeUndefined();
      expect(await m.db.submissions.count()).toBe(0);
    });
  }

  it('brought back: the same set is there again and Discard is refused for it', async () => {
    const s = await deletedThenRestart(1);
    const { ask: ids } = await m.deletedToAsk(s.id);
    const back: string[] = [];
    expect(await m.bringBackDeleted(m.deletesFor(s.id), ids, (id) => back.push(id))).toBe('back');
    expect(back).toEqual(['set-0']);
    expect(await m.db.sets.get('set-0')).toMatchObject({ reps: 10, order: 0 });
    expect(await m.discardBlocker(s.id)).toBeNull();
    expect(await m.discardWorkout(s.id)).toBeNull();
  });

  it('deleted in this app run, still inside its window: nothing to ask, Discard works, and its Undo puts back every table, the delete record too', async () => {
    const s = await m.startWorkout('g', m.db, 1000);
    await m.deletesFor(s.id).remove(await log(s.id, 'set-0'));
    const before = await dump();
    expect(before.tombstones).toHaveLength(1);
    expect(await m.discardBlocker(s.id)).toBe('deleted');
    const { ask, over } = await m.deletedToAsk(s.id);
    expect(ask).toEqual([]);
    expect(await dump()).toEqual(before);
    const d = (await m.discardWorkout(s.id, { over }))!;
    expect(await m.db.tombstones.count()).toBe(0);
    expect(await d.undo()).toBe(true);
    expect(await dump()).toEqual(before);
  });

  it('discarded inside its Undo window, then undone: its timer is let go, and the set is a question that brings it back', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const s = await m.startWorkout('g', m.db, 1000);
      await m.deletesFor(s.id).remove(await log(s.id, 'set-0'));
      const { over } = await m.deletedToAsk(s.id);
      const d = (await m.discardOver(s.id, over))!;
      expect(await d.undo()).toBe(true);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(await m.db.tombstones.count()).toBe(1);
      const { ask } = await m.deletedToAsk(s.id);
      expect(ask).toEqual(['set-0']);
      expect(await m.bringBackDeleted(m.deletesFor(s.id), ask)).toBe('back');
      expect(await m.db.sets.get('set-0')).toMatchObject({ reps: 10 });
    } finally {
      vi.useRealTimers();
    }
  });

  /** A set deleted a moment ago, held by a question that stays open a minute, then answered or closed. */
  async function heldAMinute() {
    const s = await m.startWorkout('g', m.db, 1000);
    await m.deletesFor(s.id).remove(await log(s.id, 'set-0'));
    expect(await m.holdJustDeleted(s.id)).toEqual(['set-0']);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await m.db.tombstones.count()).toBe(1);
    expect(await m.giveBackHeld(s.id)).toEqual(['set-0']);
    return s;
  }

  it('held while the question is open: the discard takes its stored delete and its Undo puts it back', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const s = await heldAMinute();
      const before = await dump();
      const { ask, over } = await m.deletedToAsk(s.id);
      expect(ask).toEqual([]);
      const d = (await m.discardOver(s.id, over))!;
      await vi.advanceTimersByTimeAsync(60_000);
      expect(await d.undo()).toBe(true);
      expect(await dump()).toEqual(before);
      expect((await m.deletedToAsk(s.id)).ask).toEqual(['set-0']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('held, then not discarded: it can be undone for a new window, and is over after it', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const s = await heldAMinute();
      await vi.advanceTimersByTimeAsync(5000);
      expect(m.deletesFor(s.id).canUndo('set-0')).toBe(true);
      await vi.advanceTimersByTimeAsync(2000);
      expect(m.deletesFor(s.id).canUndo('set-0')).toBe(false);
      await vi.waitFor(async () => expect(await m.db.tombstones.count()).toBe(0));
      expect(await m.db.sets.count()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('held, but settled by another copy of the app meanwhile: not offered again', async () => {
    const s = await m.startWorkout('g', m.db, 1000);
    await m.deletesFor(s.id).remove(await log(s.id, 'set-0'));
    await m.holdJustDeleted(s.id);
    await m.db.tombstones.clear();
    expect(await m.giveBackHeld(s.id)).toEqual([]);
  });

  it('only that very delete is over: an Undo asked for, or another copy\'s delete, still refuses', async () => {
    const s = await m.startWorkout('g', m.db, 1000);
    await m.deletesFor(s.id).remove(await log(s.id, 'set-0'));
    const { over } = await m.deletedToAsk(s.id);
    const mine = (await m.db.tombstones.get('set-0'))!;
    for (const other of [{ ...mine, token: 'theirs' }, { ...mine, undo: true }]) {
      await m.db.tombstones.put(other);
      expect(await m.discardBlocker(s.id, { over })).toBe('deleted');
      expect(await m.discardEmptyWorkout(s.id, m.db, over)).toBeNull();
    }
    await m.db.tombstones.put(mine);
    await m.rememberUndo(s.id, 'set-0', m.db, null, mine.token);
    expect(await m.discardEmptyWorkout(s.id, m.db, over)).toBeNull();
  });
});

describe('another copy ended the workout while this one asked', () => {
  for (const how of ['discards', 'finishes', 'logs a set in'] as const) {
    it(`the other copy ${how} it: the answer touches nothing else and the reason is true`, async () => {
      const s = await deletedThenRestart(1);
      const { ask } = await m.deletedToAsk(s.id);
      if (how === 'finishes') await log(s.id, 'theirs');
      if (how === 'logs a set in') await log(s.id, 'theirs');
      else {
        await m.db.tombstones.clear();
        if (how === 'finishes') await m.finishWorkout(s.id, m.db);
        else await m.discardEmptyWorkout(s.id, m.db);
        await m.startWorkout('g', m.db, 5000);
      }
      const before = await dump();
      expect(await m.keepAllDeleted(m.deletesFor(s.id), ask)).toBe(true);
      expect(await m.discardWorkout(s.id)).toBeNull();
      expect(await m.discardRefusal(s.id)).toBe(how === 'logs a set in' ? 'sets' : 'over');
      if (how !== 'logs a set in') expect(await dump()).toEqual(before);
    });
  }
});

describe('brought back in another copy while this one asked', () => {
  it('Keep it deleted removes nothing, says it could not, and the workout goes on with the set', async () => {
    const s = await deletedThenRestart(1);
    const { ask } = await m.deletedToAsk(s.id);
    const mine = m.deletesFor(s.id);
    // The other copy's Bring it back: the same stored delete, through the database alone.
    await m.undoDelete('set-0', m.db, (await m.db.tombstones.get('set-0'))!.token, true);
    const before = await dump();
    expect(await m.setsBack(ask)).toBe(1);
    expect(await m.keepAllDeleted(mine, ask)).toBe(false);
    expect(await dump()).toEqual(before);
    expect(await m.discardWorkout(s.id)).toBeNull();
    // Nothing is left to ask: Finish and Discard find the set, not the question.
    expect((await m.deletedToAsk(s.id)).ask).toEqual([]);
    await expect(mine.close()).resolves.toBeUndefined();
  });

  it('one of two brought back: the other is still kept deleted, the one back stays', async () => {
    const s = await deletedThenRestart(2);
    const { ask } = await m.deletedToAsk(s.id);
    await m.undoDelete('set-1', m.db, (await m.db.tombstones.get('set-1'))!.token, true);
    expect(await m.keepAllDeleted(m.deletesFor(s.id), ask)).toBe(false);
    expect((await m.db.sets.toArray()).map((x) => x.id)).toEqual(['set-1']);
    expect(await m.db.tombstones.count()).toBe(0);
  });

  it('the notice is true for one set and for several', () => {
    const held = (...ids: string[]) => ({ canUndo: (id: string) => ids.includes(id) });
    expect(m.notKept(held('a'), ['a'])).toBe('Could not keep that set deleted');
    expect(m.notKept(held('b'), ['a', 'b'])).toBe('Could not keep 1 set deleted');
    expect(m.notKept(held('a', 'b'), ['a', 'b'])).toBe('Could not keep 2 sets deleted');
  });
});

describe('a Log receipt whose set was deleted for good', () => {
  async function overForGood() {
    const s = await m.startWorkout('g', m.db, 1000);
    await log(s.id, 'set-0');
    await m.deleteSet('set-0', m.db);
    await m.db.tombstones.clear(); // its window ended in the running app
    return s;
  }

  it('does not keep the empty workout; Undo of the discard puts the receipt back with it', async () => {
    const s = await overForGood();
    const receipts = await m.db.submissions.toArray();
    expect(receipts).toHaveLength(1);
    const d = (await m.discardEmptyWorkout(s.id, m.db))!;
    expect(d).not.toBeNull();
    expect(await m.db.submissions.count()).toBe(0);
    expect(await m.undoDiscard(d, m.db)).toBe(true);
    expect(await m.db.submissions.toArray()).toEqual(receipts);
    // The receipt still does its job: a stale retry of that Log never saves the deleted set again.
    await log(s.id, 'set-0').catch(() => undefined);
    expect(await m.db.sets.count()).toBe(0);
  });

  it('a set logged meanwhile by another copy of the app still refuses, and so does a delete it left', async () => {
    const s = await overForGood();
    await log(s.id, 'theirs');
    expect(await m.discardEmptyWorkout(s.id, m.db)).toBeNull();
    await m.deleteSet('theirs', m.db);
    expect(await m.discardEmptyWorkout(s.id, m.db)).toBeNull();
    expect(await m.db.sessions.get(s.id)).toBeDefined();
    expect(await m.db.submissions.count()).toBe(2);
  });

  const journal = (sessionId: string, reps: number) => m.db.journal.put({ id: 'set-0', sessionId, exerciseId: 'lift', key: 'lift@0', rev: 0, draft: { id: 'set-0', reps, load }, at: 1 });

  it('a journal row left by a killed retry of that same Log can never save anything: it goes, and Undo puts it back', async () => {
    const s = await overForGood();
    await journal(s.id, 10);
    const before = await dump();
    const d = (await m.discardEmptyWorkout(s.id, m.db))!;
    expect(d).not.toBeNull();
    expect(await m.db.journal.count()).toBe(0);
    expect(await m.undoDiscard(d, m.db)).toBe(true);
    expect(await dump()).toEqual(before);
  });

  it('a journal row that could still be input keeps the workout: other values, a receipt without its values, no receipt', async () => {
    const s = await overForGood();
    await journal(s.id, 12);
    expect(await m.discardEmptyWorkout(s.id, m.db)).toBeNull();
    await journal(s.id, 10);
    const { fp: _fp, ...legacy } = (await m.db.submissions.get('set-0'))!;
    await m.db.submissions.put(legacy);
    expect(await m.discardEmptyWorkout(s.id, m.db)).toBeNull();
    await m.db.submissions.clear();
    expect(await m.discardEmptyWorkout(s.id, m.db)).toBeNull();
    // Nothing is logged in it, so the reason never says it has sets.
    expect(await m.discardRefusal(s.id)).not.toBe('sets');
  });
});
