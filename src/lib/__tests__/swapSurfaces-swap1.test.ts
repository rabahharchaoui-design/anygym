// PLAN SWAP1 on its two ways in: the Quick deck's card after a swap (quickDeck.swapItem with
// quickSwapRx.deckSwapNumbers) and the live workout's rows (swap.liveEntries with rxOf, swapEntry.withNumbers).
import { describe, expect, it } from 'vitest';
import { DECK_SWAP_DATA } from '../../data/patterns';
import { profileFor } from '../../data/order';
import type { QuickItem } from '../quick';
import { swapItem } from '../quickDeck';
import { deckSwapNumbers, type DeckRx } from '../quickSwapRx';
import { quickEntry } from '../planWorkout';
import { liveEntries } from '../swap';
import { rxLine, withNumbers } from '../swapEntry';

const PULLDOWN = 'lat-machine-wide-grip-pulldown';
const PULL_UP = 'wide-grip-pull-up';
const CLOSE = 'Close-Grip_Front_Lat_Pulldown';
const BENCH = 'Barbell_Bench_Press_-_Medium_Grip';
const FLY = 'Dumbbell_Flyes';
const deps = { data: DECK_SWAP_DATA, profile: (id: string) => profileFor(id) };
const rx = (goals: DeckRx['person']['goals'], experience: DeckRx['person']['experience'], concept: DeckRx['concept'] = { id: 'focus' }): DeckRx => ({ person: { goals, experience }, deps, concept });

const item = (id: string, over: Partial<QuickItem> = {}): QuickItem => ({ id, slot: id, origin: id, name: id, pattern: null, sets: 3, reps: [8, 12], restSec: 90, why: '', ...over });
/** One left on the deck, as useDeck does it (Quick's pull-up rule on). */
const swap = (it: QuickItem, to: string, r: DeckRx) => swapItem(it, to, to, false, undefined, to === PULL_UP, false, deckSwapNumbers(it, to, r));

describe('SWAP1 on the Quick deck', () => {
  it('a pull-up shows 5 to 8, and the next swap in the slot is the new move\'s own numbers', () => {
    const r = rx(['muscle'], '1_2y');
    const up = swap(item(PULLDOWN), PULL_UP, r);
    expect(up.reps).toEqual([5, 8]);
    expect(up.base).toEqual({ id: PULLDOWN, sets: 3, reps: [8, 12], restSec: 90 });
    const next = swap(up, CLOSE, r);
    expect(next.reps).toEqual([8, 12]);
    expect(next.restSec).toBe(120);
    expect(next.base).toEqual(up.base);
  });

  it('swapping back to the card\'s first move restores its numbers exactly', () => {
    const r = rx(['strength'], '3y');
    const first = item(BENCH, { sets: 4, reps: [4, 6], restSec: 180 });
    const fly = swap(first, FLY, r);
    expect({ sets: fly.sets, reps: fly.reps, restSec: fly.restSec }).toEqual({ sets: 3, reps: [8, 10], restSec: 90 });
    const back = swap(fly, BENCH, r);
    expect({ sets: back.sets, reps: back.reps, restSec: back.restSec }).toEqual({ sets: 4, reps: [4, 6], restSec: 180 });
  });

  it("a plan day keeps the slot's sets; a style card's own reps by kind; a pair keeps its sets and rest", () => {
    const first = item(BENCH, { sets: 4, reps: [4, 6], restSec: 180 });
    expect(swap(first, FLY, rx(['strength'], '3y', { id: 'plan', plan: {} })).sets).toBe(4);
    expect(swap(first, FLY, rx(['strength'], '3y', { id: 'pump' })).reps).toEqual([10, 15]);
    const paired = swap({ ...first, group: 0 }, FLY, rx(['strength'], '3y'));
    expect({ sets: paired.sets, restSec: paired.restSec, reps: paired.reps }).toEqual({ sets: 4, restSec: 180, reps: [8, 10] });
  });
});

describe('SWAP1 in the live workout', () => {
  const squat = quickEntry('squat', 'Squat', 'barbell', 0, undefined, { sets: 4, reps: [8, 12], restSec: 90 });
  const rxOf = () => ({ sets: 99, reps: [4, 6] as [number, number], restSec: 180 });
  const base = { planEntries: [squat], make: () => squat, nameOf: (id: string) => id, rxOf };

  it('a logged set stays as it is; what is left of the slot gets the new move\'s reps and rest', () => {
    const rows = liveEntries({ ...base, exerciseIds: ['squat', 'smith'], swaps: [{ slot: 'squat', current: 'smith', kept: ['squat'] }], sets: [{ exerciseId: 'squat', kind: 'work' }] });
    const [kept, now] = rows;
    expect(kept).toMatchObject({ exerciseId: 'squat', sets: 1, reps: [8, 12], restSec: 90 });
    expect(now).toMatchObject({ exerciseId: 'smith', sets: 3, reps: [4, 6], restSec: 180, statedRest: 180, setsText: '3 sets × 4 to 6', amount: '4 to 6 reps' });
  });

  it("the gym's own adapt keeps the slot's numbers; no rule given keeps them too", () => {
    const auto = liveEntries({ ...base, exerciseIds: ['smith'], swaps: [{ slot: 'squat', current: 'smith', auto: true }], sets: [] });
    expect(auto[0]).toMatchObject({ sets: 4, reps: [8, 12], restSec: 90 });
    const plain = liveEntries({ ...base, rxOf: undefined, exerciseIds: ['smith'], swaps: [{ slot: 'squat', current: 'smith' }], sets: [] });
    expect(plain[0]).toMatchObject({ sets: 4, reps: [8, 12], restSec: 90 });
  });

  it('a plan row keeps its own style of words; a weekly table number goes with the old move', () => {
    const plan = { ...squat, setsText: '4 sets × 5', line: '4 sets × 5 reps · 150 s rest', reps: 5, prescription: { sets: 4, reps: 5 } };
    const e = withNumbers(plan, { sets: 4, reps: [8, 10], restSec: 90 });
    expect(e.line).toBe('4 sets × 8 to 10 reps · 90 s rest');
    expect(e.prescription).toBeUndefined();
    expect(rxLine({ sets: 3, seconds: [30, 45], restSec: 60 })).toBe('30 to 45 sec · 60 s rest');
  });
});
