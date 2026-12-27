// A shipped plan made around the joints to go easy on (SPEC 15), for the reveal's last resort: nothing else
// fits and the generator cannot build a week here (four days or more with no gear). The shipped plan itself
// is never edited: this writes a new definition, saved like a generated one. Each move the one rule
// (order.ts easyOnAvoids) rules out, and each on the never list, becomes one of Replace's choices at this gym
// (easySwaps); with none, it is left out. A day needs MIN_MOVES, as in a built plan: below that its moves on
// the never list come back, only as many as it takes, and the reveal names them. A joint is never given way:
// a day that stays short makes no plan. The words are gapWords' (easedLine, easedMoves). Pure.
import { MIN_MOVES } from '../generatorRules';
import { hashText } from '../generator/raw';
import { easedLine, JOINT_WORD, jointList } from '../gapWords';
import { easySwaps } from '../easySwaps';
import { neverRule } from '../neverList';
import { easyOnAvoids, type Profile } from '../order';
import type { GymKit } from '../picker';
import type { Plan, PlanBlock, PlanItem } from '../plans';
import { standIn } from '../standIn';
import { requiresOf, supports, swapCandidates, workoutIdOf, type SwapData, type SwapOptions } from '../swap';

/** Whose word took the move out: a joint to go easy on, or the list of exercises never wanted. */
type Why = 'easy' | 'never';
/** What happened to a move on one of its days (1 is the first): `to` another move, it `stays` (a never-list move the day could not do without), or neither: left out. */
export type DayFate = { day: number; to?: string; stays?: true };
/** Every move their answers ruled out, once each, with each day it was on (the words: gapWords easedLine, easedMoves). */
export type EasedMove = { name: string; why: Why; days: DayFate[] };
export type Eased = { moves: EasedMove[]; joints: string[] };
export type EasedPlan = { raw: Record<string, unknown>; eased: Eased };

