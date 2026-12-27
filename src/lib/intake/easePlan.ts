// A shipped plan made around the joints to go easy on (SPEC 15), for the reveal's last resort: nothing else
// fits and the generator cannot build a week here (four days or more with no gear). The shipped plan itself
// is never edited: this writes a new definition, saved like a generated one. Each move the one rule
// (order.ts easyOnAvoids) rules out, and each on the never list (as the generator leaves out), becomes Replace's
// own first choice at this gym (easySwaps); with none, it is left out, and the reveal says both (gapWords
// easedLine). Pure.
import { hashText } from '../generator/raw';
import { easedLine, JOINT_WORD, jointList } from '../gapWords';
import { easySwaps } from '../easySwaps';
import { easyOnAvoids, type Profile } from '../order';
import type { GymKit } from '../picker';
import type { Plan, PlanBlock, PlanItem } from '../plans';
import { requiresOf, supports, swapCandidates, workoutIdOf, type SwapData, type SwapOptions } from '../swap';
import { list } from '../words';

/** Whose word took the move out: a joint to go easy on, or the list of exercises never wanted. */
type Why = 'easy' | 'never';
/** What changed, by name, each once: moves that became another, and moves left out. `never`: the never list is kept to as well. */
export type Eased = { changed: Array<{ from: string; to: string; why: Why }>; left: Array<{ name: string; why: Why }>; joints: string[]; never?: true };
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

/** The joints in the app's own order, whatever order they were tapped in: the same answers, the same plan. */
const inOrder = (easyOn: readonly string[]) => Object.keys(JOINT_WORD).filter((j) => easyOn.includes(j));

/** The plan with every ruled out move changed or left out, or null when a day would hold nothing. */
export function easePlan(plan: Plan, d: EaseDeps): EasedPlan | null {
  const joints = inOrder(d.easyOn);
  const avoid = (id: string) => easyOnAvoids(joints, d.profile(id));
  const neverKeys = new Set((d.never ?? []).map(d.data.sameAs));
  const never = (id: string) => neverKeys.has(d.data.sameAs(id));
  const changed = new Map<string, { to: string; why: Why }>();
  const left = new Map<string, Why>();
  const onGear = new Set<string>();

  /** Who rules this slot out at this gym: its own move, or (its gear is not here) what the day list would put in its place. */
  const ruledOut = (id: string, opts: SwapOptions): Why | null => {
    if (avoid(id)) return 'easy';
    if (never(id)) return 'never';
    const needs = requiresOf(d.data, id);
    if (!needs || supports(needs, d.gym)) return null;
    const next = swapCandidates(d.data, id, d.gym, { ...opts, avoid })[0];
    if (next) return never(workoutIdOf(next)) ? 'never' : null;
    return swapCandidates(d.data, id, d.gym, opts).length ? 'easy' : null;
  };

  /** The move for this slot: itself, its stand in, or undefined (left out). */
  const ease = (it: PlanItem, others: readonly string[]): PlanItem | undefined => {
    const id = it.exerciseId;
    const opts = { mode: it.seconds !== undefined ? ('seconds' as const) : ('reps' as const), exclude: [...others] };
    const why = ruledOut(id, opts);
    if (!why) return it;
    const to = easySwaps(d.data, id, d.gym, opts, joints, d.profile).found.map(workoutIdOf).find((x) => !never(x) && (d.skilled || !d.profile(x).advanced));
    if (!to) {
      left.set(it.name, why);
      return undefined;
    }
    changed.set(it.name, { to: d.name(to), why });
    if (requiresOf(d.data, to)?.length) onGear.add(d.name(to));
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

  const eased: Eased = { changed: [...changed].map(([from, x]) => ({ from, ...x })), left: [...left].map(([name, why]) => ({ name, why })), joints, ...(d.never ? { never: true as const } : {}) };
  // Every joint, what became of each move on the never list, and a stand in that takes this gym's gear, so two
  // plans from different answers never share a name.
  const said = (x: Eased['changed'][number]) => x.why === 'never' || onGear.has(x.to);
  const gone = eased.left.filter((x) => x.why === 'never').map((x) => x.name);
  const about = [`easy on ${jointList(joints)}`, ...eased.changed.filter(said).map((x) => `${x.to} for ${x.from}`), ...(gone.length ? [`without ${list(gone)}`] : [])];
  const { id: _, days: __, name, summary, ...head } = plan;
  const body = {
    ...head,
    name: [name, ...about].join(', '),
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
