// TF1 D: a finish row's set count and its best set come from the same sets.
import { describe, expect, it } from 'vitest';
import type { Load, SetKind } from '../../db/types';
import { bestCountedSetOf, bestSetOf } from '../records';
import { bestSetLine } from '../setWords';

const lb = (total: number): Load => ({ kind: 'single', unit: 'lb', total });
const set = (kind: SetKind, total: number, reps: number) => ({ kind, reps, load: lb(total) });
const counted = <T extends { kind: SetKind }>(sets: T[]) => sets.filter((s) => s.kind !== 'warmup');

describe('finish row best set (TF1 D)', () => {
  it('a 50 lb work set then a 60 lb drop set reads "2 sets · best 60 lb × 8"', () => {
    const sets = [set('work', 50, 8), set('drop', 60, 8)];
    const best = bestCountedSetOf(sets)!;
    expect(best.load.total).toBe(60);
    expect(bestSetLine(counted(sets).length, best)).toMatch(/^2 sets · best 60 lb × 8$/);
  });

  it('warm ups are never counted nor named best while other sets exist', () => {
    const sets = [set('warmup', 100, 5), set('work', 50, 8), set('drop', 40, 10)];
    expect(bestCountedSetOf(sets)!.load.total).toBe(50);
  });

  it('only warm ups: names the best of those, as before', () => {
    const sets = [set('warmup', 30, 10), set('warmup', 40, 5)];
    expect(bestCountedSetOf(sets)!.load.total).toBe(40);
  });

  it('records keep their own rule: bestSetOf still picks working sets first', () => {
    expect(bestSetOf([set('work', 50, 8), set('drop', 60, 8)])!.load.total).toBe(50);
  });
});
