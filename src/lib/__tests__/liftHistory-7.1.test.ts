import { describe, expect, it } from 'vitest';
import { barbellLoad, bodyweightLoad, estimatedMax } from '../load';
import { liftHistory, type LogSession } from '../liftHistory';
import { recordSets, type DatedSet } from '../records';
import type { Load, SetKind, WorkoutSet } from '../../db/types';

const lb = (total: number): Load => barbellLoad(45, [(total - 45) / 2], 'none', 'lb')!;
const kg = (total: number): Load => barbellLoad(20, [(total - 20) / 2], 'none', 'kg')!;
const DAY = 86_400_000;
const T0 = new Date(2026, 10, 2, 18).getTime();

let n = 0;
const set = (sessionId: string, reps: number, load: Load, kind: SetKind = 'work', uncertain = false): WorkoutSet => ({ id: `x${n++}`, sessionId, exerciseId: 'bench', order: n, kind, reps, load, uncertain });

/** Sessions oldest first, each lift's records by the real rule against every earlier sure set (as db/history does). */
function log(list: Array<{ id: string; at: number; imported?: boolean; sets: WorkoutSet[]; key?: string }>): LogSession[] {
  const before: DatedSet[] = [];
  return list.map((s) => {
    const today = s.sets.filter((x) => !x.uncertain) as Array<WorkoutSet & { load: Load }>;
    const records = recordSets(today, [...before]);
    for (const x of today) if (x.kind === 'work') before.push({ kind: x.kind, reps: x.reps, load: x.load, date: s.at });
    return { session: { id: s.id, startedAt: s.at, imported: !!s.imported }, gymName: 'Home', sets: s.sets, lifts: [{ key: s.key ?? 'barbell|free|*', today, records }] };
  });
}

describe('liftHistory (PLAN 7.1)', () => {
  const sessions = log([
    { id: 'imp', at: 1, imported: true, sets: [set('imp', 5, lb(135))] },
    { id: 'a', at: T0, sets: [set('a', 10, lb(95), 'warmup'), set('a', 5, lb(185)), set('a', 5, lb(185))] },
    { id: 'b', at: T0 + 3 * DAY, sets: [set('b', 6, lb(185)), set('b', 3, lb(205)), set('b', 8, lb(225), 'work', true)] },
    { id: 'c', at: T0 + 7 * DAY, sets: [set('c', 7, lb(185))] },
  ]);
  const h = liftHistory(sessions, 'lb');

  it('History: dated newest first, imported last; every set as logged', () => {
    expect(h.dated.map((e) => e.sessionId)).toEqual(['c', 'b', 'a']);
    expect(h.imported.map((e) => e.sessionId)).toEqual(['imp']);
    expect(h.dated[2]!.sets).toHaveLength(3);
  });
  it('Charts: one point per dated workout, unsure sets and warm ups never counted, imported never charted', () => {
    expect(h.charted).toBe(3);
    expect(h.series.best.map((p) => p.value)).toEqual([185, 205, 185]);
    // SPEC 15's estimate (coach estimatedMax), never shown: each point keeps the set behind it.
    expect(h.series.strength.map((p) => p.value)).toEqual([estimatedMax(185, 5), estimatedMax(205, 3), estimatedMax(185, 7)]);
    expect(h.series.strength.map((p) => p.set)).toEqual(['185 lb × 5', '205 lb × 3', '185 lb × 7']);
    expect(h.trend).toEqual({ dir: 'up', since: T0 });
    expect(h.series.lifted.map((p) => p.value)).toEqual([1850, 185 * 6 + 205 * 3, 1295]);
    expect(h.converted).toBe(false);
  });
  it('Records: the record rule\'s sets with their dates, the first to reach a high', () => {
    expect(h.records.heaviest).toMatchObject({ text: '205 lb × 3', sessionId: 'b', at: T0 + 3 * DAY });
    expect(h.records.mostReps).toMatchObject({ text: '185 lb × 7', sessionId: 'c' });
    expect('strength' in h.records).toBe(false);
    expect(h.records.lifted).toMatchObject({ value: 1850, sessionId: 'a' });
  });
  it('one workout: the heaviest of it, no chart', () => {
    const one = liftHistory(log([{ id: 'a', at: T0, sets: [set('a', 5, lb(185)), set('a', 3, lb(195))] }]), 'lb');
    expect(one.charted).toBe(1);
    expect(one.records.heaviest).toMatchObject({ text: '195 lb × 3', sessionId: 'a' });
    expect(one.records.mostReps).toBeUndefined();
  });
  it('nothing logged: empty', () => {
    const none = liftHistory([], 'lb');
    expect([none.dated, none.imported, none.series.best, none.records]).toEqual([[], [], [], {}]);
  });
  it('a kg workout is converted into the current unit and says so', () => {
    const mixed = liftHistory(log([{ id: 'a', at: T0, sets: [set('a', 5, kg(100))] }, { id: 'b', at: T0 + DAY, sets: [set('b', 5, lb(225))] }]), 'lb');
    expect(mixed.converted).toBe(true);
    expect(mixed.series.best[0]!.value).toBeCloseTo(220.46, 1);
    expect(mixed.records.heaviest).toMatchObject({ text: '225 lb × 5', sessionId: 'b' });
  });
  it('another lift (another bar or gym) stays out of charts and records, and is said', () => {
    const other = liftHistory(log([{ id: 'a', at: T0, key: 'barbell|smith|g1', sets: [set('a', 5, lb(300))] }, { id: 'b', at: T0 + DAY, sets: [set('b', 5, lb(185))] }]), 'lb');
    expect(other.otherLifts).toBe(true);
    expect(other.charted).toBe(1);
    expect(other.records.heaviest).toMatchObject({ sessionId: 'b' });
  });
  it('bodyweight with nothing added: no weight, no strength, no heaviest', () => {
    const bw = liftHistory(log([{ id: 'a', at: T0, key: 'bodyweight|free|*', sets: [set('a', 10, bodyweightLoad('lb'))] }, { id: 'b', at: T0 + DAY, key: 'bodyweight|free|*', sets: [set('b', 12, bodyweightLoad('lb'))] }]), 'lb');
    expect(bw.series).toEqual({ best: [], strength: [], lifted: [] });
    expect(bw.records.heaviest).toBeUndefined();
    expect(bw.records.mostReps).toMatchObject({ text: '12 reps', sessionId: 'b' });
  });
});
