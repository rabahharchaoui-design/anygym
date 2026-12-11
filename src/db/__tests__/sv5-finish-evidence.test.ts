// PLAN SV5 (A1): Finish counts a submitted draft from the durable mirror as saved only by SV2's
// evidence rule (receiptOf + reconcileRows): the same values under its id, or its payload in the
// saved write's lineage at a revision no newer than the saved one. Never the id alone.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { finishWorkout, logSet, startWorkout, UnsavedWritesError } from '../workouts';
import { DRAFTS_KEY, type Draft } from '../../lib/drafts';
import { draftFp, rowKey } from '../../lib/setTable';
import { cancelKey } from '../rowReceipts';

let db: AnyGymDB;
beforeEach(async () => {
  db = new AnyGymDB(`sv5-finish-evidence-${crypto.randomUUID()}`);
  await db.open();
});
afterEach(async () => { await db.delete(); });

const load = (total: number) => ({ kind: 'single' as const, unit: 'lb' as const, total });
const mirror = (sessionId: string, d: Draft) => db.kv.put({ key: DRAFTS_KEY, value: JSON.stringify({ [sessionId]: { [rowKey('lift', 0)]: d } }), at: 1 });

it('finishes when the set saved under the id holds exactly what was submitted', async () => {
  const s = await startWorkout('g', db, 1000);
  await logSet({ id: 'r1', sessionId: s.id, exerciseId: 'lift', reps: 10, load: load(53), rev: 1 }, db);
  await mirror(s.id, { id: 'r1', load: load(53), reps: 10, type: 'normal', rev: 1, submitted: 1 });
  expect(await finishWorkout(s.id, db, 2000, undefined, undefined, null)).toMatchObject({ saved: true, sets: 1 });
});

it('judges what the check submitted (sent), not edits made to the row since', async () => {
  const s = await startWorkout('g', db, 1000);
  await logSet({ id: 'r1', sessionId: s.id, exerciseId: 'lift', reps: 10, load: load(53), rev: 1 }, db);
  // Edited to 80 lb while its write ran: the 80 is a pending row, never an unsaved set.
  await mirror(s.id, { id: 'r1', load: load(80), reps: 10, type: 'normal', rev: 2, submitted: 1, sent: { load: load(53), reps: 10, type: 'normal', at: 5 } });
  expect(await finishWorkout(s.id, db, 2000, undefined, undefined, null)).toMatchObject({ saved: true, sets: 1 });
});

it('finishes when the submitted payload is in the saved write\'s lineage at an older revision', async () => {
  const s = await startWorkout('g', db, 1000);
  const older: Draft = { id: 'r1', load: load(73), reps: 10, type: 'normal', rev: 1, submitted: 1 };
  // Another tab saved the row's newer input (rev 2, 75 lb) whose lineage holds the 73 lb payload.
  await logSet({ id: 'r1', sessionId: s.id, exerciseId: 'lift', reps: 10, load: load(75), rev: 2, ancestors: [draftFp(older)!] }, db);
  await mirror(s.id, older);
  expect(await finishWorkout(s.id, db, 2000, undefined, undefined, null)).toMatchObject({ saved: true, sets: 1 });
});

it('refuses when the lineage holds the payload but the submission is newer than the saved write', async () => {
  const s = await startWorkout('g', db, 1000);
  const newer: Draft = { id: 'r1', load: load(73), reps: 10, type: 'normal', rev: 3, submitted: 3 };
  await logSet({ id: 'r1', sessionId: s.id, exerciseId: 'lift', reps: 10, load: load(75), rev: 2, ancestors: [draftFp(newer)!] }, db);
  await mirror(s.id, newer);
  await expect(finishWorkout(s.id, db, 2000, undefined, undefined, null)).rejects.toBeInstanceOf(UnsavedWritesError);
  expect((await db.sessions.get(s.id))?.endedAt).toBeUndefined();
});

it('lets "Finish without it" (its cancellation) resolve a submission other values were saved over', async () => {
  const s = await startWorkout('g', db, 1000);
  await logSet({ id: 'r1', sessionId: s.id, exerciseId: 'lift', reps: 10, load: load(53), rev: 1 }, db);
  await mirror(s.id, { id: 'r1', load: load(73), reps: 10, type: 'normal', rev: 1, submitted: 1 });
  await db.kv.put({ key: cancelKey(s.id, 'r1'), value: '1', at: 1 });
  expect(await finishWorkout(s.id, db, 2000, undefined, undefined, null)).toMatchObject({ saved: true, sets: 1 });
});
