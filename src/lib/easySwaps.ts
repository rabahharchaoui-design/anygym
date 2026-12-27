// Issue 19: what Replace may offer someone who goes easy on a joint (SPEC 15). The same movement first,
// minus what the generator would leave out too (order.ts easyOnAvoids). When that rules out the whole
// movement (a lunge with sore knees), the generator's own next closest one (FALLBACK: a leg press). `allow`: more a plan made for them leaves out (easePlan.ts). Pure.
import { FALLBACK } from './generatorRules';
import { easyOnAvoids, type Profile } from './order';
import type { GymKit } from './picker';
import { yourJoints } from './gapWords';
import { patternOf, supports, swapCandidates, workoutIdOf, type Candidate, type SwapData, type SwapOptions } from './swap';

export type EasySwaps = {
  found: Candidate[];
  /** "Going easy on your knees", when `found` is another movement, or empty, because of it. */
  easing?: string;
};

export function easySwaps(data: SwapData, id: string, gym: GymKit, opts: SwapOptions, easyOn: readonly string[] | undefined, profile: (id: string) => Profile, allow: (id: string) => boolean = () => true): EasySwaps {
  const same = swapCandidates(data, id, gym, opts);
  const easy = (c: Candidate) => !easyOnAvoids(easyOn, profile(workoutIdOf(c))) && allow(workoutIdOf(c));
  const found = same.filter(easy);
  const pattern = patternOf(data, id);
  if (found.length || !same.length || !pattern) return { found };
  const joints = (easyOn ?? []).filter((j) => same.some((c) => easyOnAvoids([j], profile(workoutIdOf(c)))));
  const taken = new Set([id, ...(opts.exclude ?? [])].map(data.sameAs));
  const timed = opts.mode === 'seconds';
  const fits = (c: Candidate) => !taken.has(data.sameAs(workoutIdOf(c))) && !!c.timed === timed && supports(c.requires, gym) && easy(c);
  return { found: FALLBACK[pattern].flatMap((p) => data.patterns[p].candidates.filter(fits)), easing: `Going easy on ${yourJoints(joints)}` };
}
