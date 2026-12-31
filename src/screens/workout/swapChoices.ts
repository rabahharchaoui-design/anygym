// What the Replace sheet offers for one row (PLAN 3.4, SPEC 7.2; moved out of useWorkout.ts when PLAN
// SWAP1 added each card's own sets and reps). Reads nothing itself: the workout's reads are passed in.
import type { Load, SessionSwap } from '../../db/types';
import type { GymKit } from '../../lib/picker';
import type { WorkoutEntry } from '../../lib/planWorkout';
import type { DemoImages } from '../../lib/exerciseInfo';
import { SWAP_DATA, countsEachSide } from '../../data/patterns';
import { demoFor } from '../../data/exerciseInfo';
import { profileFor } from '../../data/order';
import { neverRule } from '../../lib/neverList';
import { easySwaps } from '../../lib/easySwaps';
import { patternOf, slotOf, swapOfRow, swapReason, workoutIdOf } from '../../lib/swap';
import { choiceLine, type swapRxOf } from './swapNumbers';

/** PLAN SWAP1: `sets`, the card's "8 to 10 reps · 90 s rest" for this move here (none when nothing is sure). */
export type SwapChoice = { id: string; name: string; reason: string; loadType: Load['kind'] | undefined; photo: DemoImages | null; sets?: string; /** Issue 19: another movement than the slot's own, all of which Go easy on rules out. */ close?: true };

export type SwapChoices = {
  /** The exercise this row's slot started with, when another one is in it now. */
  restore?: { id: string; name: string };
  /** The plan's "Always use this" pick for this slot, and the slot's id, when there is one. */
  always?: { slot: string; name: string };
  /** Best first (SPEC 7.2): this gym can do them. PLAN 3.5f: the whole pool (the deck shows one at a time, the list up to 6). */
  choices: SwapChoice[];
  /** The exercise is in no ladder: the app has no sure swap for it. */
  noPattern: boolean;
  /** Issue 19: "Going easy on your wrists", when that alone leaves nothing to offer. */
  easing?: string;
  /** Their never list left out something that fits here. */
  neverLeft?: true;
  /** PLAN 3.5f: this workout's id (a left on a Replace card counts once per workout). */
  workout?: string;
};

export type ChoiceReads = {
  swaps: readonly SessionSwap[] | undefined;
  exerciseIds: readonly string[];
  kit: GymKit | undefined;
  workout: string | undefined;
  /** Joints to go easy on (the intake): what loads them is never offered. */
  easyOn: readonly string[] | undefined;
  /** What they said in the intake never to show: never offered (the sheet leaves out what was hidden on a card). */
  never: readonly string[] | undefined;
  /** The plan's "Always use this" pick for a slot, if any. */
  alwaysOf: (slot: string) => string | undefined;
  /** The row of an exercise now, and the slot's own row as the plan (or the Quick card) gave it. */
  entryOf: (id: string) => WorkoutEntry | undefined;
  slotEntryOf: (slot: string) => WorkoutEntry | undefined;
  nameOf: (id: string) => string;
  loadTypeOf: (id: string) => Load['kind'] | undefined;
  rxOf: ReturnType<typeof swapRxOf>;
};

export function swapChoicesOf(id: string, r: ChoiceReads): SwapChoices {
  const row = swapOfRow(r.swaps, id);
  const slot = slotOf(r.swaps, id);
  const entry = r.entryOf(id);
  const out: SwapChoices = { choices: [], noPattern: !patternOf(SWAP_DATA, slot) && !patternOf(SWAP_DATA, id), ...(r.workout ? { workout: r.workout } : {}) };
  if (row && row.current !== row.slot) out.restore = { id: row.slot, name: r.nameOf(row.slot) };
  const pick = r.alwaysOf(slot);
  if (pick) out.always = { slot, name: r.nameOf(pick) };
  if (!r.kit) return out;
  const kit = r.kit;
  // Earlier exercises of this same slot may come back; anything else in the workout is taken.
  const mine = new Set([slot, ...(row?.kept ?? [])]);
  const timed = entry?.seconds !== undefined || (entry?.reps === undefined && r.loadTypeOf(id) === 'timed');
  const { found: fits, easing } = easySwaps(SWAP_DATA, patternOf(SWAP_DATA, slot) ? slot : id, kit, { mode: timed ? 'seconds' : 'reps', exclude: r.exerciseIds.filter((x) => !mine.has(x)).concat(id, slot) }, r.easyOn, profileFor);
  const never = neverRule(SWAP_DATA, r.never);
  const found = fits.filter((c) => !never(workoutIdOf(c)));
  if (found.length < fits.length) out.neverLeft = true;
  if (easing && !fits.length) out.easing = easing;
  // The slot's own numbers, as the plan (or the Quick card) gave them: every choice is worked out from these.
  const slotEntry = r.slotEntryOf(slot) ?? (slot === id ? entry : undefined);
  out.choices = found.map((c) => {
    const to = workoutIdOf(c);
    const sets = choiceLine(r.rxOf, slotEntry, to, countsEachSide(to));
    return { id: to, name: r.nameOf(to), reason: easing ?? swapReason(SWAP_DATA, slot, c, kit), loadType: r.loadTypeOf(to), photo: demoFor(to), ...(sets ? { sets } : {}), ...(easing ? { close: true as const } : {}) };
  });
  return out;
}
