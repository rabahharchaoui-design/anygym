// Claim B: "A conflicting journaled Log can be omitted at Finish."
//
// Reasoning from the code. Contexts A and B check the same pending row (one draft id) with other reps.
//   T  the ✓: the row's slot in localStorage and in the drafts' IndexedDB copy (one slot for both).
//   J  the journal entry, stored under the draft id (rowLog.ts:226): one entry for both.
//   S  logSet: the first commits. The second finds a receipt with other values and throws
//      LogConflictError (db/workoutSets.ts:81), with its journal entry left in place.
// Each step is one task or one transaction; the session lock (Web Locks or not) is never asked for by a
// Log. The conflict's rule (rowLog.ts:232-238): "this input is kept as the next row". But what is kept
// is whatever THIS context's drafts hold at that slot, and the later ✓ of the other context has
// replaced that: its `storage` event overwrites a row stored and not changed since (drafts.ts:60). The
// reconcile (rowLog.ts:254) then finds the other context's values, judges them saved, and clears them.
// Nothing holds the first ✓'s values but, in some orders, the journal entry; adoptJournal skips it
// because its id is committed (rowLog.ts:85), Finish accepts it by id (workoutFinish.ts:123) and
// deletes it (:155). submitRow resolves true, so nobody is told. REACHABLE, with no write failing.
// It needs the first ✓ to be written after the second context's ✓ (its write waits for paint, which a
// browser stops in a tab that is not visible) and the event delivered, which is the normal case.
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { drain, freshPhone, interleavings, lb, logSteps, tab, type Tab } from './twoContexts';

type Step = 'Ta' | 'Ja' | 'Sa' | 'Tb' | 'Jb' | 'Sb';
const REPS = { a: 8, b: 6 };
type Run = { name: string; ok: boolean[]; saved: number[]; rows: number[]; journaled: number[]; finished: boolean; journalAfter: number; first: number; last: number };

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
  // Finish in B, as useFinish does.
  const failed = await B.rowLog.prepareFinish(sid);
  const rows = [...A.rowLog.rowsOf(sid, 'ex'), ...B.rowLog.rowsOf(sid, 'ex')].flatMap((r) => (r?.reps ? [r.reps] : []));
  const finished = !failed.length && (await B.workouts.finishWorkout(sid, B.db, Date.now(), B.pending.snapshotPending(sid), new Map(), null).then(() => true, () => false));
  const taps = order.filter((s) => s[0] === 'T').map((s) => (s === 'Ta' ? REPS.a : REPS.b));
  return {
    name: `${order.join(' ')} (event ${event})`,
    ok: [await a.ok(), await b.ok()],
    saved: (await A.db.sets.toArray()).map((s) => s.reps!),
    rows, journaled, finished, journalAfter: await A.db.journal.count(), first: taps[0]!, last: taps[1]!,
  };
}

/** Neither saved nor kept as a row in either context. */
const gone = (r: Run, reps: number) => !r.saved.includes(reps) && !r.rows.includes(reps);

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

it('the later ✓ is never lost: it is saved or kept as the next row, and no set is saved twice', () => {
  expect(runs.filter((r) => gone(r, r.last)).map((r) => r.name)).toEqual([]);
  expect(runs.filter((r) => !r.saved.length || new Set(r.saved).size !== r.saved.length).map((r) => r.name)).toEqual([]);
});

it('values are gone only when the row was replaced: never while the storage event has not arrived', () => {
  expect(runs.filter((r) => r.name.endsWith('(event late)') && gone(r, r.first)).map((r) => r.name)).toEqual([]);
});

// THE DEFECT (REPRODUCED). Correct: the values of the earlier ✓ stay as the next row (the rule of
// rowLog.ts:232), or its Log says it did not save. Today both Logs report success.
it.fails('values checked in either context are saved, kept as a row, or reported as not saved', () => {
  expect(runs.filter((r) => r.ok.every(Boolean) && gone(r, r.first)).map((r) => r.name)).toEqual([]);
});

// The state the claim describes. Correct: Finish refuses (or brings the row back) while a journal entry
// holds values its committed set does not. Today it accepts the entry by id and deletes it.
it.fails('Finish never deletes a journal entry that is the only copy of checked values', () => {
  expect(runs.filter((r) => r.finished && r.journalAfter === 0 && r.journaled.some((reps) => gone(r, reps))).map((r) => r.name)).toEqual([]);
});
