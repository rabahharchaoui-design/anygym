// PLAN SWAP1 (SPEC 7.3): the numbers a swapped-in move gets. The plan generator's own rule
// (generator/prescribe.ts) is asked for THAT move, for this person's goal and experience; nothing here
// restates the rep ranges, set counts or rests. Pure.
//
// Always worked out from the slot's ORIGINAL numbers (what the plan or card gave the slot before any
// swap), never from the move swapped in before: a second swap is the new move's own answer, and
// swapping back to the slot's own move gives back exactly its original numbers.
import type { ExperienceId, GoalId } from './intake/options';
import type { Range } from './generatorRules';
import { setsFor } from './generatorRules';
import { contextOf } from './generator/context';
import { prescribe, setCap } from './generator/prescribe';
import type { Item } from './generator/types';
import { isCompound, type Profile } from './order';
import { candidateById, type SwapData } from './swap';

/** What a slot (or a move in it) is done for: sets, reps or a hold, and the rest after a set. */
export type SlotNumbers = { sets: number; reps?: Range | number; seconds?: Range | number; restSec: number };

/** Who the numbers are for: the intake's goals (Main first) and experience. */
export type RxPerson = { goals: readonly GoalId[]; experience?: ExperienceId | undefined };

export type RxDeps = { data: SwapData; profile: (id: string) => Profile };

export type RxOptions = {
  /**
   * 'slot': the slot's set count stays (a live plan workout: Finish counts the slot's sets).
   * 'own' (default): a move of another kind (compound or isolation) moves the count by the generator's
   * difference between the two kinds (SPEC 7.3), so a focus extra or a time trim the slot had stays.
   */
  sets?: 'slot' | 'own';
  /** A superset or circuit member: the group's sets and rest stay (one round, one rest); only the reps follow the move. */
  grouped?: boolean;
  /** A Quick style's own reps by kind (the card builder's override of the goal's range). */
  classReps?: { compound: Range; other: Range };
};

/** Where the numbers came from: the generator for this move, or the slot's own (swap back, or no honest answer). */
export type SwapRx = SlotNumbers & { from: 'generator' | 'slot' };

const NO_GYM = { equipment: [], dumbbellRange: null };

const slotRx = (slot: SlotNumbers): SwapRx => ({
  sets: slot.sets,
  ...(slot.reps !== undefined ? { reps: slot.reps } : {}),
  ...(slot.seconds !== undefined ? { seconds: slot.seconds } : {}),
  restSec: slot.restSec,
  from: 'slot',
});

/**
 * The numbers `to` gets in the slot `slotId` (whose original numbers are `slot`). The slot's own numbers
 * come back for the slot's own move, and whenever the generator has no honest answer for `to`: it is in
 * no movement ladder, it is not a lift (a stretch, cardio), or it is counted another way than the slot
 * (a hold for reps). Never an invented number.
 */
export function swapPrescription(person: RxPerson, deps: RxDeps, slotId: string, slot: SlotNumbers, to: string, opts: RxOptions = {}): SwapRx {
  if (to === slotId) return slotRx(slot);
  const found = candidateById(deps.data, to);
  const profile = deps.profile(to);
  if (!found || profile.role !== 'lift') return slotRx(slot);
  const timed = found.candidate.timed === true;
  if (timed !== (slot.seconds !== undefined && slot.reps === undefined)) return slotRx(slot);
  const ctx = contextOf({ goals: person.goals, ...(person.experience ? { experience: person.experience } : {}), gym: NO_GYM }, { data: deps.data, profile: deps.profile, name: (id) => id });
  const it: Item = { id: to, key: to, candidate: found.candidate, profile, pattern: found.pattern, sets: 0, extra: 0, rest: 0 };
  prescribe(ctx, it, false);
  const compound = isCompound(profile);
  const out: SwapRx = { sets: setsOf(slot.sets, compound, slotId, ctx, deps, opts), restSec: opts.grouped ? slot.restSec : it.rest, from: 'generator' };
  if (it.seconds) out.seconds = it.seconds;
  else if (it.reps) out.reps = opts.classReps ? (compound ? opts.classReps.compound : opts.classReps.other) : it.reps;
  return out;
}

/** SPEC 7.3 sets: the slot's count, moved by the generator's difference when the kind of move changes. */
function setsOf(slotSets: number, compound: boolean, slotId: string, ctx: ReturnType<typeof contextOf>, deps: RxDeps, opts: RxOptions): number {
  if (opts.sets === 'slot' || opts.grouped) return slotSets;
  const slotProfile = deps.profile(slotId);
  if (slotProfile.role !== 'lift') return slotSets;
  const was = isCompound(slotProfile);
  if (was === compound) return slotSets;
  const exp = ctx.input.experience;
  const comeback = ctx.main === 'comeback' || ctx.also === 'comeback';
  const moved = slotSets + setsFor(exp, compound, comeback) - setsFor(exp, was, comeback);
  return Math.max(1, Math.min(setCap(ctx), moved));
}
