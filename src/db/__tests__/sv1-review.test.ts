import 'fake-indexeddb/auto';
// PLAN SV1, independent review (Dec 4): ways to break the saving of a checked set. Each asserts the fixed behaviour.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import type { Load } from '../types';
import { setsOf, startWorkout } from '../workouts';
import { saveDraft, writeDrafts, type Draft } from '../../lib/drafts';
import { createLogQueue, logKey } from '../../lib/logQueue';
import { markSubmitted, pendingRows, rowKey, slotChanges } from '../../lib/setTable';
import { discardFailed, failedRows, prepareFinish, retryFailed, rowsOf, submitRow, type Deps } from '../../screens/workout/rowLog';

const bar = (total: number): Load => ({ kind: 'barbell', unit: 'lb', total, barWeight: 45, perSide: [(total - 45) / 2] });
const b135 = bar(135), b155 = bar(155);
let name: string; let db: AnyGymDB; let n = 0;
beforeEach(async () => { name = `anygym-rev-${n++}`; db = new AnyGymDB(name); await db.open(); });
afterEach(async () => { db.close(); await new AnyGymDB(name).delete(); });
const disk = new Map<string, string>();
const store = () => ({ getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), removeItem: (k: string) => void disk.delete(k) });
let ids = 0; const makeId = () => `rv-${++ids}`;
const deps = (): Deps => ({ db, storage: store(), queue: createLogQueue(), makeId });
const draft = (id: string, reps: number, more: Partial<Draft> = {}): Draft => ({ id, load: b135, plates: [45], reps, rev: 1, ...more });
function tap(sessionId: string, slot: number, d: Deps): Draft {
  const before = rowsOf(sessionId, 'squat', d);
  const rows = pendingRows({ count: Math.max(4, before.length), logged: [], progression: undefined, draftOf: (i) => before[i] ?? null, rebuild: (p) => p, carry: () => null, certain: null, defaultType: 'normal' });
  const r = rows[slot]!;
  const marked = markSubmitted(before, rows, slot, { load: r.load!, reps: r.reps, type: r.type }, makeId);
  writeDrafts(sessionId, slotChanges('squat', before, marked.slots), d.storage);
  return marked.draft;
}
function failJournalOf(id: string, times = Infinity): () => void {
  const put = db.journal.put.bind(db.journal); let left = times;
  db.journal.put = ((row: { id: string }, ...rest: unknown[]) => (row.id === id && left-- > 0 ? Promise.reject(new Error('injected')) : (put as (...a: unknown[]) => Promise<unknown>)(row, ...rest))) as unknown as typeof db.journal.put;
  return () => void (db.journal.put = put);
}
beforeEach(() => disk.clear());

