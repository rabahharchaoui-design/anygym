// PLAN SWAP1: a swapped-in move gets the generator's numbers for THAT move (SPEC 7.3), worked out from
// the slot's original numbers, never inherited from an earlier swap; swapping back restores the slot.
import { describe, expect, it } from 'vitest';
import { DECK_SWAP_DATA } from '../../data/patterns';
import { profileFor } from '../../data/order';
import { PRESCRIPTION, setsFor, type GoalFamily } from '../generatorRules';
import type { GoalId } from '../intake/options';
import { swapPrescription, type SlotNumbers } from '../swapPrescription';

const deps = { data: DECK_SWAP_DATA, profile: (id: string) => profileFor(id) };
const BENCH = 'Barbell_Bench_Press_-_Medium_Grip';
const DB_BENCH = 'dumbbell-bench-press';
const FLY = 'Dumbbell_Flyes';
const PEC_DECK = 'machine-seated-chest-fly';
const PULL_UP = 'wide-grip-pull-up';
const PULLDOWN = 'lat-machine-wide-grip-pulldown';
const CURL = 'Dumbbell_Bicep_Curl';
const PLANK = 'elbow-plank';
const CRUNCH = 'crunch';

/** What a generated strength plan gives a bench (3+ years): 4 x 4 to 6, 180 s. */
const strengthBench: SlotNumbers = { sets: 4, reps: [4, 6], restSec: 180 };

const GOALS: Array<[GoalId, GoalFamily]> = [
  ['strength', 'strength'],
  ['muscle', 'muscle'],
  ['fat_loss', 'fat_loss'],
  ['health', 'health'],
  ['athletic', 'athletic'],
];

