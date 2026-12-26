// PLAN SWAP1 follow up (Dec 26): the lift swapped away after logged sets is closed at those sets.
import { describe, expect, it } from 'vitest';
import type { SessionSwap } from '../../db/types';
import type { SetKind } from '../../db/types';
import { finishAsk } from '../finishAsk';
import { doneCounts, quickEntry, upNext } from '../planWorkout';
import { applySwap, liveEntries, slotProgress } from '../swap';
import { closedBy, rowsToDo } from '../swapEntry';

const curl = quickEntry('curl', 'Curl', 'stack', 0, undefined, { sets: 3, reps: [10, 12], restSec: 60 });
const row = quickEntry('row', 'Row', 'stack', 1, undefined, { sets: 3, reps: [10, 12], restSec: 60 });
const plan = [curl, row];
const work = (...ids: string[]) => ids.map((exerciseId) => ({ exerciseId, kind: 'work' as SetKind }));
const live = (state: { exerciseIds: string[]; swaps: SessionSwap[] }, sets: ReturnType<typeof work>, adjust: Record<string, number> = {}) =>
  liveEntries({ planEntries: plan, make: () => curl, nameOf: (id) => id, exerciseIds: state.exerciseIds, swaps: state.swaps, adjust, sets });
const setsBy = (rows: ReturnType<typeof live>) => Object.fromEntries(rows.map((e) => [e.exerciseId, e.sets]));

const start = { exerciseIds: ['curl', 'row'], swaps: [] as SessionSwap[] };
const swapped = applySwap(start, 'curl', 'seated', true);

describe('SWAP1: the old row after a swap', () => {
  it('closedBy: the lift now in the slot, for every earlier one with logged sets; none for the current or the plain', () => {
    expect(closedBy(swapped.swaps, 'curl')).toBe('seated');
    expect(closedBy(swapped.swaps, 'seated')).toBeUndefined();
    expect(closedBy(swapped.swaps, 'row')).toBeUndefined();
    expect(closedBy(undefined, 'curl')).toBeUndefined();
    const third = applySwap(swapped, 'seated', 'ham', true);
    expect(third.exerciseIds).toEqual(['curl', 'seated', 'ham', 'row']);
    expect(['curl', 'seated', 'ham'].map((id) => closedBy(third.swaps, id))).toEqual(['ham', 'ham', undefined]);
    expect(setsBy(live(third, work('curl', 'seated')))).toEqual({ curl: 1, seated: 1, ham: 1, row: 3 });
    // Back on the plan's own lift: open again.
    expect(closedBy(applySwap(swapped, 'seated', 'curl', false).swaps, 'curl')).toBeUndefined();
  });

  it('rowsToDo: drafts left from before the swap never offer a set on a closed lift; one that did not save stays for Try again', () => {
    const draft = { submitted: undefined };
    expect(rowsToDo(false, 2, [])).toBe(2);
    expect(rowsToDo(false, 1, [draft, draft])).toBe(2);
    expect(rowsToDo(true, 0, [draft, draft])).toBe(0);
    expect(rowsToDo(true, 2, [])).toBe(0);
    expect(rowsToDo(true, 0, [draft, { submitted: 3 }, draft])).toBe(2);
    expect(rowsToDo(true, 0, [null, null])).toBe(0);
  });

  it('the old row is its k logged sets, the new one the rest and its own added sets', () => {
    for (const k of [1, 2]) {
      const sets = work(...Array<string>(k).fill('curl'));
      expect(setsBy(live(swapped, sets))).toEqual({ curl: k, seated: 3 - k, row: 3 });
      expect(setsBy(live(swapped, sets, { seated: 1 }))).toEqual({ curl: k, seated: 4 - k, row: 3 });
    }
  });

  it('Up next, "N exercises left" and the day-complete check count the slot once, also after Restore', () => {
    const one = work('curl');
    const rows = live(swapped, one);
    const done = doneCounts(rows, one);
    expect(upNext(rows, done, 'curl')).toBe('seated');
    expect(finishAsk(rows, done, 1)).toEqual({ kind: 'left', exercises: 2 });
    expect(slotProgress(plan, swapped.swaps, {}, one)).toMatchObject({ done: 0, total: 2, logged: 1, planned: 6 });
    const all = work('curl', 'seated', 'seated', 'row', 'row', 'row');
    expect(finishAsk(live(swapped, all), doneCounts(live(swapped, all), all), 6)).toBeNull();
    expect(slotProgress(plan, swapped.swaps, {}, all)).toMatchObject({ done: 2, total: 2, complete: true });
    const back = applySwap(swapped, 'seated', 'curl', false);
    expect(back).toEqual(start);
    expect(setsBy(live(back, one))).toEqual({ curl: 3, row: 3 });
    expect(slotProgress(plan, back.swaps, {}, one)).toMatchObject({ done: 0, total: 2, logged: 1, planned: 6 });
    const full = work('curl', 'curl', 'curl', 'row', 'row', 'row');
    expect(slotProgress(plan, back.swaps, {}, full)).toMatchObject({ complete: true });
  });
});
