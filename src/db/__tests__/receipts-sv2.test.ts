// PLAN SV2: a Log set write's receipt keeps the earlier payloads of its row (its lineage, additive
// optional field, not indexed: no Dexie schema change), so a stale copy of an earlier edit is proven
// superseded. committedOf hands that lineage and, for a set saved without a receipt, what the set
// holds. A backup carries the lineage of the workout in progress and restores it unchanged.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { makeGym } from '../gyms';
import { exportBackup, restoreReplace } from '../backup';
import { committedOf } from '../rowReceipts';
import { logSet, startWorkout } from '../workouts';
import { parseBackup, serializeBackup } from '../../lib/backup';
import { payloadFp } from '../../lib/submission';
import type { WorkoutSet } from '../types';

const lb = { kind: 'single' as const, unit: 'lb' as const, total: 53 };
const fpOf = (reps: number) => payloadFp({ reps, load: lb, kind: 'work', failure: false });
const fakeStorage = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

let a: AnyGymDB;
let b: AnyGymDB;
let n = 0;
beforeEach(async () => {
  a = new AnyGymDB(`anygym-sv2-rc-a-${n}`);
  b = new AnyGymDB(`anygym-sv2-rc-b-${n++}`);
  await Promise.all([a.open(), b.open()]);
});
afterEach(async () => {
  await Promise.all([a.delete(), b.delete()]);
});

describe('SV2: receipts carry the row lineage', () => {
  it('logSet stores the lineage and committedOf hands it with the saved fingerprint', async () => {
    const s = await startWorkout('g', a, 1000);
    await logSet({ id: 'r', sessionId: s.id, exerciseId: 'goblet', reps: 10, load: lb, rev: 2, ancestors: [fpOf(8)] }, a);
    await logSet({ id: 'q', sessionId: s.id, exerciseId: 'goblet', reps: 9, load: lb, rev: 1 }, a);
    expect((await a.submissions.get('r'))?.ancestors).toEqual([fpOf(8)]);
    expect((await a.submissions.get('q'))?.ancestors).toBeUndefined();
    const c = await committedOf(s.id, a);
    expect(c.get('r')).toBe(2);
    expect(c.fps?.get('r')).toBe(fpOf(10));
    expect(c.ancestors?.get('r')).toEqual([fpOf(8)]);
    expect(c.ancestors?.has('q')).toBe(false);
  });

  it('a set saved without a receipt stands for its own payload; without a load it proves nothing', async () => {
    const s = await startWorkout('g', a, 1000);
    await a.sets.add({ id: 'old', sessionId: s.id, exerciseId: 'goblet', order: 0, kind: 'work', reps: 8, load: lb } as WorkoutSet);
    await a.sets.add({ id: 'bare', sessionId: s.id, exerciseId: 'goblet', order: 1, kind: 'work', reps: 8 } as WorkoutSet);
    const c = await committedOf(s.id, a);
    expect(c.get('old')).toBeUndefined();
    expect(c.has('old')).toBe(true);
    expect(c.fps?.get('old')).toBe(fpOf(8));
    expect(c.has('bare')).toBe(true);
    expect(c.fps?.has('bare')).toBe(false);
  });

  it('a backup of the workout in progress keeps the lineage through a full restore', async () => {
    await a.gyms.add(makeGym({ name: 'G', type: 'full', unit: 'lb', isActive: true }, 1));
    const s = await startWorkout((await a.gyms.toArray())[0]!.id, a, 1000);
    await logSet({ id: 'r', sessionId: s.id, exerciseId: 'goblet', reps: 10, load: lb, rev: 2, ancestors: [fpOf(8), fpOf(9)] }, a);
    const parsed = parseBackup(serializeBackup(await exportBackup(a, 5, fakeStorage())));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    await restoreReplace(parsed.backup, b, fakeStorage());
    expect(await b.submissions.get('r')).toEqual(await a.submissions.get('r'));
    expect((await committedOf(s.id, b)).ancestors?.get('r')).toEqual([fpOf(8), fpOf(9)]);
  });
});
