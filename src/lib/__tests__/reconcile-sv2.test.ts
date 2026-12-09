// PLAN SV2 (saving audit items 3 and 5): a pending row's draft is used up only when its payload
// matches what committed under its id, or the receipt proves it superseded (an earlier payload of the
// row that was saved, at a revision no newer than the saved one). A revision number alone never
// consumes a draft: the input is kept as the next row (its successor id), never lost.
import { describe, expect, it } from 'vitest';
import type { Draft } from '../drafts';
import type { Load } from '../../db/types';
import { draftFp, reconcileRows, type Committed } from '../setTable';
import { UNKNOWN_FP } from '../submission';

const lb = (total: number): Load => ({ kind: 'single', unit: 'lb', total });
const d = (reps: number, rev: number, more: Partial<Draft> = {}): Draft => ({ id: 'r', load: lb(100), reps, rev, ...more });
const fp = (reps: number) => draftFp(d(reps, 0))!;
const committed = (rev: number | undefined, saved?: string, ancestors?: string[]): Committed =>
  Object.assign(new Map([['r', rev]]), {
    fps: new Map(saved !== undefined ? [['r', saved]] : []),
    ancestors: new Map(ancestors ? [['r', ancestors]] : []),
  });
const next: Draft = { id: 'x', load: lb(50), reps: 5, rev: 1 };

describe('SV2: a draft is consumed only by payload evidence', () => {
  it('the saved payload at the saved revision or older is used up', () => {
    expect(reconcileRows([d(10, 2, { submitted: 2 }), next], committed(2, fp(10)))).toEqual([next]);
    expect(reconcileRows([d(10, 1, { submitted: 1 }), next], committed(5, fp(10)))).toEqual([next]);
  });

  it('a lower revision with other values is kept as the next row (revisions are tab local)', () => {
    const out = reconcileRows([d(8, 1, { submitted: 1 }), next], committed(5, fp(10)))!;
    expect(out).toEqual([{ id: 'r~1', load: lb(100), reps: 8, rev: 1 }, next]);
  });

  it('no payload evidence for the committed id keeps the draft, whatever the revisions say', () => {
    expect(reconcileRows([d(8, 1, { submitted: 1 })], committed(2))).toEqual([{ id: 'r~1', load: lb(100), reps: 8, rev: 1 }]);
    expect(reconcileRows([d(8, 2, { submitted: 2 })], committed(undefined))).toEqual([{ id: 'r~1', load: lb(100), reps: 8, rev: 2 }]);
    expect(reconcileRows([d(8, 2)], committed(2, UNKNOWN_FP))).toEqual([{ id: 'r~1', load: lb(100), reps: 8, rev: 2 }]);
  });

  it('an earlier payload of the saved row (in the receipt lineage) is proven superseded', () => {
    // rev 1 had 8 reps, rev 2 (10 reps) was saved; storage kept the stale rev 1.
    expect(reconcileRows([d(8, 1), next], committed(2, fp(10), [fp(8)]))).toEqual([next]);
  });

  it('an edit made after the save is never consumed by the lineage (rev 3 back to 8 reps)', () => {
    const out = reconcileRows([d(8, 3, { submitted: 2 }), next], committed(2, fp(10), [fp(8)]))!;
    expect(out).toEqual([{ id: 'r~1', load: lb(100), reps: 8, rev: 3 }, next]);
  });

  it('a lineage payload from a newer revision than the saved one is kept', () => {
    expect(reconcileRows([d(8, 4)], committed(2, fp(10), [fp(8)]))).toEqual([{ id: 'r~1', load: lb(100), reps: 8, rev: 4 }]);
  });

  it('a kept successor that committed too is used up by its own evidence only', () => {
    const both: Committed = Object.assign(new Map([['r', 2], ['r~1', 1]]), { fps: new Map([['r', fp(10)], ['r~1', fp(8)]]) });
    expect(reconcileRows([d(8, 1), next], both)).toEqual([next]);
    const other: Committed = Object.assign(new Map([['r', 2], ['r~1', 1]]), { fps: new Map([['r', fp(10)], ['r~1', fp(9)]]) });
    expect(reconcileRows([d(8, 1)], other)).toEqual([{ id: 'r~2', load: lb(100), reps: 8, rev: 1 }]);
  });
});
