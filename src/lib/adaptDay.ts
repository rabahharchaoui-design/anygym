// A plan day meets a gym (PLAN 3.4, SPEC 7.5; moved out of swap.ts, code organization). Pure: the swap
// data is passed in. What the day list, Preview, Quick's plan card and the reveal all run.
import type { SessionSwap } from '../db/types';
import { missingHere } from './missingGear';
import type { GymKit } from './picker';
import type { WorkoutEntry } from './planWorkout';
import { nothingFits, standIn } from './standIn';
import { requiresOf, supports, type SwapData, type SwapOptions, type SwapState } from './swap';

export type AdaptEntry = Pick<WorkoutEntry, 'exerciseId' | 'seconds' | 'finisher'>;

/**
 * What a plan day does at this gym (SPEC 7.5). "Always use this" first, while this gym can do it. Then
 * only an exercise whose gear is known and missing changes: to its best candidate, or marked as
 * nothing fits. A gear that is not known for sure leaves the plan's exercise alone, and a
 * supported exercise is never replaced by something "better".  `avoid` (Go easy on) and
 * `never` (their never list): never the stand in. An "Always use this" pick is their own later word, so it stays.
 */
export function adaptDay(data: SwapData, entries: readonly AdaptEntry[], gym: GymKit, always: Readonly<Record<string, string>> = {}, avoid?: SwapOptions['avoid'], never?: (id: string) => boolean): SwapState {
  const exerciseIds = entries.map((e) => e.exerciseId);
  const swaps: SessionSwap[] = [];
  const replace = (id: string, to: string) => {
    exerciseIds[exerciseIds.indexOf(id)] = to;
  };
  for (const e of entries) {
    const id = e.exerciseId;
    const pick = always[id];
    const others = () => exerciseIds.filter((x) => x !== id);
    if (pick && pick !== id && !others().some((x) => data.sameAs(x) === data.sameAs(pick))) {
      const needs = requiresOf(data, pick);
      if (needs && supports(needs, gym)) {
        replace(id, pick);
        swaps.push({ slot: id, current: pick, always: true });
        continue;
      }
    }
    if (e.finisher) continue;
    // A plan exercise's own row, else (generated plans, PLAN 3.5) its ladder candidate's gear.
    const needs = requiresOf(data, id);
    if (!needs || supports(needs, gym)) continue;
    const reason = missingHere(needs, gym)!;
    const next = standIn(data, id, gym, { mode: e.seconds !== undefined ? 'seconds' : 'reps', exclude: others(), avoid }, never);
    if (next.to) {
      replace(id, next.to);
      swaps.push({ slot: id, current: next.to, auto: true, reason });
    } else {
      swaps.push({ slot: id, current: id, noFit: true, reason: nothingFits(reason, next) });
    }
  }
  return { exerciseIds, swaps };
}
