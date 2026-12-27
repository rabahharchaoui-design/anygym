// Claim A: "Finish can miss a set checked in another app context."
//
// Reasoning from the code. Context A checks a row; context B finishes the workout.
//   T  the ✓ (useLogRow.ts:51-54): marked submitted in A's memory, in localStorage, and (persistRows,
//      lib/drafts.ts:85) in the drafts' IndexedDB copy, a readwrite transaction created in that task.
//   J  after paint (useLogRow.ts:65): the journal entry (rowLog.ts:223).
//   S  the set's own transaction (db/workoutSets.ts:76), which refuses an ended workout (:105).
//   P1 P2  B's checks (rowLog.prepareFinish): the drafts' copy, then the journal and receipts.
//   F  B's Finish transaction (workoutFinish.ts:117): reads the journal (:122) and the copy (:128) again.
//   C  B clears the workout's drafts.
// Locks: Finish holds the session lock (db/sessionLock.ts, Web Locks, or a queue inside one page where
// Web Locks is missing), but a Log never asks for it (only corrections of saved sets do), so the lock
// orders nothing here, with or without Web Locks. What does is IndexedDB: overlapping readwrite
// transactions run whole, in creation order. So these steps are the complete set of critical steps,
// and two of them mixing inside one transaction cannot happen (excluded).
//   J before F: F sees the journal and refuses. T before F with the copy stored: F sees it and refuses.
//   T before F with the copy's write FAILED and J not yet written: nothing in IndexedDB says a set was
//   checked. localStorage still tells B's checks, but Finish's transaction does not read it, and a
//   localStorage that refused too tells nobody. F commits, then S finds the workout ended. REACHABLE.
// J waits for two animation frames, which a browser stops in a tab that is not visible, so the gap
// before J is as long as the lifter looks at the other tab, not just a few milliseconds.
//
// Finish cannot know of a ✓ that only another tab's memory holds, so the set stays out of the workout.
// What the fix closes is the silence: "Could not save that set" was said to a screen already gone (an
// ended workout leaves for Today). Now that screen waits for its Log and Today says it (endedUnsaved.ts,
// asked here after every order; on screen: tests/two-contexts.spec.ts). And a hidden page no longer waits
// for frames before J (ui/afterPaint.ts idleAfterPaint), so leaving a tab closes the gap.
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { drain, freshPhone, holdTransaction, interleavings, logSteps, RECONCILE, refusePuts, tab, tapLog, type Tab } from './twoContexts';

type Step = 'T' | 'J' | 'S' | 'P1' | 'P2' | 'F' | 'C';
/** Which of A's writes fail, and whether the browser delivers its `storage` event at once or only at the end. */
type Fault = { local: boolean; mirror: boolean; journal: boolean; event: 'now' | 'late' };
type Run = { order: Step[]; fault: Fault; name: string; finished: boolean; refused: boolean; ok: boolean; saved: number[]; journaled: number[]; rowKept: boolean; /** What A counts for Today's message when it leaves the ended workout. */ told: number; sessionId: string };

let A: Tab;
let B: Tab;
/** The module of context A (its own memory), taken as A was made. */
let ended: typeof import('../endedUnsaved');
let handover: typeof import('../../today/endedHandover');
let puts: ReturnType<typeof refusePuts>;
const runs: Run[] = [];

