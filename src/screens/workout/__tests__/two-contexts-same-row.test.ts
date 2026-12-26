// Claim B: "A conflicting journaled Log can be omitted at Finish."
//
// Reasoning from the code. Contexts A and B check the same pending row (one draft id) with other reps.
//   T  the ✓: the row's slot in localStorage and in the drafts' IndexedDB copy (one slot for both).
//   J  the journal entry, stored under the draft id (rowLog.ts:226): one entry for both.
//   S  logSet: the first commits. The second finds a receipt with other values and throws
//      LogConflictError (db/workoutSets.ts:81), with its journal entry left in place.
// Each step is one task or one transaction; the session lock (Web Locks or not) is never asked for by a
// Log. REPRODUCED before the fix, with no write failing, in 8 of these 40 runs: the later ✓ replaced the
// first one's row in its own tab (the `storage` event, drafts.ts mergeFromStorage), so the conflict's rule
// ("this input is kept as the next row") kept the other tab's values and cleared them as saved. The first
// input was in no row; in 2 runs only its journal entry held it, and Finish accepted that by its id and
// deleted it. Both Logs reported success.
// Now: the conflict puts the input itself back as the next row (rowLog.ts keepConflicting) and its journal
// entry goes in the transaction that stores that row; a Log cut off before it could do that is brought back
// from its entry as a set that did not save (adoptJournal); and Finish compares an entry's values with what
// its id saved (workoutFinish.ts), refusing when they differ.
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { drain, freshPhone, interleavings, lb, logSteps, refusePuts, tab, tapLog, type Tab } from './twoContexts';

type Step = 'Ta' | 'Ja' | 'Sa' | 'Tb' | 'Jb' | 'Sb';
const REPS = { a: 8, b: 6 };
type Run = { name: string; ok: boolean[]; saved: number[]; /** The rows each context shows before Finish. */ rows: { a: number[]; b: number[] }; journaled: number[]; finished: boolean; /** The rows Finish keeps for its Undo. */ kept: number[]; first: number; last: number };

let A: Tab;
let B: Tab;
const runs: Run[] = [];

async function run(order: Step[], event: 'now' | 'late'): Promise<Run> {
  await freshPhone(A, B);
  const { id: sid } = await A.workouts.startWorkout('g', A.db);
  // The row was edited before both opened it, so both hold it under one id.
  A.drafts.saveDraft(sid, 'ex@0', { id: `row-${sid}`, load: lb(100), reps: 10, type: 'normal', rev: 1 });
  await drain(A);
  B.rowLog.rowsOf(sid, 'ex');
  const a = logSteps(A, sid, REPS.a);
  const b = logSteps(B, sid, REPS.b);
  const steps: Record<Step, () => unknown> = { Ta: a.tap, Ja: a.journal, Sa: a.set, Tb: b.tap, Jb: b.journal, Sb: b.set };
  for (const step of order) {
    await steps[step]();
    await drain(A, B);
    if (event === 'now') for (const t of [A, B]) t.storageEvent();
  }
  for (const t of [A, B]) t.storageEvent();
  const journaled = (await A.db.journal.toArray()).map((j) => (j.draft as { reps: number }).reps);
  const shown = (t: Tab) => t.rowLog.rowsOf(sid, 'ex').flatMap((r) => (r?.reps ? [r.reps] : []));
  const rows = { a: shown(A), b: shown(B) };
  // Finish in B, as useFinish does.
  const failed = await B.rowLog.prepareFinish(sid);
  const pending = B.pending.snapshotPending(sid);
  const finished = !failed.length && (await B.workouts.finishWorkout(sid, B.db, Date.now(), pending, new Map(), null).then(() => true, () => false));
  const kept = Object.values((JSON.parse(pending.drafts ?? '{}') as Record<string, Record<string, { reps: number }>>)[sid] ?? {}).map((d) => d.reps);
  const taps = order.filter((s) => s[0] === 'T').map((s) => (s === 'Ta' ? REPS.a : REPS.b));
  return {
    name: `${order.join(' ')} (event ${event})`,
    ok: [await a.ok(), await b.ok()],
    saved: (await A.db.sets.toArray()).map((s) => s.reps!),
    rows, journaled, finished, kept, first: taps[0]!, last: taps[1]!,
  };
}