export type EaseDeps = {
  data: SwapData;
  gym: GymKit;
  easyOn: readonly string[];
  never?: readonly string[];
  /** Moves that take years to learn only for someone who has them behind them. */
  skilled: boolean;
  /** How demanding the catalog says a move is, higher is harder: a stand-in is never a step up. Undefined: not known. */
  level: (id: string) => number | undefined;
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

const MADE_FROM = 'Made from ';
/**
 * The name a plan is saved under, among the plans built on this phone (`saved`): the one it already has there, else
 * its own. A plan this file made says little in its name, so a second one takes a number: "No Equipment 3 Day,
 * easy on knees 2". The reveal shows this name, and db/savedPlans.ts saves it.
 */
export function savedNameOf(raw: Record<string, unknown>, plan: Pick<Plan, 'id' | 'name'>, saved: ReadonlyArray<{ id: string; name: string }>): string {
  const own = saved.find((p) => p.id === plan.id);
  if (own) return own.name;
  if (typeof raw.source !== 'string' || !raw.source.startsWith(MADE_FROM)) return plan.name;
  const taken = new Set(saved.map((p) => p.name));
  for (let n = 1; ; n++) {
    const name = n === 1 ? plan.name : `${plan.name} ${n}`;
    if (!taken.has(name)) return name;
  }
}

/** A plan's name is one or two lines on the smallest phone. */
export const EASED_NAME_MAX = 48;
/** "No Equipment 3 Day, easy on knees": the joints by name while they are few and short, else how many. */
function nameOf(base: string, joints: readonly string[]): string {
  const named = `${base}, easy on ${jointList(joints)}`;
  // Room is left for the " 2" of a second plan (db/savedPlans.ts).
  return joints.length <= 2 && named.length <= EASED_NAME_MAX - 3 ? named : `${base}, easy on ${joints.length} joints`;
}

/** The plan with every ruled out move changed or left out, or null when their joints leave a day under MIN_MOVES. */
export function easePlan(plan: Plan, d: EaseDeps): EasedPlan | null {
  const joints = inOrder(d.easyOn);
  const avoid = (id: string) => easyOnAvoids(joints, d.profile(id));
  const never = neverRule(d.data, d.never);
  const moves = new Map<string, EasedMove>();
  const note = (name: string, why: Why, fate: DayFate) => {
    const k = `${why}/${name}`;
    moves.set(k, { name, why, days: [...(moves.get(k)?.days ?? []), fate] });
  };

  const here = (id: string) => {
    const needs = requiresOf(d.data, id);
    return !needs || supports(needs, d.gym);
  };
  const optsOf = (it: PlanItem, others: readonly string[]): SwapOptions => ({ mode: it.seconds !== undefined ? 'seconds' : 'reps', exclude: others });
  /** What this slot holds here: the move, else its swap when the gear is missing: `to` as the day list does it, `first` before the never list. */
  const onTheDay = (id: string, opts: SwapOptions) => (here(id) ? { to: id, first: id } : standIn(d.data, id, d.gym, { ...opts, avoid }, never));
  /** Who rules this slot out: its own move, or what the day list would put in its place. */
  const ruledOut = (id: string, opts: SwapOptions): Why | null => {
    if (avoid(id)) return 'easy';
    if (never(id)) return 'never';
    const next = onTheDay(id, opts).first;
    if (next) return never(next) ? 'never' : null;
    return swapCandidates(d.data, id, d.gym, opts).length ? 'easy' : null;
  };
  /** The slot with another move: its own sets, reps and rest; its note was about the first one. */
  const become = (it: PlanItem, to: string): PlanItem => {
    if (to === it.exerciseId) return it;
    const { note: _, eachSide: __, ...slot } = it;
    return { ...slot, exerciseId: to, name: d.name(to), ...(d.eachSide(to) ? { eachSide: true } : {}) };
  };

  const days: Plan['days'] = [];
  for (const [n, day] of plan.days.entries()) {
    const slots = day.blocks.flatMap((b) => b.items);
    const now: Array<PlanItem | undefined> = [...slots];
    const others = (i: number) => now.flatMap((x, j) => (x && j !== i ? [x.exerciseId] : []));
    const out: number[] = [];
    slots.forEach((it, i) => {
      const opts = optsOf(it, others(i));
      const why = ruledOut(it.exerciseId, opts);
      if (!why) return;
      // A move of no known level never stands in, and for one only the easiest do.
      const most = d.level(it.exerciseId) ?? 0;
      const allow = (x: string) => !never(x) && (d.skilled || !d.profile(x).advanced) && (d.level(x) ?? Infinity) <= most;
      const [to] = easySwaps(d.data, it.exerciseId, d.gym, opts, joints, d.profile, allow).found.map(workoutIdOf);
      now[i] = to ? become(it, to) : undefined;
      if (to) note(it.name, why, { day: n + 1, to: d.name(to) });
      else if (why === 'easy') note(it.name, why, { day: n + 1 });
      else out.push(i);
    });
    /** Moves the day really has here: `to`, or `first` for what the joints alone leave. */
    const count = (as: 'to' | 'first') => now.filter((it, i) => it && onTheDay(it.exerciseId, optsOf(it, others(i)))[as]).length;
    for (const i of out) {
      const it = slots[i]!;
      const id = count('to') < MIN_MOVES ? onTheDay(it.exerciseId, optsOf(it, others(i))).first : undefined;
      if (!id || others(i).some((x) => d.data.sameAs(x) === d.data.sameAs(id))) {
        note(it.name, 'never', { day: n + 1 });
        continue;
      }
      now[i] = become(it, id);
      note(now[i]!.name, 'never', { day: n + 1, stays: true });
    }
    if (count('first') < MIN_MOVES) return null;
    let at = 0;
    const blocks = day.blocks.flatMap((b): PlanBlock[] => {
      const items = b.items.flatMap(() => now[at++] ?? []);
      return items.length ? [{ ...b, kind: items.length > 1 ? 'pair' : 'single', items }] : [];
    });
    days.push({ ...day, blocks });
  }

  const eased: Eased = { moves: [...moves.values()], joints };
  const { id: _, days: __, name, summary, ...head } = plan;
  const body = {
    ...head,
    name: joints.length ? nameOf(name, joints) : name,
    summary: [summary, easedLine(eased)].filter(Boolean).join(' '),
    source: `${MADE_FROM}${plan.id}`,
    days: days.map(({ blocks, finisher, ...day }) => ({
      ...day,
      blocks: blocks.map(rawBlock),
      ...(finisher ? { finisher: { name: finisher.name, ...(finisher.minutes !== null ? { minutes: finisher.minutes } : {}), ...(finisher.requires ? { requires: finisher.requires } : {}) } } : {}),
    })),
  };
  return { raw: { id: `mine-${hashText(JSON.stringify(body))}`, ...body }, eased };
}
