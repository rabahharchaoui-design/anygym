import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { coachData } from '../coachData';
import { recoveryLine } from '../../lib/coach';

const db = new AnyGymDB('recovery-46d');
const now = new Date(2026, 10, 11, 12).getTime();
const yesterday = new Date(2026, 10, 10, 12).getTime();
afterEach(async () => { db.close(); await Dexie.delete('recovery-46d'); });

const set = { id: 's', sessionId: 'y', exerciseId: 'barbell-back-squat', order: 0, kind: 'work' as const, reps: 8, load: { kind: 'bodyweight' as const, unit: 'lb' as const, total: 0 }, uncertain: false };
async function setUp() {
  await db.open();
  await db.planState.put({ id: 'active', planId: 'five-day-split', startedAt: 1, weekIndex: 0, nextDayIndex: 0, doneDays: [] });
  await db.sessions.put({ id: 'y', gymId: 'g', startedAt: yesterday, endedAt: yesterday + 1000, imported: false });
}

describe('recovery from saved evidence', () => {
  // PLAN R6 (1): the one rule from src/lib/recovery (musclesNamed): a muscle is named only after 3 of
  // its own certain working sets in one workout. This test used to pass after one working set.
  it('only uses certain work sets from yesterday, 3 of the muscle\'s own, and matches the next day', async () => {
    await setUp();
    await db.sets.put({ ...set, kind: 'warmup' });
    await db.sets.put({ ...set, id: 'uncertain', uncertain: true });
    await db.sets.put({ ...set, id: 'w1' });
    await db.sets.put({ ...set, id: 'w2' });
    let data = await coachData(now, db);
    expect(data.recovery?.yesterday).toEqual([]);
    expect(recoveryLine({ activeWorkout: false, recovery: data.recovery })).toBeNull();
    await db.sets.put({ ...set, id: 'w3' });
    data = await coachData(now, db);
    expect(data.recovery?.yesterday).toContain('quads');
    expect(data.recovery?.next).toContain('quads');
    expect(recoveryLine({ activeWorkout: false, recovery: data.recovery })).toContain('quads');
  });

  it('one working set yesterday names nothing: no "You trained ... yesterday" sentence', async () => {
    await setUp();
    await db.sets.put({ ...set, id: 'one' });
    const data = await coachData(now, db);
    expect(data.recovery?.yesterday).toEqual([]);
    expect(recoveryLine({ activeWorkout: false, recovery: data.recovery })).toBeNull();
  });

  it('sets split over two workouts yesterday do not add up (the rule is per workout)', async () => {
    await setUp();
    await db.sessions.put({ id: 'y2', gymId: 'g', startedAt: yesterday + 3_600_000, endedAt: yesterday + 3_700_000, imported: false });
    await db.sets.put({ ...set, id: 'a1' });
    await db.sets.put({ ...set, id: 'a2' });
    await db.sets.put({ ...set, id: 'b1', sessionId: 'y2' });
    expect((await coachData(now, db)).recovery?.yesterday).toEqual([]);
  });
});
