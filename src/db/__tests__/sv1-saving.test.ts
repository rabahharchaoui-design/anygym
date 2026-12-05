import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import type { Load } from '../types';
import { finishWorkout } from '../workoutFinish';
import { UnsavedWritesError } from '../workoutErrors';
import { logSet, setsOf, startWorkout } from '../workouts';
import { DRAFTS_KEY, saveDraft, writeDrafts, type Draft } from '../../lib/drafts';
import { createLogQueue, logKey } from '../../lib/logQueue';
import { markSubmitted, pendingRows, rowKey, slotChanges } from '../../lib/setTable';
import { LOG_CANCEL_PREFIX } from '../workoutKeys';
import { discardFailed, prepareFinish, retryFailed, rowsOf, submitRow, type Deps } from '../../screens/workout/rowLog';

// PLAN SV1 (saving audit 1126 items 1 and 2, weights audit 1127 items 1 and 2): every checked set gets
// its own write and is acknowledged only after that write commits; Finish never ends a workout while
// a submitted row is unresolved; Retry saves exactly what was submitted.

const bar = (total: number): Load => ({ kind: 'barbell', unit: 'lb', total, barWeight: 45, perSide: [(total - 45) / 2] });
const b135 = bar(135);
const b155 = bar(155);

let name: string;
let db: AnyGymDB;
let n = 0;
beforeEach(async () => {
  name = `anygym-sv1-${n++}`;
  db = new AnyGymDB(name);
  await db.open();
});
afterEach(async () => {
  db.close();
  await new AnyGymDB(name).delete();
});

function phone() {
  const disk = new Map<string, string>();
  return () => ({ getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), removeItem: (k: string) => void disk.delete(k) });
}
let ids = 0;
const makeId = () => `sv1-${++ids}`;
const deps = (): Deps => ({ db, storage: phone()(), queue: createLogQueue(), makeId });
const draft = (id: string, reps: number, more: Partial<Draft> = {}): Draft => ({ id, load: b135, plates: [45], reps, rev: 1, ...more });

/** What the exercise view does on ✓ (useLogRow.log): marks the row before its write. */
function tap(sessionId: string, slot: number, d: Deps): Draft {
  const before = rowsOf(sessionId, 'squat', d);
  const rows = pendingRows({ count: Math.max(3, before.length), logged: [], progression: undefined, draftOf: (i) => before[i] ?? null, rebuild: (p) => p, carry: () => null, certain: null, defaultType: 'normal' });
  const r = rows[slot]!;
  const marked = markSubmitted(before, rows, slot, { load: r.load!, reps: r.reps, type: r.type }, makeId);
  writeDrafts(sessionId, slotChanges('squat', before, marked.slots), d.storage);
  return marked.draft;
}

/** Makes the journal write of one row id fail (an IndexedDB write failure), every other write works. */
function failJournalOf(id: string): () => void {
  const put = db.journal.put.bind(db.journal);
  db.journal.put = ((row: { id: string }, ...rest: unknown[]) => (row.id === id ? Promise.reject(new Error('injected write failure')) : (put as (...a: unknown[]) => Promise<unknown>)(row, ...rest))) as unknown as typeof db.journal.put;
  return () => void (db.journal.put = put);
}

