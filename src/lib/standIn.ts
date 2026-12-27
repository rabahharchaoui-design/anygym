// What the app puts in by itself for a move this gym cannot do: the one place that picks it, for a day at Start,
// Preview, Quick's plan day and the reveal (adaptDay.ts), a gym switch in the middle of a workout (gymSwitch.ts)
// and a plan made around their answers (intake/easePlan.ts). Never a move on the never list: the next one that
// fits comes in, and with none left nothing does, for the reason that is true. Quick's own change to a plan day
// (quickPlan.ts) and the coach's variation (db/coachData.ts) pick theirs here too. Pure.
import { becauseWords } from './gapWords';
import type { GymKit } from './picker';
import { swapCandidates, workoutIdOf, type SwapData, type SwapOptions } from './swap';

export type StandIn = {
  /** What goes in. Undefined: nothing fits. */
  to: string | undefined;
  /** Everything that could, best first: Quick ranks what they swiped away last. */
  all: string[];
  /** What would go in if there were no never list: only a day too short without it takes it back (easePlan). */
  first: string | undefined;
  /** How many moves that fit are on the never list, when that is why nothing goes in; else 0. */
  asked: number;
};

export function standIn(data: SwapData, id: string, gym: GymKit, opts: SwapOptions, never?: (id: string) => boolean): StandIn {
  const found = swapCandidates(data, id, gym, opts).map(workoutIdOf);
  const all = never ? found.filter((x) => !never(x)) : found;
  const to = all[0];
  return { to, all, first: found[0], asked: to ? 0 : new Set(found.map(data.sameAs)).size };
}

/** Why nothing goes in, on a changed row: "no cable here", or "no cable, and you asked never to see the one that fits here". */
export const nothingFits = (missing: string | null, { asked }: Pick<StandIn, 'asked'>): string =>
  asked ? `no ${missing}, and ${becauseWords({ why: ['never'], count: { never: asked } })}` : `no ${missing} here`;
