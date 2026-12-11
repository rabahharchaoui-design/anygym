// PLAN SV5 (review): from any state Finish can end without a reload. A submitted row held only in
// the drafts' IndexedDB copy is brought into this tab's drafts by failedRows (prepareFinish, and the
// sheet's Try again and "Finish without it"), then judged by SV2's reconcile: other values saved
// under its id keep it as the next row; no saved set lists it as failed with both ways out.
// The app database and a stubbed phone localStorage, so the drafts mirror works as on the phone.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { db } from '../schema';
import type { Load } from '../types';
import { deleteSetToken, finishWorkout, logSet, setsOf, startWorkout, UnsavedWritesError } from '../workouts';
import { DRAFTS_KEY, sessionDrafts, type Draft } from '../../lib/drafts';
import { discardFailed, prepareFinish, retryFailed, shownRows } from '../../screens/workout/rowLog';
import { logQueue } from '../../lib/logQueue';

const bar = (total: number): Load => ({ kind: 'barbell', unit: 'lb', total, barWeight: 45, perSide: [(total - 45) / 2] });

beforeEach(async () => {
  const disk = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), removeItem: (k: string) => void disk.delete(k) });
  await db.open();
  await Promise.all(db.tables.map((t) => t.clear()));
});
afterEach(() => vi.unstubAllGlobals());

/** Only the drafts' IndexedDB copy holds this submitted row (this tab's localStorage never got it). */
const mirrorOnly = (sessionId: string, d: Draft, slot = 0) => db.kv.put({ key: DRAFTS_KEY, value: JSON.stringify({ [sessionId]: { [`squat@${slot}`]: d } }), at: Date.now() });
const submitted = (id: string, total: number, more: Partial<Draft> = {}): Draft => ({ id, load: bar(total), reps: 10, type: 'normal', rev: 1, submitted: 1, sent: { load: bar(total), reps: 10, type: 'normal', at: 5 }, ...more });
const pending = (sessionId: string) => [...sessionDrafts(sessionId).values()];
const finish = (sessionId: string) => finishWorkout(sessionId, db, Date.now(), undefined, undefined, null);

it('(a) other values saved under its id: Finish goes on, the 73 lb row is kept as the next row, saved once nowhere', async () => {
  const s = await startWorkout('g', db);
  await logSet({ id: 'x', sessionId: s.id, exerciseId: 'squat', reps: 10, load: bar(53), rev: 1 }, db);
  await mirrorOnly(s.id, submitted('x', 73));
  expect(await prepareFinish(s.id)).toEqual([]);
  expect(await finish(s.id)).toMatchObject({ saved: true, sets: 1 });
  expect((await setsOf(s.id, db)).map((x) => [x.id, x.load?.total])).toEqual([['x', 53]]);
  // Not lost: the row stays, as an ordinary pending row under its successor id (SV2).
  expect(pending(s.id).map((d) => [d.id, d.load?.total, d.submitted])).toEqual([['x~1', 73, undefined]]);
});

it('(b) nothing saved under its id: listed as 1 failed row; "Finish without it" then finishes', async () => {
  const s = await startWorkout('g', db);
  await logSet({ id: 'y', sessionId: s.id, exerciseId: 'squat', reps: 10, load: bar(53), rev: 1 }, db);
  await mirrorOnly(s.id, submitted('x', 73), 0);
  const failed = await prepareFinish(s.id);
  expect(failed.map((f) => f.draft.id)).toEqual(['x']);
  logQueue.reopen(s.id);
  await expect(finish(s.id)).rejects.toBeInstanceOf(UnsavedWritesError);
  await discardFailed(s.id, {}, shownRows(failed));
  expect(await prepareFinish(s.id)).toEqual([]);
  expect(await finish(s.id)).toMatchObject({ saved: true, sets: 1 });
  expect((await setsOf(s.id, db)).map((x) => x.id)).toEqual(['y']);
  // Its values stay as an ordinary row (a fresh id), never logged.
  expect(pending(s.id).map((d) => [d.load?.total, d.submitted])).toEqual([[73, undefined]]);
});

it('(b) nothing saved under its id: Try again saves it once, then Finish finishes', async () => {
  const s = await startWorkout('g', db);
  await mirrorOnly(s.id, submitted('x', 73));
  expect((await prepareFinish(s.id)).length).toBe(1);
  logQueue.reopen(s.id);
  expect(await retryFailed(s.id)).toBe(true);
  expect(await prepareFinish(s.id)).toEqual([]);
  expect(await finish(s.id)).toMatchObject({ saved: true, sets: 1 });
  expect((await setsOf(s.id, db)).map((x) => [x.id, x.load?.total])).toEqual([['x', 73]]);
});

it('(c) a mark from before SV1 (no sent), edited after its tick: Finish goes on and the edit is kept as the next row', async () => {
  const s = await startWorkout('g', db);
  await logSet({ id: 'x', sessionId: s.id, exerciseId: 'squat', reps: 10, load: bar(53), rev: 1 }, db);
  const { sent: _none, ...noSent } = submitted('x', 63, { rev: 2 });
  await mirrorOnly(s.id, noSent);
  expect(await prepareFinish(s.id)).toEqual([]);
  expect(await finish(s.id)).toMatchObject({ saved: true, sets: 1 });
  expect(pending(s.id).map((d) => [d.id, d.load?.total])).toEqual([['x~1', 63]]);
});

it('(d) a legacy receipt (no fingerprint) of a deleted set with the same values: Finish goes on', async () => {
  const s = await startWorkout('g', db);
  await logSet({ id: 'y', sessionId: s.id, exerciseId: 'squat', reps: 10, load: bar(53), rev: 1 }, db);
  await logSet({ id: 'x', sessionId: s.id, exerciseId: 'squat', reps: 10, load: bar(73), rev: 1 }, db);
  await db.submissions.update('x', { fp: undefined });
  await deleteSetToken('x', db, Date.now());
  await mirrorOnly(s.id, submitted('x', 73));
  expect(await prepareFinish(s.id)).toEqual([]);
  // finishWorkout's own check alone (the reading Finish's transaction makes) agrees.
  await mirrorOnly(s.id, submitted('x', 73));
  expect(await finish(s.id)).toMatchObject({ saved: true, sets: 1 });
  expect((await setsOf(s.id, db)).map((x) => x.id)).toEqual(['y']);
});

it('finishWorkout alone: a mirror draft with no set and no receipt refuses (a missing receipt is never "saved")', async () => {
  const s = await startWorkout('g', db);
  await logSet({ id: 'y', sessionId: s.id, exerciseId: 'squat', reps: 10, load: bar(53), rev: 1 }, db);
  await mirrorOnly(s.id, submitted('x', 73));
  await expect(finish(s.id)).rejects.toBeInstanceOf(UnsavedWritesError);
  expect((await db.sessions.get(s.id))?.endedAt).toBeUndefined();
});
