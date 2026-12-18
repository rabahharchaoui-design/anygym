import 'fake-indexeddb/auto';
import { liveQuery } from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { listFinished, type FinishedWorkout } from '../history';
import { summaryStats } from '../historySummary';
import { provingLog } from '../training';
import { isWorkSet } from '../../lib/workSets';
import type { Session, WorkoutSet } from '../types';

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

const LIFTS = ['barbell-back-squat', 'barbell-incline-bench-press', 'barbell-bench-press', 'dumbbell-bicep-curl', 'pull-up', 'plank', 'treadmill-run'];
const KINDS = ['work', 'work', 'work', 'warmup', 'drop'] as const;
const DAY = 86_400_000;

/** A small seeded random walk, so the history is the same every run. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function history(): { sessions: Session[]; sets: WorkoutSet[] } {
  const r = rng(1218);
  const sessions: Session[] = [];
  const sets: WorkoutSet[] = [];
  const t0 = Date.UTC(2026, 0, 1);
  for (let i = 0; i < 200; i++) {
    const imported = i % 17 === 0;
    const quick = i % 5 === 0;
    const startedAt = imported ? 1000 + i : t0 + i * DAY + Math.floor(r() * 3_600_000);
    sessions.push({
      id: `w${String(i).padStart(3, '0')}`,
      gymId: i % 3 ? 'g1' : 'g2',
      startedAt,
      // One in 40 is still going (never in History); the rest finished.
      ...(imported || i % 40 !== 39 ? { endedAt: startedAt + 3_600_000 } : {}),
      imported,
      ...(imported ? { importSeq: i, note: `File workout ${i}` } : {}),
      ...(quick ? { quickStyle: 'fresh', exerciseIds: [LIFTS[i % LIFTS.length]!] } : { planId: 'five-day-split', dayId: 'd1' }),
    });
    const n = i % 23 === 0 ? 0 : 1 + Math.floor(r() * 18);
    for (let k = 0; k < n; k++) {
      // Ids not in logged order, so the order sort is really tested.
      sets.push({
        id: `s${String(i).padStart(3, '0')}-${String(97 - k).padStart(2, '0')}`,
        sessionId: `w${String(i).padStart(3, '0')}`,
        exerciseId: LIFTS[Math.floor(r() * LIFTS.length)]!,
        order: Math.floor(r() * 6),
        kind: KINDS[Math.floor(r() * KINDS.length)]!,
        uncertain: imported ? r() < 0.5 : r() < 0.05,
        ...(r() < 0.9 ? { reps: 1 + Math.floor(r() * 12) } : {}),
        ...(r() < 0.1 ? { seconds: 30 } : {}),
        load: { kind: 'barbell', unit: 'lb', total: 135, barWeight: 45, perSide: [45] },
      } as WorkoutSet);
    }
  }
  // Sets of a workout that no longer exists (deleted with its workout's Undo window gone).
  sets.push({ id: 'orphan-1', sessionId: 'gone', exerciseId: 'barbell-back-squat', order: 0, kind: 'work', uncertain: false, reps: 5 } as WorkoutSet);
  return { sessions, sets };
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