describe('SV1 (a): two rapid checks on different rows', () => {
  it('a failed first write never answers for the second row: the second gets its own write', async () => {
    const s = await startWorkout('g', db);
    const d = deps();
    writeDrafts(s.id, slotChanges('squat', [], [draft('a', 8), draft('b', 10)]), d.storage);
    const first = tap(s.id, 0, d);
    const second = tap(s.id, 1, d);
    const restore = failJournalOf('a');
    try {
      const both = await Promise.all([submitRow(s.id, 'squat', first, d), submitRow(s.id, 'squat', second, d)]);
      expect(both).toEqual([false, true]);
    } finally {
      restore();
    }
    expect((await setsOf(s.id, db)).map((x) => [x.id, x.reps])).toEqual([['b', 10]]);
  });

  it('each row is acknowledged only after its own set committed', async () => {
    const s = await startWorkout('g', db);
    const d = deps();
    writeDrafts(s.id, slotChanges('squat', [], [draft('a', 8), draft('b', 10)]), d.storage);
    const first = tap(s.id, 0, d);
    const second = tap(s.id, 1, d);
    const seen: string[][] = [];
    const ack = async () => void seen.push((await setsOf(s.id, db)).map((x) => x.id));
    const acked: Array<Promise<void>> = [];
    await Promise.all([
      submitRow(s.id, 'squat', first, { ...d, onLanded: () => void acked.push(ack()) }),
      submitRow(s.id, 'squat', second, { ...d, onLanded: () => void acked.push(ack()) }),
    ]);
    await Promise.all(acked);
    expect(seen).toHaveLength(2);
    expect(seen[0]).toContain('a');
    expect(seen[1]).toEqual(expect.arrayContaining(['a', 'b']));
  });

  it('the same submission id twice is one write and one set (dedupe only identical ids)', async () => {
    const s = await startWorkout('g', db);
    const d = deps();
    writeDrafts(s.id, slotChanges('squat', [], [draft('a', 8)]), d.storage);
    const first = tap(s.id, 0, d);
    const both = await Promise.all([submitRow(s.id, 'squat', first, d), submitRow(s.id, 'squat', first, d)]);
    expect(both).toEqual([true, true]);
    expect(await setsOf(s.id, db)).toHaveLength(1);
    // Submitted again after it landed: still one set.
    expect(await submitRow(s.id, 'squat', first, d)).toBe(true);
    expect(await setsOf(s.id, db)).toHaveLength(1);
  });

  it('a claim reserves its exercise at once: pending and settle see it before its write starts', async () => {
    const q = createLogQueue();
    const key = logKey('s', 'squat');
    let paint!: () => void;
    const painted = new Promise<void>((r) => (paint = r));
    let wrote = false;
    const claim = q.claim(key, 'a', async () => {
      await painted;
      return q.submit(key, 'a', async () => ((wrote = true), true));
    });
    expect(q.pending(key)).toBe(true);
    expect(q.busy('s')).toBe(true);
    expect(q.busy('other')).toBe(false);
    let settled = false;
    const settle = q.settle('s').then(() => (settled = true));
    // Finish closes the queue while the claim waits for paint: an accepted check still writes.
    q.close('s');
    await Promise.resolve();
    expect(settled).toBe(false);
    paint();
    expect(await claim).toBe(true);
    await settle;
    expect(wrote).toBe(true);
    expect(q.pending(key)).toBe(false);
    expect(q.busy('s')).toBe(false);
  });
});

describe('SV1 (b): Finish reconciles submitted drafts against commit and cancellation receipts', () => {
  it('Finish waits for a check whose write has not started yet, and counts its set', async () => {
    const s = await startWorkout('g', db);
    const d = deps();
    writeDrafts(s.id, slotChanges('squat', [], [draft('a', 8)]), d.storage);
    const first = tap(s.id, 0, d);
    let paint!: () => void;
    const painted = new Promise<void>((r) => (paint = r));
    const key = logKey(s.id, 'squat');
    const claim = d.queue!.claim(key, first.id, async () => {
      await painted;
      return submitRow(s.id, 'squat', first, d);
    });
    let failed: unknown = null;
    const prep = prepareFinish(s.id, d).then((f) => (failed = f));
    await new Promise((r) => setTimeout(r, 0));
    expect(failed).toBeNull();
    paint();
    expect(await claim).toBe(true);
    await prep;
    expect(failed).toEqual([]);
    expect((await setsOf(s.id, db)).map((x) => x.id)).toEqual([first.id]);
  });

  it('a cancelled submission ("Finish without it", maybe in another tab) does not hold Finish', async () => {
    const s = await startWorkout('g', db);
    await logSet({ id: 'kept', sessionId: s.id, exerciseId: 'squat', reps: 8, load: b135 }, db);
    const gone = draft('gone', 10, { submitted: 1 });
    await db.kv.put({ key: DRAFTS_KEY, value: JSON.stringify({ [s.id]: { [rowKey('squat', 0)]: gone } }), at: 1 });
    await db.kv.put({ key: `${LOG_CANCEL_PREFIX}${s.id}:gone`, value: '1', at: 1 });
    expect(await finishWorkout(s.id, db, 2000, undefined, undefined, null)).toMatchObject({ saved: true, sets: 1 });
  });

  it('a committed submission whose mirror copy is stale does not hold Finish', async () => {
    const s = await startWorkout('g', db);
    await logSet({ id: 'done', sessionId: s.id, exerciseId: 'squat', reps: 8, load: b135, rev: 1 }, db);
    await db.kv.put({ key: DRAFTS_KEY, value: JSON.stringify({ [s.id]: { [rowKey('squat', 0)]: draft('done', 8, { submitted: 1 }) } }), at: 1 });
    expect(await finishWorkout(s.id, db, 2000, undefined, undefined, null)).toMatchObject({ saved: true, sets: 1 });
  });

  it('an unsubmitted pending row in the mirror never holds Finish (only checked rows do)', async () => {
    const s = await startWorkout('g', db);
    await logSet({ id: 'done', sessionId: s.id, exerciseId: 'squat', reps: 8, load: b135, rev: 1 }, db);
    await db.kv.put({ key: DRAFTS_KEY, value: JSON.stringify({ [s.id]: { [rowKey('squat', 0)]: draft('idle', 9) } }), at: 1 });
    expect(await finishWorkout(s.id, db, 2000, undefined, undefined, null)).toMatchObject({ saved: true });
  });

  it('another workout\'s submitted draft never holds this Finish', async () => {
    const s = await startWorkout('g', db);
    await logSet({ id: 'done', sessionId: s.id, exerciseId: 'squat', reps: 8, load: b135, rev: 1 }, db);
    await db.kv.put({ key: DRAFTS_KEY, value: JSON.stringify({ other: { [rowKey('squat', 0)]: draft('x', 9, { submitted: 1 }) } }), at: 1 });
    expect(await finishWorkout(s.id, db, 2000, undefined, undefined, null)).toMatchObject({ saved: true });
  });

  it('a failed write in this tab: Finish refuses, "Finish without it" then finishes with the logged sets only', async () => {
    const s = await startWorkout('g', db);
    const d = deps();
    await logSet({ id: 'kept', sessionId: s.id, exerciseId: 'squat', reps: 8, load: b135 }, db);
    writeDrafts(s.id, slotChanges('squat', [], [draft('a', 10)]), d.storage);
    const first = tap(s.id, 0, d);
    const restore = failJournalOf('a');
    try {
      expect(await submitRow(s.id, 'squat', first, d)).toBe(false);
    } finally {
      restore();
    }
    // The mirror (another context's view of it) still holds the checked row.
    await db.kv.put({ key: DRAFTS_KEY, value: JSON.stringify({ [s.id]: { [rowKey('squat', 0)]: { ...first } } }), at: 1 });
    expect((await prepareFinish(s.id, d)).map((f) => f.draft.id)).toEqual(['a']);
    await expect(finishWorkout(s.id, db, 2000, undefined, undefined, null)).rejects.toBeInstanceOf(UnsavedWritesError);
    await discardFailed(s.id, d);
    expect(await finishWorkout(s.id, db, 2000, undefined, undefined, null)).toMatchObject({ saved: true, sets: 1 });
  });
});

