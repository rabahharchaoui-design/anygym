import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { expect, it } from 'vitest';
import type { EarnedBadge } from '../../lib/badges/award';
import { AnyGymDB } from '../schema';

// Frozen from the shipped v4 schema at e3394d85, not the current schema constants.
const v4 = {
  profile: 'id', gyms: 'id, createdAt', plans: 'id', planDays: 'id, planId',
  sessions: 'id, startedAt, gymId', sets: 'id, sessionId, exerciseId, [sessionId+order]',
  runs: 'id, startedAt', exerciseSettings: '[exerciseId+gymId], exerciseId',
  planState: 'id', orderCounters: 'sessionId',
};
const rows: Record<string, object[]> = {
  profile: [{ id: 'me', defaultUnit: 'lb', createdAt: 10 }],
  gyms: [{ id: 'g1', name: 'Home', createdAt: 11, unit: 'lb' }],
  plans: [{ id: 'custom', name: 'Mine' }],
  planDays: [{ id: 'd1', planId: 'ohrabah-split', name: 'Legs' }, { id: 'd2', planId: 'custom' }],
  sessions: [{ id: 's1', gymId: 'g1', planId: 'ohrabah-split', startedAt: 100, endedAt: 200 }, { id: 's2', gymId: 'g1', planId: 'custom', startedAt: 300 }],
  sets: [{ id: 'a', sessionId: 's1', exerciseId: 'squat', order: 0, reps: 5, kind: 'work', load: { kind: 'barbell', unit: 'lb', total: 225, barWeight: 45, perSide: [45, 45] } }, { id: 'b', sessionId: 's1', exerciseId: 'curl', order: 1, reps: 10, kind: 'work', load: { kind: 'dumbbell', unit: 'lb', weight: 30 } }],
  runs: [{ id: 'r1', startedAt: 500, distanceM: 1200 }],
  exerciseSettings: [{ exerciseId: 'squat', gymId: 'g1', restSeconds: 120 }],
  planState: [{ id: 'active', planId: 'ohrabah-split', dayIndex: 2, doneDays: [0, 1] }],
  orderCounters: [{ sessionId: 's1', next: 3 }],
};

it('opens a frozen v4 database, preserving all rows while renaming only the old plan references', async () => {
  const name = 'codex-frozen-v4';
  await Dexie.delete(name);
  const old = new Dexie(name);
  old.version(4).stores(v4);
  const current = new AnyGymDB(name);
  try {
    await old.open();
    for (const [table, records] of Object.entries(rows)) await old.table(table).bulkAdd(records);
    old.close();
    await current.open();
    for (const [table, records] of Object.entries(rows)) {
      const expected = records.map((row) => {
        const copy = { ...row } as Record<string, unknown>;
        if (['sessions', 'planDays', 'planState'].includes(table) && copy.planId === 'ohrabah-split') copy.planId = 'five-day-split';
        return copy;
      });
      expect(await current.table(table).toArray(), table).toEqual(expected);
    }
    expect(await current.badges.toArray()).toEqual([]);
    const badge: EarnedBadge = { id: 'first-workout', earnedAt: 1234, sessionId: 's1' };
    await current.badges.add(badge);
    expect(await current.badges.get(badge.id)).toEqual(badge);
  } finally {
    old.close();
    current.close();
    await Dexie.delete(name);
  }
});