async function run(order: Step[], fault: Fault): Promise<Run> {
  const phone = await freshPhone(A, B);
  const { id: sid } = await A.workouts.startWorkout('g', A.db);
  expect(await A.rowLog.submitRow(sid, 'ex', tapLog(A, sid, 'ex', 8))).toBe(true); // one set is saved already
  await drain(A, B);
  B.rowLog.rowsOf(sid, 'ex'); // B has the workout open
  const log = logSteps(A, sid, 6);
  let hold: ReturnType<typeof holdTransaction>;
  let check: ReturnType<Tab['rowLog']['prepareFinish']>;
  let finished = false;
  let refused = false;
  const steps: Record<Step, () => unknown> = {
    T: async () => {
      phone.refuse = fault.local;
      puts.mirror = fault.mirror;
      log.tap();
      phone.refuse = false;
      await drain(A);
      puts.mirror = false;
    },
    J: async () => {
      puts.journal = fault.journal;
      await log.journal();
      puts.journal = false;
    },
    S: log.set,
    P1: () => {
      hold = holdTransaction(B, RECONCILE);
      check = B.rowLog.prepareFinish(sid);
      return hold.arrived;
    },
    P2: async () => {
      hold.open();
      refused = (await check).length > 0;
    },
    F: () =>
      B.workouts.finishWorkout(sid, B.db, Date.now(), B.pending.snapshotPending(sid), new Map(), null).then(
        () => (finished = true),
        (err: unknown) => {
          expect(err).toBeInstanceOf(B.workouts.UnsavedWritesError);
          refused = true;
        },
      ),
    C: () => B.drafts.clearSessionDrafts(sid),
  };
  for (const step of order) {
    if (refused && (step === 'F' || step === 'C')) continue; // useFinish stops and asks
    await steps[step]();
    await drain(A, B);
    if (fault.event === 'now') for (const t of [A, B]) t.storageEvent();
  }
  for (const t of [A, B]) t.storageEvent();
  const faults = [fault.local && 'localStorage', fault.mirror && 'mirror', fault.journal && 'journal'].filter(Boolean).join('+') || 'nothing';
  return {
    told: (await ended.settleEnded(sid)).length, order, fault, finished, refused, sessionId: sid,
    name: `${order.join(' ')} (${faults} fails, event ${fault.event})`,
    ok: await log.ok(),
    saved: (await A.db.sets.toArray()).map((s) => s.reps!).sort((a, b) => a - b),
    journaled: (await A.db.journal.toArray()).map((j) => (j.draft as { reps: number }).reps),
    rowKept: A.rowLog.rowsOf(sid, 'ex').some((r) => r?.id === log.draft().id && r.reps === 6 && r.submitted !== undefined),
  };
}

const before = (r: Run, x: Step, y: Step) => r.order.indexOf(x) < r.order.indexOf(y);
/** The workout was saved without the set. */
const leftOut = (r: Run) => r.finished && !r.saved.includes(6);

beforeAll(async () => {
  puts = refusePuts();
  A = await tab();
  ended = await import('../endedUnsaved'); // before B: the same modules as A
  handover = await import('../../today/endedHandover');
  B = await tab();
  await A.db.open();
  await B.db.open();
  for (const journal of [false, true]) for (const local of [false, true]) for (const mirror of [false, true]) for (const event of ['now', 'late'] as const)
    for (const order of interleavings<Step>(['T', 'J', 'S'], ['P1', 'P2', 'F', 'C'])) runs.push(await run(order, { local, mirror, journal, event }));
}, 300_000);
afterAll(async () => {
  puts.restore();
  A.db.close();
  B.db.close();
  await A.db.delete();
  vi.unstubAllGlobals();
});

it('tries every order (35) under every fault (16), and each ends with Finish done or refused', () => {
  expect(runs).toHaveLength(560);
  expect(runs.filter((r) => r.finished === r.refused).map((r) => r.name)).toEqual([]);
});

it('a set is acknowledged only when it is saved, and the earlier set is never touched', () => {
  expect(runs.filter((r) => r.ok !== r.saved.includes(6)).map((r) => r.name)).toEqual([]);
  expect(runs.filter((r) => !r.saved.includes(8)).map((r) => r.name)).toEqual([]);
});

it('a refused Finish loses nothing: the set is saved, or its row is kept as not saved', () => {
  expect(runs.filter((r) => r.refused && !r.saved.includes(6) && !r.rowKept).map((r) => r.name)).toEqual([]);
});

it('the drafts copy or the journal stored before Finish always stops it (guards: workoutFinish.ts:122 and :128)', () => {
  const guarded = runs.filter((r) => (before(r, 'T', 'F') && !r.fault.mirror) || (before(r, 'J', 'F') && !r.fault.journal));
  expect(guarded.length).toBeGreaterThan(0);
  expect(guarded.filter(leftOut).map((r) => r.name)).toEqual([]);
});

it('left out by Finish, the values are still in the journal: Undo of Finish brings the row back and Try again saves it once', async () => {
  const r = await run(['T', 'P1', 'P2', 'F', 'C', 'J', 'S'], { local: true, mirror: true, journal: false, event: 'now' });
  if (leftOut(r)) {
    expect(r.journaled).toEqual([6]);
    expect((await B.workouts.reopenWorkoutWithPending(r.sessionId, undefined, B.db)).ok).toBe(true);
    B.rowLog.rowsOf(r.sessionId, 'ex');
    expect((await B.rowLog.failedRows(r.sessionId, { queue: (await import('../../../lib/logQueue')).createLogQueue() })).map((f) => f.draft.reps)).toEqual([6]);
    expect(await B.rowLog.retryFailed(r.sessionId, { queue: (await import('../../../lib/logQueue')).createLogQueue() })).toBe(true);
  }
  expect((await B.db.sets.toArray()).map((s) => s.reps!).sort((a, b) => a - b)).toEqual([6, 8]);
});