describe('SV1 (c): Retry saves exactly what was submitted', () => {
  it('a failed 135 x 10, then the row is edited to 155 x 6: Retry saves 135 x 10, the edit stays as the next row', async () => {
    const s = await startWorkout('g', db);
    const d = deps();
    writeDrafts(s.id, slotChanges('squat', [], [draft('a', 10)]), d.storage);
    const first = tap(s.id, 0, d);
    const restore = failJournalOf('a');
    try {
      expect(await submitRow(s.id, 'squat', first, d)).toBe(false);
    } finally {
      restore();
    }
    // The user edits the failed row (useExerciseRows.writeRow: a new revision, the mark stays).
    const now = rowsOf(s.id, 'squat', d)[0]!;
    saveDraft(s.id, rowKey('squat', 0), { ...now, load: b155, plates: [55], reps: 6, rev: (now.rev ?? 0) + 1 }, d.storage);
    expect(await retryFailed(s.id, d)).toBe(true);
    const sets = await setsOf(s.id, db);
    expect(sets.map((x) => [x.id, x.reps, x.load?.total, x.kind])).toEqual([['a', 10, 135, 'work']]);
    // The edit is never lost: it is the next row, unsubmitted, under a new identity.
    const left = rowsOf(s.id, 'squat', d);
    expect(left).toHaveLength(1);
    expect(left[0]).toMatchObject({ reps: 6, load: b155 });
    expect(left[0]!.id).not.toBe('a');
    expect(left[0]!.submitted).toBeUndefined();
  });

  it('a failed drop set: Retry keeps its set type even after the row was edited', async () => {
    const s = await startWorkout('g', db);
    const d = deps();
    writeDrafts(s.id, slotChanges('squat', [], [draft('a', 10, { type: 'drop' })]), d.storage);
    const first = tap(s.id, 0, d);
    const restore = failJournalOf('a');
    try {
      expect(await submitRow(s.id, 'squat', first, d)).toBe(false);
    } finally {
      restore();
    }
    const now = rowsOf(s.id, 'squat', d)[0]!;
    saveDraft(s.id, rowKey('squat', 0), { ...now, reps: 4, rev: (now.rev ?? 0) + 1 }, d.storage);
    expect(await retryFailed(s.id, d)).toBe(true);
    expect((await setsOf(s.id, db)).map((x) => [x.reps, x.kind])).toEqual([[10, 'drop']]);
  });

  it('an unedited failed row: Retry saves it once, a second Retry writes nothing more', async () => {
    const s = await startWorkout('g', db);
    const d = deps();
    writeDrafts(s.id, slotChanges('squat', [], [draft('a', 10)]), d.storage);
    const first = tap(s.id, 0, d);
    const restore = failJournalOf('a');
    try {
      expect(await submitRow(s.id, 'squat', first, d)).toBe(false);
    } finally {
      restore();
    }
    expect(await retryFailed(s.id, d)).toBe(true);
    expect(await retryFailed(s.id, d)).toBe(true);
    expect((await setsOf(s.id, db)).map((x) => [x.id, x.reps])).toEqual([['a', 10]]);
    expect(rowsOf(s.id, 'squat', d)).toEqual([]);
  });
});
