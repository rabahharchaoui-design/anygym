// A shipped plan made around the joints to go easy on (SPEC 15), for the reveal's last resort: nothing else
// fits and the generator cannot build a week here (four days or more with no gear). The shipped plan itself
// is never edited: this writes a new definition, saved like a generated one. Each move the one rule
// (order.ts easyOnAvoids) rules out becomes Replace's own first choice at this gym (easySwaps); with none,
// it is left out, and the reveal says both (gapWords easedLine). Pure.
import { hashText } from '../generator/raw';
import { easedLine, yourJoints } from '../gapWords';
import { easySwaps } from '../easySwaps';
import { easyOnAvoids, type Profile } from '../order';
import type { GymKit } from '../picker';
import type { Plan, PlanBlock, PlanItem } from '../plans';
import { requiresOf, supports, swapCandidates, workoutIdOf, type SwapData } from '../swap';

/** What changed, by name, each once: moves that became another, and moves left out. */
export type Eased = { changed: Array<{ from: string; to: string }>; left: string[]; joints: string[] };
export type EasedPlan = { raw: Record<string, unknown>; eased: Eased };

export type EaseDeps = {
  data: SwapData;
  gym: GymKit;
  easyOn: readonly string[];
  never?: readonly string[];
  /** Moves that take years to learn only for someone who has them behind them. */
  skilled: boolean;
  profile: (id: string) => Profile;
  name: (id: string) => string;
  eachSide: (id: string) => boolean;
};

const rawItem = (it: PlanItem): Record<string, unknown> => {
  const { exerciseId, name, weeks, ...rest } = it;
  return { exercise: name, id: exerciseId, ...rest, ...(weeks ? { weeks: weeks.map(({ sets, reps, rounds }) => (rounds ? { rounds: sets } : { sets, ...(reps !== undefined ? { reps } : {}) })) } : {}) };
};

const rawBlock = (b: PlanBlock): Record<string, unknown> => {
  const { kind: _, items, ...rest } = b;
  return items.length > 1 ? { type: 'superset', ...rest, items: items.map(rawItem) } : { type: 'single', ...rest, ...rawItem(items[0]!) };
};

/** The plan with every ruled out move changed or left out, or null when a day would hold nothing. */
export function easePlan(plan: Plan, d: EaseDeps): EasedPlan | null {
  const joints = d.easyOn.filter((j) => j !== 'none');
  const avoid = (id: string) => easyOnAvoids(joints, d.profile(id));
  const changed = new Map<string, string>();
  const left = new Set<string>();

  /** The move for this slot: itself, its stand in, or undefined (left out). */
  const ease = (it: PlanItem, others: readonly string[]): PlanItem | undefined => {
    const id = it.exerciseId;
    const opts = { mode: it.seconds !== undefined ? ('seconds' as const) : ('reps' as const), exclude: [...others, ...(d.never ?? [])] };
    const needs = requiresOf(d.data, id);
    // Its gear is not here either, and only the list rules out what would stand in for it on the day list.
    const stuck = () => !!needs && !supports(needs, d.gym) && !swapCandidates(d.data, id, d.gym, { ...opts, avoid }).length && swapCandidates(d.data, id, d.gym, opts).length > 0;
    if (!avoid(id) && !stuck()) return it;
    const to = easySwaps(d.data, id, d.gym, opts, joints, d.profile).found.map(workoutIdOf).find((x) => d.skilled || !d.profile(x).advanced);
    if (!to) {
      left.add(it.name);
      return undefined;
    }
    changed.set(it.name, d.name(to));
    // The slot's own sets, reps and rest; its note was about the other move.
    const { note: _, eachSide: __, ...slot } = it;
    return { ...slot, exerciseId: to, name: d.name(to), ...(d.eachSide(to) ? { eachSide: true } : {}) };
  };

  const days = plan.days.map((day) => {
    const ids = day.blocks.flatMap((b) => b.items.map((it) => it.exerciseId));
    let at = -1;
    const blocks = day.blocks.flatMap((b): PlanBlock[] => {
      const items = b.items.flatMap((it) => {
        const i = ++at;
        const next = ease(it, ids.filter((x, j) => j !== i && x !== ''));
        ids[i] = next?.exerciseId ?? '';
        return next ? [next] : [];
      });
      return items.length ? [{ ...b, kind: items.length > 1 ? 'pair' : 'single', items }] : [];
    });
    return { ...day, blocks };
  });
  if (days.some((day) => !day.blocks.length)) return null;

  const eased: Eased = { changed: [...changed].map(([from, to]) => ({ from, to })), left: [...left], joints };
  const { id: _, days: __, name, summary, ...head } = plan;
  const body = {
    ...head,
    name: `${name}, easy on ${yourJoints(joints, 2).replace(/^your /, "")}`,
    summary: [summary, easedLine(eased)].filter(Boolean).join(' '),
    source: `Made from ${plan.id}`,
    days: days.map(({ blocks, finisher, ...day }) => ({
      ...day,
      blocks: blocks.map(rawBlock),
      ...(finisher ? { finisher: { name: finisher.name, ...(finisher.minutes !== null ? { minutes: finisher.minutes } : {}), ...(finisher.requires ? { requires: finisher.requires } : {}) } } : {}),
    })),
  };
  return { raw: { id: `mine-${hashText(JSON.stringify(body))}`, ...body }, eased };
}
