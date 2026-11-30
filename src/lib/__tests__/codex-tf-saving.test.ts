import 'fake-indexeddb/auto';
import { afterEach, expect, it } from 'vitest';
import { AnyGymDB } from '../../db/schema';
import { finishWorkout } from '../../db/workoutFinish';
import { UnsavedWritesError } from '../../db/workoutErrors';
import { logSet, setsOf, startWorkout } from '../../db/workouts';
import { DRAFTS_KEY, writeDrafts, type Draft } from '../drafts';
import { createLogQueue, logKey } from '../logQueue';
import { rowKey } from '../setTable';
import { submitRow } from '../../screens/workout/rowLog';

const databases: AnyGymDB[] = [];
function database() {
  const db = new AnyGymDB(`codex-tf-saving-${crypto.randomUUID()}`);
  databases.push(db);
  return db;
}
afterEach(async () => { for (const db of databases.splice(0)) await db.delete(); });
const load = { kind: 'barbell' as const, unit: 'lb' as const, total: 135, barWeight: 45, perSide: [45] };

// PLAN SV1; saving audit 1429 #1 and weights audit 1459 #2: a submitted draft in another context must stop Finish.
it.fails('refuses Finish when a failed journal write left a submitted draft only in the durable mirror', async () => {
  const db = database();
  await db.open();
  const session = await startWorkout('g', db, 1000);
  await logSet({ id: 'committed', sessionId: session.id, exerciseId: 'squat', reps: 8, load }, db);
  const draft: Draft = { id: 'failed', load, reps: 10, rev: 1, submitted: 1 };
  writeDrafts(session.id, new Map([[rowKey('squat', 0), draft]]), null);
  // The other context's independently durable mirror already contains the checked row.
  await db.kv.put({ key: DRAFTS_KEY, value: JSON.stringify({ [session.id]: { [rowKey('squat', 0)]: draft } }), at: 1 });
  const put = db.journal.put.bind(db.journal);
  db.journal.put = (() => Promise.reject(new Error('injected journal write failure'))) as unknown as typeof db.journal.put;
  try {
    expect(await submitRow(session.id, 'squat', draft, { db, storage: null, queue: createLogQueue() })).toBe(false);
  } finally { db.journal.put = put; }
  expect(await db.journal.count()).toBe(0);
  expect(JSON.parse((await db.kv.get(DRAFTS_KEY))!.value!)[session.id][rowKey('squat', 0)]).toEqual(draft);
  await expect(finishWorkout(session.id, db, 2000, undefined, undefined, null)).rejects.toBeInstanceOf(UnsavedWritesError);
  expect((await db.sessions.get(session.id))?.endedAt).toBeUndefined();
  expect((await setsOf(session.id, db)).map((s) => s.id)).toEqual(['committed']);
});

// PLAN SV1; saving audit 1429 #2: distinct overlapping claims cannot share an acknowledgement.
it.fails('commits each of two deferred row claims before acknowledging it', async () => {
  const db = database();
  await db.open();
  const session = await startWorkout('g', db, 1000);
  const q = createLogQueue();
  const key = logKey(session.id, 'squat');
  let begin!: () => void;
  const paint = new Promise<void>((resolve) => { begin = resolve; });
  let release!: () => void;
  const slow = new Promise<void>((resolve) => { release = resolve; });
  const write = async (id: string) => {
    if (id === 'first') await slow;
    await logSet({ id, sessionId: session.id, exerciseId: 'squat', reps: id === 'first' ? 8 : 10, load }, db);
    return true;
  };
  const claim = (id: string) => q.claim(key, id, async () => { await paint; return q.submit(key, id, write); });
  const first = claim('first');
  const second = claim('second');
  begin();
  await Promise.resolve();
  release();
  expect(await Promise.all([first, second])).toEqual([true, true]);
  expect((await setsOf(session.id, db)).map((s) => s.id).sort()).toEqual(['first', 'second']);
});