beforeAll(async () => {
  A = await tab();
  B = await tab();
  await A.db.open();
  await B.db.open();
  for (const event of ['now', 'late'] as const) for (const order of interleavings<Step>(['Ta', 'Ja', 'Sa'], ['Tb', 'Jb', 'Sb'])) runs.push(await run(order, event));
}, 300_000);
afterAll(async () => {
  A.db.close();
  B.db.close();
  await A.db.delete();
  vi.unstubAllGlobals();
});

it('tries every order (20), and Finish always ends the workout', () => {
  expect(runs).toHaveLength(40);
  expect(runs.filter((r) => !r.finished).map((r) => r.name)).toEqual([]);
});

it('both inputs end saved, or visible as a row to do in both pages, each once', () => {
  for (const r of runs) {
    expect({ run: r.name, a: [...r.saved, ...r.rows.a].sort(), b: [...r.saved, ...r.rows.b].sort() }).toEqual({ run: r.name, a: [6, 8], b: [6, 8] });
    expect(r.ok).toEqual([true, true]);
  }
});

it('nothing is left in the journal alone, and Finish keeps the row for its Undo', () => {
  expect(runs.filter((r) => r.journaled.length).map((r) => r.name)).toEqual([]);
  expect(runs.filter((r) => [...r.saved, ...r.kept].sort().join() !== '6,8').map((r) => r.name)).toEqual([]);
});

/** B saved 8 under the id; A's 6 is journaled and its tab was killed before the set's own transaction. */
async function cutOff() {
  await freshPhone(A, B);
  const { id: sid } = await A.workouts.startWorkout('g', A.db);
  const log = logSteps(B, sid, 8);
  log.tap();
  await log.journal();
  await log.set();
  const id = log.draft().id;
  await drain(B);
  await B.db.journal.put({ id, sessionId: sid, exerciseId: 'ex', key: 'ex@0', rev: 0, draft: { ...log.draft(), submitted: undefined, sent: undefined, reps: 6 }, at: 1 });
  return { sid, id };
}
const queue = async () => (await import('../../../lib/logQueue')).createLogQueue();

it('a Log cut off between its journal entry and its set: Finish refuses with the row to show, and Try again saves it once', async () => {
  const { sid, id } = await cutOff();
  await expect(B.workouts.finishWorkout(sid, B.db, 2, undefined, undefined, null)).rejects.toBeInstanceOf(B.workouts.UnsavedWritesError);
  const deps = { queue: await queue() };
  const failed = await B.rowLog.failedRows(sid, deps);
  expect(failed.map((f) => [f.draft.id, f.draft.reps])).toEqual([[`${id}~1`, 6]]);
  expect(await B.db.journal.count()).toBe(0);
  expect(await B.rowLog.failedRows(sid, deps)).toHaveLength(1); // listed once however often it is asked
  expect(await B.rowLog.retryFailed(sid, deps)).toBe(true);
  expect((await B.db.sets.toArray()).map((s) => s.reps).sort()).toEqual([6, 8]);
  expect(await B.workouts.finishWorkout(sid, B.db, 3, undefined, undefined, null)).toMatchObject({ saved: true, sets: 2 });
});

it('the same, "Finish without it": the workout ends with the saved set only', async () => {
  const { sid } = await cutOff();
  const deps = { queue: await queue() };
  await B.rowLog.discardFailed(sid, deps, B.rowLog.shownRows(await B.rowLog.failedRows(sid, deps)));
  expect(await B.rowLog.failedRows(sid, deps)).toEqual([]);
  expect(await B.workouts.finishWorkout(sid, B.db, 3, undefined, undefined, null)).toMatchObject({ saved: true, sets: 1 });
});

it('the row cannot be stored: the journal entry stays, and Finish cannot go on', async () => {
  const { sid } = await cutOff();
  const puts = refusePuts();
  puts.mirror = true;
  await expect(B.rowLog.prepareFinish(sid, { queue: await queue() })).rejects.toThrow();
  puts.restore();
  expect(await B.db.journal.count()).toBe(1);
  await expect(B.workouts.finishWorkout(sid, B.db, 2, undefined, undefined, null)).rejects.toBeInstanceOf(B.workouts.UnsavedWritesError);
});

