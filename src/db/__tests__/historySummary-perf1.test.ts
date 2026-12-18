import 'fake-indexeddb/auto';
import { liveQuery } from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { listFinished, type FinishedWorkout } from '../history';
import { summaryStats } from '../historySummary';
import { provingLog } from '../training';
import { isWorkSet } from '../../lib/workSets';
import type { WorkoutSet } from '../types';
import { history } from './perf1History';

// PLAN PERF1 (C): History's list read keeps each workout's facts until one of its sets changes. Its
// output must be byte for byte the old read's (every set walked each time), on 200 workouts with warm
// ups, drops, unsure and empty sets, deleted sets, imported workouts and Quick workouts, and after
// every kind of write.

/** The read as it was before PERF1 (s4-run aa0df1ed), kept here as the reference. */
async function oldListFinished(db: AnyGymDB): Promise<FinishedWorkout[]> {
  const sessions = (await db.sessions.orderBy('startedAt').reverse().toArray()).filter((s) => s.endedAt !== undefined || s.imported);
  const counts = new Map<string, number>();
  const rows = new Map<string, WorkoutSet[]>();
  await db.sets.each((s) => {
    if (isWorkSet(s)) counts.set(s.sessionId, (counts.get(s.sessionId) ?? 0) + 1);
    const list = rows.get(s.sessionId);
    if (list) list.push(s);
    else rows.set(s.sessionId, [s]);
  });
  const byOrder = (a: WorkoutSet, b: WorkoutSet) => a.order - b.order;
  return sessions.map((session) => ({ session, sets: counts.get(session.id) ?? 0, logged: provingLog(session.startedAt, (rows.get(session.id) ?? []).sort(byOrder)) }));
}

let db: AnyGymDB;
let n = 0;
beforeEach(async () => {
  db = new AnyGymDB(`anygym-summary-${n++}`);
  await db.open();
  const h = history();
  await db.sessions.bulkPut(h.sessions);
  await db.sets.bulkPut(h.sets);
});
afterEach(async () => {
  await db.delete();
});

const same = async () => {
  const want = JSON.stringify(await oldListFinished(db));
  expect(JSON.stringify(await listFinished(db))).toBe(want);
  // A second read comes from the kept facts: still the same bytes.
  expect(JSON.stringify(await listFinished(db))).toBe(want);
};

describe('History list read (PERF1 C)', () => {
  it('is byte identical to the old read on 200 workouts', async () => {
    expect((await oldListFinished(db)).length).toBeGreaterThan(190);
    await same();
  });

  it('works out again only the workouts whose sets changed', async () => {
    await listFinished(db);
    expect(summaryStats.fresh).toBeGreaterThan(190);
    await listFinished(db);
    expect(summaryStats.fresh).toBe(0);
    await db.sets.update('s030-97', { reps: 1 });
    await listFinished(db);
    expect(summaryStats.fresh).toBe(1);
    await db.sets.put({ id: 'new-3', sessionId: 'w031', exerciseId: 'pull-up', order: 1, kind: 'work', uncertain: false, reps: 5 } as WorkoutSet);
    await db.sets.delete('s032-97');
    await listFinished(db);
    expect(summaryStats.fresh).toBe(2);
    await db.gyms.put({ id: 'g9', name: 'Hotel' } as never);
    await listFinished(db);
    expect(summaryStats.fresh).toBe(0);
  });

  it('stays identical after every kind of write', async () => {
    await same();
    const writes: Array<() => Promise<unknown>> = [
      () => db.sets.update('s001-97', { kind: 'warmup' }),
      () => db.sets.update('s002-97', { uncertain: true }),
      () => db.sets.update('s003-97', { order: -1 }),
      () => db.sets.delete('s004-96'),
      () => db.sets.bulkDelete(['s005-97', 's006-97', 's007-96']),
      () => db.sets.put({ id: 'new-1', sessionId: 'w010', exerciseId: 'barbell-back-squat', order: 2, kind: 'work', uncertain: false, reps: 8 } as WorkoutSet),
      () => db.sets.update('s011-97', { sessionId: 'w012' }),
      () => db.sessions.update('w013', { startedAt: Date.UTC(2027, 0, 1) }),
      () => db.sessions.update('w039', { endedAt: Date.UTC(2026, 5, 1) }),
      () => db.sessions.delete('w014'),
      () => db.sets.where('sessionId').equals('w015').delete(),
      () => db.sets.where('sessionId').equals('w016').modify({ reps: 3 }),
      () => db.transaction('rw', db.sets, db.sessions, async () => {
        await db.sessions.put({ id: 'imp-x', gymId: 'g1', startedAt: 5, imported: true, importSeq: 5 });
        await db.sets.bulkPut([{ id: 'imp-x-1', sessionId: 'imp-x', exerciseId: 'barbell-bench-press', order: 0, kind: 'work', uncertain: true, reps: 5 } as WorkoutSet]);
      }),
      () => db.sets.clear(),
    ];
    for (const write of writes) {
      await write();
      await same();
    }
  });

  it('a live read of it lands the same bytes as the old read after each write', async () => {
    const seen: string[] = [];
    let wake: (() => void) | null = null;
    const sub = liveQuery(() => listFinished(db)).subscribe({ next: (v) => (seen.push(JSON.stringify(v)), wake?.()) });
    const landed = async (want: string) => {
      for (let i = 0; i < 200 && seen.at(-1) !== want; i++) await new Promise<void>((r) => ((wake = r), setTimeout(r, 20)));
      expect(seen.at(-1)).toBe(want);
    };
    await landed(JSON.stringify(await oldListFinished(db)));
    await db.sets.update('s020-97', { kind: 'warmup' });
    await landed(JSON.stringify(await oldListFinished(db)));
    await db.sets.delete('s021-97');
    await landed(JSON.stringify(await oldListFinished(db)));
    await db.sets.put({ id: 'new-2', sessionId: 'w022', exerciseId: 'pull-up', order: 9, kind: 'work', uncertain: false, reps: 10 } as WorkoutSet);
    await landed(JSON.stringify(await oldListFinished(db)));
    sub.unsubscribe();
  });
});