describe('SWAP1 swapPrescription', () => {
  it('the ids used here are a compound and an isolation as the generator sees them', () => {
    expect(profileFor(BENCH).tier).toBeLessThanOrEqual(1);
    expect(profileFor(FLY).tier).toBeGreaterThan(1);
    expect(profileFor(PULLDOWN).tier).toBeLessThanOrEqual(1);
  });

  for (const [goal, family] of GOALS) {
    it(`${goal}: a compound gets the compound range, an isolation the accessory range and rest`, () => {
      const person = { goals: [goal], experience: '1_2y' as const };
      const slot: SlotNumbers = { sets: 3, reps: [1, 2], restSec: 1 };
      const compound = swapPrescription(person, deps, BENCH, slot, DB_BENCH);
      expect(compound.from).toBe('generator');
      expect(compound.reps).toEqual(goal === 'strength' ? PRESCRIPTION.strength.compoundReps : PRESCRIPTION[family].compoundReps);
      expect(compound.restSec).toBeGreaterThanOrEqual(PRESCRIPTION[family].compoundRest);
      const iso = swapPrescription(person, deps, CURL, slot, 'Hammer_Curls');
      expect(iso.reps).toEqual(PRESCRIPTION[family].accessoryReps);
      expect(iso.restSec).toBe(PRESCRIPTION[family].accessoryRest);
      // 1 to 2 years: 3 sets on both kinds (SPEC 7.3), so the slot's count stays.
      expect(compound.sets).toBe(3);
      expect(iso.sets).toBe(3);
    });
  }

  it('a fly on a strength goal is never 4 x 4 to 6: the accessory range, its rest, one set fewer (3+ years)', () => {
    const rx = swapPrescription({ goals: ['strength'], experience: '3y' }, deps, BENCH, strengthBench, FLY);
    expect(rx).toEqual({ sets: 3, reps: [8, 10], restSec: 90, from: 'generator' });
    expect(setsFor('3y', false, false)).toBe(3);
  });

  it('a brand new lifter: compound to isolation moves 3 sets to 2, and back up for the other way', () => {
    const person = { goals: ['muscle' as const], experience: 'new' as const };
    expect(swapPrescription(person, deps, BENCH, { sets: 3, reps: [8, 12], restSec: 120 }, FLY).sets).toBe(2);
    expect(swapPrescription(person, deps, FLY, { sets: 2, reps: [10, 15], restSec: 60 }, DB_BENCH).sets).toBe(3);
  });

  it('a focus extra or a time trim of the slot stays: the count moves by the difference only', () => {
    const rx = swapPrescription({ goals: ['strength'], experience: '3y' }, deps, BENCH, { sets: 2, reps: [4, 6], restSec: 180 }, FLY);
    expect(rx.sets).toBe(1);
    const capped = swapPrescription({ goals: ['muscle'], experience: '3y' }, deps, FLY, { sets: 4, reps: [10, 15], restSec: 60 }, DB_BENCH);
    expect(capped.sets).toBe(4); // never over SPEC 7.3's ceiling
  });

  it('a pull-up swap never sticks: the second swap is worked out from the slot, for the new move', () => {
    const person = { goals: ['muscle' as const], experience: '3y' as const };
    const slot: SlotNumbers = { sets: 4, reps: [8, 12], restSec: 120 };
    const first = swapPrescription(person, deps, PULLDOWN, slot, PULL_UP);
    // The generator's answer for a pull-up (a bodyweight compound: its rest stays about 90 s or the goal's).
    expect(first.reps).toEqual(PRESCRIPTION.muscle.compoundReps);
    expect(first.restSec).toBe(90);
    // Quick's own rule may show the pull-up at 5 to 8; the next swap is asked from the slot, not from that.
    const second = swapPrescription(person, deps, PULLDOWN, slot, 'Close-Grip_Front_Lat_Pulldown');
    expect(second.reps).toEqual([8, 12]);
    expect(second.restSec).toBe(120);
    expect(second.sets).toBe(4);
  });

  it('swapping back to the slot gives its original numbers exactly, even ones the generator would not give', () => {
    const curated: SlotNumbers = { sets: 5, reps: 5, restSec: 200 };
    expect(swapPrescription({ goals: ['muscle'] }, deps, BENCH, curated, BENCH)).toEqual({ sets: 5, reps: 5, restSec: 200, from: 'slot' });
  });

  it('a timed move gets the generator hold; a hold never stands in for reps (the slot stays)', () => {
    const plank: SlotNumbers = { sets: 3, seconds: [30, 45], restSec: 60 };
    const side = swapPrescription({ goals: ['muscle'], experience: 'new' }, deps, PLANK, plank, PLANK);
    expect(side.from).toBe('slot');
    const reps = swapPrescription({ goals: ['muscle'] }, deps, PLANK, plank, CRUNCH);
    expect(reps).toEqual({ ...plank, from: 'slot' });
    const hold = swapPrescription({ goals: ['muscle'], experience: 'new' }, deps, CRUNCH, { sets: 2, reps: [10, 15], restSec: 60 }, PLANK);
    expect(hold.from).toBe('slot');
  });

  it('no honest answer keeps the slot: a move in no ladder, or not a lift', () => {
    const slot: SlotNumbers = { sets: 3, reps: [8, 12], restSec: 90 };
    expect(swapPrescription({ goals: ['muscle'] }, deps, BENCH, slot, 'not-a-move')).toEqual({ ...slot, from: 'slot' });
  });

  it('a superset or circuit member keeps the group sets and rest; only the reps follow the move', () => {
    const rx = swapPrescription({ goals: ['strength'], experience: '3y' }, deps, BENCH, { sets: 3, reps: [4, 6], restSec: 60 }, PEC_DECK, { grouped: true });
    expect(rx).toEqual({ sets: 3, reps: [8, 10], restSec: 60, from: 'generator' });
  });

  it("a live plan workout keeps the slot's sets (Finish counts them); a Quick style's own reps by kind win", () => {
    const live = swapPrescription({ goals: ['strength'], experience: '3y' }, deps, BENCH, strengthBench, FLY, { sets: 'slot' });
    expect(live).toEqual({ sets: 4, reps: [8, 10], restSec: 90, from: 'generator' });
    const style = swapPrescription({ goals: ['strength'] }, deps, BENCH, strengthBench, FLY, { classReps: { compound: [8, 12], other: [10, 15] } });
    expect(style.reps).toEqual([10, 15]);
  });

  it('logged sets are never an input: the answer depends only on the slot, the move and the person', () => {
    const a = swapPrescription({ goals: ['strength'], experience: '3y' }, deps, BENCH, strengthBench, FLY);
    const b = swapPrescription({ goals: ['strength'], experience: '3y' }, deps, BENCH, { ...strengthBench }, FLY);
    expect(a).toEqual(b);
    expect(strengthBench).toEqual({ sets: 4, reps: [4, 6], restSec: 180 });
  });
});