// The review's finding: after a kill the row itself is still in the drafts, holding the journaled values.
const marked = { reps: 6, load: lb(100), type: 'normal' as const, rev: 0, submitted: 0 };
it.each([
  ['the row with its mark', (id: string) => ({ ...marked, id })],
  ['the row already moved on by the other tab, unmarked', (id: string) => ({ id: `${id}~1`, reps: 6, load: lb(100), type: 'normal' as const, rev: 0 })],
] as const)('cut off with %s still in the drafts: it stays a set that did not save, and Finish asks', async (_name, row) => {
  const { sid, id } = await cutOff();
  B.drafts.saveDraft(sid, 'ex@0', row(id));
  await drain(B);
  const deps = { queue: await queue() };
  const failed = await B.rowLog.prepareFinish(sid, deps);
  expect(failed.map((f) => [f.draft.id, f.draft.reps])).toEqual([[`${id}~1`, 6]]);
  expect(await B.db.journal.count()).toBe(0);
  expect(await B.rowLog.retryFailed(sid, deps)).toBe(true);
  expect((await B.db.sets.toArray()).map((s) => s.reps).sort()).toEqual([6, 8]);
  expect(B.rowLog.rowsOf(sid, 'ex')).toEqual([]);
});

it('cut off, the row edited since its ✓: Try again saves what was checked, the edit is the next row, every id once', async () => {
  const { sid, id } = await cutOff();
  B.drafts.saveDraft(sid, 'ex@0', { ...marked, id, reps: 9, rev: 1, sent: { load: lb(100), reps: 6, type: 'normal', at: 5 } });
  await drain(B);
  const deps = { queue: await queue() };
  expect((await B.rowLog.prepareFinish(sid, deps)).map((f) => [f.draft.id, f.draft.sent?.reps])).toEqual([[`${id}~1`, 6]]);
  expect(B.rowLog.rowsOf(sid, 'ex')).toHaveLength(1);
  expect(await B.rowLog.retryFailed(sid, deps)).toBe(true);
  expect((await B.db.sets.toArray()).map((s) => s.reps).sort()).toEqual([6, 8]);
  expect(B.rowLog.rowsOf(sid, 'ex').map((r) => [r?.id, r?.reps, r?.submitted])).toEqual([[`${id}~2`, 9, undefined]]);
});

it('a live conflict is told once, by the tab whose input was put back, and its row is known until it is logged', async () => {
  const { returnedExercises } = await import('../rowConflicts');
  await freshPhone(A, B);
  const { id: sid } = await A.workouts.startWorkout('g', A.db);
  A.drafts.saveDraft(sid, 'ex@0', { id: `row-${sid}`, load: lb(100), reps: 10, type: 'normal', rev: 1 });
  await drain(A);
  B.rowLog.rowsOf(sid, 'ex');
  const told: string[] = [];
  const mine = tapLog(A, sid, 'ex', 8);
  await drain(A, B);
  expect(await B.rowLog.submitRow(sid, 'ex', tapLog(B, sid, 'ex', 6), { onConflict: () => told.push('B') })).toBe(true);
  expect(returnedExercises(sid)).toEqual(new Set());
  expect(await A.rowLog.submitRow(sid, 'ex', mine, { onConflict: () => told.push('A'), onLanded: () => told.push('landed') })).toBe(true);
  expect(told).toEqual(['A']);
  A.storageEvent();
  B.storageEvent();
  expect(returnedExercises(sid)).toEqual(new Set(['ex']));
  const row = B.rowLog.rowsOf(sid, 'ex').find((r) => r?.reps === 8)!;
  expect(await B.rowLog.submitRow(sid, 'ex', { ...row, submitted: row.rev })).toBe(true);
  B.storageEvent();
  expect(returnedExercises(sid)).toEqual(new Set());
});

it('an entry with nothing to log under a saved id (no app path writes one) never keeps Finish from ending the workout', async () => {
  const { sid, id } = await cutOff();
  const e = (await B.db.journal.get(id))!;
  await B.db.journal.put({ ...e, draft: { ...e.draft, reps: 0 } });
  expect(await B.rowLog.prepareFinish(sid, { queue: await queue() })).toEqual([]);
  expect(await B.workouts.finishWorkout(sid, B.db, 2, undefined, undefined, null)).toMatchObject({ saved: true, sets: 1 });
});