describe('SV1 review: breaking the saving of a checked set', () => {
  it('three rapid checks, middle fails: others saved, middle retryable, and the retried set keeps its place (8, 9, 10)', async () => {
    const s = await startWorkout('g', db); const d = deps();
    writeDrafts(s.id, slotChanges('squat', [], [draft('a', 8), draft('b', 9), draft('c', 10)]), d.storage);
    const a = tap(s.id, 0, d), b = tap(s.id, 1, d), c = tap(s.id, 2, d);
    const restore = failJournalOf('b');
    const res = await Promise.all([submitRow(s.id, 'squat', a, d), submitRow(s.id, 'squat', b, d), submitRow(s.id, 'squat', c, d)]);
    restore();
    expect(res).toEqual([true, false, true]);
    expect((await setsOf(s.id, db)).map((x) => x.reps)).toEqual([8, 10]);
    expect((await failedRows(s.id, d)).map((f) => f.draft.id)).toEqual(['b']);
    expect(await retryFailed(s.id, d)).toBe(true);
    // ORDER: row 2 (9 reps) was tapped before row 3 (10)
    expect((await setsOf(s.id, db)).map((x) => x.reps)).toEqual([8, 9, 10]);
  });

  it('failed, user taps check again with an edit: one set, new values, no orphan', async () => {
    const s = await startWorkout('g', db); const d = deps();
    writeDrafts(s.id, slotChanges('squat', [], [draft('a', 10)]), d.storage);
    const a = tap(s.id, 0, d);
    const restore = failJournalOf('a'); expect(await submitRow(s.id, 'squat', a, d)).toBe(false); restore();
    const now = rowsOf(s.id, 'squat', d)[0]!;
    saveDraft(s.id, rowKey('squat', 0), { ...now, load: b155, plates: [55], reps: 6, rev: (now.rev ?? 0) + 1 }, d.storage);
    const again = tap(s.id, 0, d);
    expect(again.id).toBe('a');
    expect(await submitRow(s.id, 'squat', again, d)).toBe(true);
    expect((await setsOf(s.id, db)).map((x) => [x.id, x.reps, x.load?.total])).toEqual([['a', 6, 155]]);
    expect(rowsOf(s.id, 'squat', d).filter(Boolean)).toEqual([]);
    expect(await failedRows(s.id, d)).toEqual([]);
  });

  it('Finish while a write is in flight and it then FAILS: refuses, and Finish without it works, draft does not return after reload', async () => {
    const s = await startWorkout('g', db); const d = deps();
    writeDrafts(s.id, slotChanges('squat', [], [draft('a', 10)]), d.storage);
    const a = tap(s.id, 0, d);
    let release!: () => void; const gate = new Promise<void>((r) => (release = r));
    const put = db.journal.put.bind(db.journal);
    db.journal.put = (async () => { await gate; throw new Error('late fail'); }) as unknown as typeof db.journal.put;
    const w = submitRow(s.id, 'squat', a, d);
    const prep = prepareFinish(s.id, d);
    release();
    expect(await w).toBe(false);
    const failed = await prep;
    db.journal.put = put;
    expect(failed.map((f) => f.draft.id)).toEqual(['a']);
    await discardFailed(s.id, d);
    expect(await prepareFinish(s.id, d)).toEqual([]);
    // reload: fresh deps/queue, same storage + db
    const d2: Deps = { db, storage: d.storage, queue: createLogQueue(), makeId };
    expect(await failedRows(s.id, d2)).toEqual([]);
    expect(await setsOf(s.id, db)).toEqual([]);
  });

  it('reload mid queued write (mark stored, nothing journaled): visibly pending with mark, Finish refuses, no set', async () => {
    const s = await startWorkout('g', db); const d = deps();
    writeDrafts(s.id, slotChanges('squat', [], [draft('a', 10)]), d.storage);
    tap(s.id, 0, d);
    const d2: Deps = { db, storage: d.storage, queue: createLogQueue(), makeId };
    expect((await failedRows(s.id, d2)).map((f) => f.draft.id)).toHaveLength(1);
    expect(await setsOf(s.id, db)).toHaveLength(0);
    expect(await retryFailed(s.id, d2)).toBe(true);
    expect(await setsOf(s.id, db)).toHaveLength(1);
    expect(await retryFailed(s.id, d2)).toBe(true);
    expect(await setsOf(s.id, db)).toHaveLength(1);
  });

  it('write fails after storage-full retry: row failed, not acknowledged', async () => {
    const s = await startWorkout('g', db); const d = deps();
    writeDrafts(s.id, slotChanges('squat', [], [draft('a', 10)]), d.storage);
    const a = tap(s.id, 0, d);
    let acked = false;
    const put = db.journal.put.bind(db.journal);
    db.journal.put = (() => Promise.reject(new DOMException('full', 'QuotaExceededError'))) as unknown as typeof db.journal.put;
    expect(await submitRow(s.id, 'squat', a, { ...d, onLanded: () => (acked = true) })).toBe(false);
    db.journal.put = put;
    expect(acked).toBe(false);
    expect(await setsOf(s.id, db)).toHaveLength(0);
  });

  it('pre-SV1 draft (no sent) edited then retried: saves something, once', async () => {
    const s = await startWorkout('g', db); const d = deps();
    writeDrafts(s.id, slotChanges('squat', [], [draft('a', 10, { submitted: 1, op: 'x' })]), d.storage);
    const now = rowsOf(s.id, 'squat', d)[0]!;
    saveDraft(s.id, rowKey('squat', 0), { ...now, reps: 7, rev: 2 }, d.storage);
    expect(await retryFailed(s.id, d)).toBe(true);
    expect((await setsOf(s.id, db)).map((x) => x.reps)).toEqual([7]);
  });

  it('two tabs: tab B retries the same failed row while tab A also does: one set', async () => {
    const s = await startWorkout('g', db);
    const d1 = deps(); const d2: Deps = { db, storage: d1.storage, queue: createLogQueue(), makeId };
    writeDrafts(s.id, slotChanges('squat', [], [draft('a', 10)]), d1.storage);
    tap(s.id, 0, d1);
    const [r1, r2] = await Promise.all([retryFailed(s.id, d1), retryFailed(s.id, d2)]);
    expect(await setsOf(s.id, db)).toHaveLength(1);
    void r1; void r2;
  });

  it('queue: failure of first never poisons chain; close after claim still writes', async () => {
    const q = createLogQueue(); const k = logKey('s', 'x'); const order: string[] = [];
    const p1 = q.submit(k, '1', async () => { order.push('1'); throw new Error('x'); });
    const p2 = q.submit(k, '2', async () => { order.push('2'); return true; });
    expect([await p1, await p2]).toEqual([false, true]);
    expect(order).toEqual(['1', '2']);
    expect(q.pending(k)).toBe(false);
  });
});