// REPRODUCED before the fix (30 orders with the journal working), silently. Now the person is told in every one.
it('a set left out of the saved workout is always told on Today, counted once', () => {
  expect(runs.filter(leftOut).length).toBeGreaterThan(0);
  expect(runs.filter((r) => leftOut(r) && r.told !== 1).map((r) => r.name)).toEqual([]);
});

it('and nothing is told when every checked set is in the workout', () => {
  expect(runs.filter((r) => r.finished && !leftOut(r) && r.told !== 0).map((r) => r.name)).toEqual([]);
});

it('leaving waits for a running Log, never past the limit: then only what the database does not hold counts', async () => {
  await freshPhone(A, B);
  const { id: sid } = await A.workouts.startWorkout('g', A.db);
  const log = logSteps(A, sid, 6);
  log.tap();
  await log.journal(); // the set's own write hangs
  expect(await ended.settleEnded(sid, {}, 20)).toHaveLength(1);
  await log.set();
  expect(await ended.settleEnded(sid, {}, 1000)).toHaveLength(0);
});

it('says it in plain words', () => {
  expect(ended.endedText(1, false)).toBe('1 set did not save. It is not in this workout.');
  expect(ended.endedText(2, false)).toBe('2 sets did not save. They are not in this workout.');
  expect(ended.endedText(1, true)).toBe('1 set did not save. That workout was discarded.');
});

it('the limit passed on a write that had committed already: the database says so, and nothing is told', async () => {
  await freshPhone(A, B);
  const { id: sid } = await A.workouts.startWorkout('g', A.db);
  const log = logSteps(A, sid, 6);
  log.tap();
  await log.journal();
  // The set is in the database; this tab's own write has not come back.
  await B.workouts.logSet({ id: log.draft().id, sessionId: sid, exerciseId: 'ex', reps: 6, load: log.draft().load!, rev: log.draft().submitted! }, B.db);
  expect(await ended.settleEnded(sid, {}, 20)).toHaveLength(0);
  await log.set();
});

it('the database cannot be read: no number is made up from the drafts; a Log that failed on the ended workout is known', async () => {
  await freshPhone(A, B);
  const { id: sid } = await A.workouts.startWorkout('g', A.db);
  expect(await A.rowLog.submitRow(sid, 'ex', tapLog(A, sid, 'ex', 8))).toBe(true);
  tapLog(A, sid, 'ex', 6);
  await drain(A);
  const stuck = { db: { journal: { where: () => ({ equals: () => ({ filter: () => ({ toArray: () => new Promise(() => undefined) }) }) }) } } as unknown as Tab['db'] };
  expect(await ended.settleEnded(sid, stuck, 20, 20)).toHaveLength(0);
  await B.workouts.finishWorkout(sid, B.db, 2, undefined, undefined, null).catch(() => undefined);
  await A.db.sessions.update(sid, { endedAt: 2 });
  expect(await A.rowLog.submitRow(sid, 'ex', A.rowLog.rowsOf(sid, 'ex')[0]!)).toBe(false);
  expect(await ended.settleEnded(sid, stuck, 20, 20)).toHaveLength(1);
});

it('Today is told by the failed Log itself, without the workout on screen: once, and again only after the workout was opened again', async () => {
  await freshPhone(A, B);
  const { id: sid } = await A.workouts.startWorkout('g', A.db);
  expect(await A.rowLog.submitRow(sid, 'ex', tapLog(A, sid, 'ex', 8))).toBe(true);
  const row = tapLog(A, sid, 'ex', 6);
  await drain(A);
  await A.db.sessions.update(sid, { endedAt: 2 });
  expect(await A.rowLog.submitRow(sid, 'ex', row)).toBe(false);
  await vi.waitFor(() => expect(handover.heldEnded()).toBe('1 set did not save. It is not in this workout.'));
  expect(handover.takeEnded()).not.toBeNull();
  await ended.tellEnded(sid);
  expect(handover.heldEnded()).toBeNull(); // told once
  // Undo of that Finish, and it ends once more without the set.
  await A.db.sessions.update(sid, { endedAt: undefined });
  await ended.tellEnded(sid);
  expect(handover.heldEnded()).toBeNull(); // open: nothing to say
  ended.openedAgain(sid);
  await A.db.sessions.update(sid, { endedAt: 3 });
  await ended.tellEnded(sid);
  expect(handover.takeEnded()).toBe('1 set did not save. It is not in this workout.');
});
