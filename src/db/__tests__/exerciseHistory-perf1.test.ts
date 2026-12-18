import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { readExerciseLog } from '../exerciseHistory';
import { recordGroups, type PastMemo } from '../history';
import { recordSets } from '../../lib/records';
import type { Session } from '../types';
import { history, LIFTS } from './perf1History';

// PLAN PERF1: one exercise's History reads each lift's earlier history once per read (PastMemo), not
// once per workout. Same bytes as reading it for every workout, on 200 seeded workouts.

let db: AnyGymDB;
let n = 0;
beforeEach(async () => {
  db = new AnyGymDB(`anygym-lift-${n++}`);
  await db.open();
  const h = history();
  await db.sessions.bulkPut(h.sessions);
  await db.sets.bulkPut(h.sets);
});
afterEach(async () => {
  await db.delete();
});

it('a lift read with the shared earlier history is byte identical to one read per workout', async () => {
  const namer = () => (id: string) => id;
  // A bar lift, a dumbbell lift and a bodyweight one (their loads vary across kinds and gyms).
  for (const lift of [LIFTS[0]!, LIFTS[3]!, LIFTS[4]!]) {
    const log = await readExerciseLog(lift, namer, db);
    expect(log.sessions.length).toBeGreaterThan(10);
    const want = [];
    for (const { session } of log.sessions) {
      const own = (await db.sets.where('exerciseId').equals(lift).toArray()).filter((s) => s.sessionId === session.id).sort((a, b) => a.order - b.order);
      const groups = await recordGroups(session as Session, own, (id) => id, db);
      want.push(groups.map((g) => ({ key: g.key, today: g.today, records: recordSets(g.today, g.before) })));
    }
    expect(JSON.stringify(log.sessions.map((s) => s.lifts))).toBe(JSON.stringify(want));
    // And the memo itself: one entry per lift identity, not per workout.
    const memo: PastMemo = new Map();
    for (const { session, sets } of log.sessions) await recordGroups(session as Session, sets, (id) => id, db, memo);
    expect(memo.size).toBeLessThan(log.sessions.length / 4);
  }
}, 90_000);
