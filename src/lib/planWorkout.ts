// A plan day as a workout (PLAN 1.10, SPEC 8.2, 20.1). Pure: no Dexie, no React.
// One entry per exercise in day order, with everything the card and the 1.7c set table need:
// target sets, reps or hold, rest, note, and the pair it belongs to. Also decides which card is
// current after a set is logged (pairs alternate: A1, B1, rest, A2, B2, rest...).
import type { RepRange } from './progression';
import { slugify } from './loadTypeRule';
import { amountText, blockRest, itemLine, itemTarget, planRest, setsText, type ItemTarget, type Plan, type PlanReps, type PlanSeconds } from './plans';
import type { ExerciseLoadType } from './loadTypeRule';
import type { SetKind } from '../db/types';

export type WorkoutEntry = {
  exerciseId: string;
  name: string;
  note?: string;
  eachSide?: boolean;
  /** Index of the block in the day; entries of one pair share it. */
  block: number;
  kind: 'single' | 'pair';
  warmup: boolean;
  /** Position inside a pair (0, 1) and the pair's size; 0 and 1 for a single. */
  pairIndex: number;
  pairSize: number;
  sets: number;
  reps?: PlanReps;
  seconds?: PlanSeconds;
  restSec: number;
  /** The rest the plan itself states (the only rest the day list may show), or undefined. */
  statedRest?: number;
  /** "4 sets × 8 to 12" */
  setsText: string;
  /** "4 sets × 8 to 12 · 90 s rest" */
  line: string;
  /** "8 to 12 reps", "45 sec" (the amount on the set line), '' if the plan gives none. */
  amount: string;
  /** The sets are rounds of a timed interval: "Round 1 of 10". */
  rounds?: true;
  /** The day's cardio finisher (last row, timed, no rest). */
  finisher?: true;
  /** weekly_table: the week's prescription for the progression engine (SPEC 6 rule 6). */
  prescription?: { sets: number; reps: number };
  /** PLAN 3.6: one of a time budget's combined stretches (a mobility block, done back to back). */
  mobility?: true;
  /** PLAN 3.4: the gym lacks the gear and nothing fits. Skippable: never "up next" until a set is logged on it. */
  noFit?: true;
  /**
   * PLAN 3.5b round 2: a Quick workout superset or circuit: no rest while another member is still
   * behind in this round, the group's rest after the round (what the estimate charges).
   */
  roundRest?: true;
};

/** Every exercise of a plan day for the given week, in order. */
export function dayWorkout(plan: Plan, dayIndex: number, weekIndex = 0): WorkoutEntry[] {
  const day = plan.days[dayIndex];
  if (!day) return [];
  const out: WorkoutEntry[] = [];
  day.blocks.forEach((b, bi) => {
    b.items.forEach((it, ii) => {
      const t = itemTarget(b, it, weekIndex);
      const e: WorkoutEntry = {
        exerciseId: it.exerciseId,
        name: it.name,
        block: bi,
        kind: b.kind,
        warmup: b.warmup === true,
        pairIndex: ii,
        pairSize: b.items.length,
        sets: t.sets,
        restSec: blockRest(b),
        setsText: setsText(t, false, b.mobility === true, it.eachSide === true),
        line: itemLine(b, it, weekIndex),
        amount: amountText(t, it.eachSide),
      };
      if (it.note) e.note = it.note;
      if (b.mobility) e.mobility = true;
      // PLAN 3.5g: every pair and circuit is done back to back, a plan's own as much as Quick's: no rest
      // while a member is still behind in the round, the block's rest once the round is done.
      if (b.kind === 'pair' && b.items.length > 1) e.roundRest = true;
      if (it.eachSide) e.eachSide = true;
      const stated = planRest(b);
      if (stated !== undefined) e.statedRest = stated;
      if (t.reps !== undefined) e.reps = t.reps;
      if (t.seconds !== undefined) e.seconds = t.seconds;
      if (t.rounds) e.rounds = true;
      if (plan.progressionMode === 'weekly_table' && typeof t.reps === 'number') e.prescription = { sets: t.sets, reps: t.reps };
      out.push(e);
    });
  });
  const f = day.finisher;
  if (f) {
    const time = f.minutes ? `${f.minutes} min` : '';
    const e: WorkoutEntry = {
      exerciseId: finisherId(f.name),
      name: f.name,
      block: day.blocks.length,
      kind: 'single',
      warmup: false,
      pairIndex: 0,
      pairSize: 1,
      sets: 1,
      restSec: 0,
      setsText: time,
      line: time,
      amount: time,
      finisher: true,
    };
    if (f.minutes) e.seconds = f.minutes * 60;
    out.push(e);
  }
  return out;
}

/** Id for a finisher's sets: "finisher-stair-climbing" (not a plan exercise; its own history). */
export const finisherId = (name: string): string => `finisher-${slugify(name)}`;

/** The rep range for double progression: the plan's range, or [n, n] for a fixed count. */
export function repRangeOf(e: Pick<WorkoutEntry, 'reps'>): RepRange | null {
  if (e.reps === undefined) return null;
  return typeof e.reps === 'number' ? [e.reps, e.reps] : e.reps;
}

/** Target hold for the timer: the low end of the plan's hold. */
export function targetSecondsOf(e: Pick<WorkoutEntry, 'seconds'>): number | undefined {
  return e.seconds === undefined ? undefined : typeof e.seconds === 'number' ? e.seconds : e.seconds[0];
}

/** "Set 1 of 4 · 8 to 12 reps", "Round 2 of 10 · 30 sec", "Side 1 of 2 · 80 sec"; past the plan's sets just "Set 5". */
export function setLine(e: Pick<WorkoutEntry, 'sets' | 'amount' | 'rounds' | 'mobility'>, setNumber: number): string {
  // PLAN 3.6g2: the two holds of a stretch in the stretch block are its two sides.
  const word = e.rounds ? 'Round' : e.mobility && e.sets === 2 && setNumber <= 2 ? 'Side' : 'Set';
  if (setNumber > e.sets) return `${word} ${setNumber}`;
  return e.amount ? `${word} ${setNumber} of ${e.sets} · ${e.amount}` : `${word} ${setNumber} of ${e.sets}`;
}

export type DoneCounts = Readonly<Record<string, number>>;

/**
 * Whether a logged set counts toward its exercise's planned sets (PLAN 1.7j, SPEC 20.1, 21.1): a
 * warm up on a normal lift never does (its working rows stay to do); the sets of a dedicated warm
 * up block count on their own. Drops and sets to failure count.
 */
export function countsToward(entry: Pick<WorkoutEntry, 'warmup'> | undefined, kind: SetKind): boolean {
  return kind !== 'warmup' || entry?.warmup === true;
}

/** Planned sets done per exercise: the one count rings, rows left and what comes next use. */
export function doneCounts(entries: readonly WorkoutEntry[], sets: ReadonlyArray<{ exerciseId: string; kind: SetKind }>): Record<string, number> {
  const byId = new Map(entries.map((e) => [e.exerciseId, e]));
  const out: Record<string, number> = {};
  for (const s of sets) if (countsToward(byId.get(s.exerciseId), s.kind)) out[s.exerciseId] = (out[s.exerciseId] ?? 0) + 1;
  return out;
}

/** Sets left on this exercise (one the gym cannot do counts only once a set is logged on it). */
export const hasSetsLeft = (e: Pick<WorkoutEntry, 'exerciseId' | 'sets' | 'noFit'>, done: DoneCounts): boolean => {
  const n = done[e.exerciseId] ?? 0;
  return n < e.sets && !(e.noFit && n === 0);
};

/** The first exercise with sets left, in day order; null when every set is done. */
export function firstOpen(entries: WorkoutEntry[], done: DoneCounts): string | null {
  return entries.find((e) => hasSetsLeft(e, done))?.exerciseId ?? null;
}

/**
 * Which card is current after a set of `logged` (done already counts it):
 *   single: stays until its sets are done, then the next exercise with sets left (after it first,
 *           then from the top), else stays.
 *   pair:   the next exercise in the pair still behind on this round, else back to the first one in
 *           the pair with sets left (the next round), else on past the pair like a single.
 */
export function nextCurrent(entries: WorkoutEntry[], done: DoneCounts, logged: string): string {
  const i = entries.findIndex((e) => e.exerciseId === logged);
  if (i === -1) return logged;
  const e = entries[i]!;
  if (e.kind === 'pair') {
    const pair = entries.filter((x) => x.block === e.block);
    const mine = done[logged] ?? 0;
    const behind = pair.find((x) => x.pairIndex > e.pairIndex && (done[x.exerciseId] ?? 0) < mine && hasSetsLeft(x, done));
    if (behind) return behind.exerciseId;
    const again = pair.find((x) => hasSetsLeft(x, done));
    if (again) return again.exerciseId;
  } else if (hasSetsLeft(e, done)) {
    return logged;
  }
  const after = entries.slice(i + 1).find((x) => hasSetsLeft(x, done));
  return after?.exerciseId ?? firstOpen(entries, done) ?? logged;
}

/**
 * Rest after a set of `logged`, in seconds (0 = no rest): the block's rest, and none after the very
 * last set of the day. Inside a pair or circuit (PLAN 3.5b, 3.5g: Quick groups and plan pairs alike)
 * none while another member is still behind in this round: the rest comes once the round is done.
 * null for an exercise that is not in the plan day (added by hand).
 */
export function restAfter(entries: WorkoutEntry[], done: DoneCounts, logged: string): number | null {
  const e = entries.find((x) => x.exerciseId === logged);
  if (!e) return null;
  if (firstOpen(entries, done) === null) return 0;
  // PLAN 3.5b round 2, 3.5g: inside a group the next member goes straight on; the rest comes once the round is done.
  if (e.roundRest && e.kind === 'pair') {
    const mine = done[logged] ?? 0;
    const behind = entries.some((x) => x !== e && x.block === e.block && x.kind === 'pair' && hasSetsLeft(x, done) && (done[x.exerciseId] ?? 0) < mine);
    if (behind) return 0;
  }
  return e.restSec;
}

/**
 * Whether logging a set of `logged` moves the user on from that exercise (PLAN 2.0g, SPEC 20.2):
 * only the set that completes its LAST planned working set. `doneBefore` is the planned sets done
 * before this one; `extra` is how many of the entry's sets were added by hand (+ Add set). Never for
 * a warm up set, a warm up block or a stretch, never once the plan's own sets were already done
 * (going back to the exercise for an extra set), and never mid exercise, also in a pair.
 */
export function advancesAfterLog(entries: readonly WorkoutEntry[], doneBefore: DoneCounts, logged: string, kind: SetKind, extra = 0): boolean {
  const e = entries.find((x) => x.exerciseId === logged);
  if (!e || e.warmup || isStretchName(e.name) || !countsToward(e, kind)) return false;
  const before = doneBefore[logged] ?? 0;
  return before < e.sets - Math.max(0, extra) && before + 1 >= e.sets;
}

// ---------------------------------------------------------------- quick workout (SPEC 20.3)

/**
 * Sensible defaults for an exercise added by hand (SPEC 20.3), until the intake (SPEC 14) knows
 * the user's goal: 3 sets of 8 to 12 reps, 90 s rest (DEFAULT_PLAN_REST_SEC). Timed holds: 3 sets,
 * no hold length is invented (the first one is timed).
 */
export const QUICK_DEFAULT = { sets: 3, reps: [8, 12] as RepRange, restSec: 90 } as const;

/**
 * A day list entry for an exercise added by hand to a quick workout. `restSec`: the rest Up next
 * suggested for it (SPEC 22 rule 6, kept on the session), shown as its rest.
 */
export function quickEntry(
  exerciseId: string,
  name: string,
  loadType: ExerciseLoadType | undefined,
  block: number,
  restSec?: number,
  /** PLAN 3.5a: the targets a built Quick workout gave it (sets, reps or hold, rest; 3.5b: its superset or circuit). */
  target?: { sets: number; reps?: PlanReps; seconds?: PlanSeconds; restSec: number; pair?: { group: number; index: number; size: number } },
  /** A one sided move (Dec 24 leftover): its target says "each side", as the plan's rows do. */
  eachSide = false,
): WorkoutEntry {
  const timed = loadType === 'timed';
  const t: ItemTarget = target
    ? { sets: target.sets, ...(target.reps !== undefined ? { reps: target.reps } : {}), ...(target.seconds !== undefined ? { seconds: target.seconds } : {}) }
    : timed
      ? { sets: QUICK_DEFAULT.sets }
      : { sets: QUICK_DEFAULT.sets, reps: QUICK_DEFAULT.reps };
  const rest = target ? target.restSec : restSec;
  const e: WorkoutEntry = {
    exerciseId,
    name,
    block,
    kind: 'single',
    warmup: false,
    pairIndex: 0,
    pairSize: 1,
    sets: t.sets,
    restSec: rest ?? QUICK_DEFAULT.restSec,
    setsText: setsText(t, false, false, eachSide),
    line: setsText(t, false, false, eachSide),
    amount: amountText(t, eachSide),
  };
  if (eachSide) e.eachSide = true;
  if (t.reps !== undefined) e.reps = t.reps;
  if (t.seconds !== undefined) e.seconds = t.seconds;
  if (rest !== undefined) e.statedRest = rest;
  // PLAN 3.5b: a superset or circuit member shares its group's block (far from any list index).
  if (target?.pair && target.pair.size > 1) {
    e.kind = 'pair';
    e.block = QUICK_GROUP_BLOCK + target.pair.group;
    e.pairIndex = target.pair.index;
    e.pairSize = target.pair.size;
    e.roundRest = true;
  }
  return e;
}

/** PLAN 3.5b: the block numbers of a built Quick workout's groups start here (never an exercise's own index). */
export const QUICK_GROUP_BLOCK = 100_000;

/**
 * The workout's entries in the session's own order (Reorder, Remove): plan entries for the
 * exercises still in the workout, in exerciseIds order; exercises without a plan entry use `make`.
 */
export function orderEntries(planEntries: WorkoutEntry[], exerciseIds: string[], make: (id: string, index: number) => WorkoutEntry): WorkoutEntry[] {
  const byId = new Map(planEntries.map((e) => [e.exerciseId, e]));
  return exerciseIds.map((id, i) => byId.get(id) ?? make(id, planEntries.length + i));
}

/**
 * Moves an exercise one place up or down (dir −1 / +1). A pair moves as one unit and is never
 * split: moving next to a pair jumps over the whole pair. Returns the new order, or null when
 * it cannot move (already first or last, or the exercise is in a pair).
 */
export function moveInOrder(ids: string[], id: string, dir: -1 | 1, entryOf: (id: string) => Pick<WorkoutEntry, 'kind' | 'block'> | undefined): string[] | null {
  const e = entryOf(id);
  if (!ids.includes(id) || e?.kind === 'pair') return null;
  // Units: runs of one pair, or single exercises.
  const units: string[][] = [];
  for (const x of ids) {
    const ex = entryOf(x);
    const last = units[units.length - 1];
    const prev = last ? entryOf(last[0]!) : undefined;
    if (ex?.kind === 'pair' && last && prev?.kind === 'pair' && prev.block === ex.block) last.push(x);
    else units.push([x]);
  }
  const at = units.findIndex((u) => u.includes(id));
  const to = at + dir;
  if (to < 0 || to >= units.length) return null;
  [units[at], units[to]] = [units[to]!, units[at]!];
  return units.flat();
}

/**
 * The exercise to do next (the highlighted row, SPEC 20.1): carry on from the last one logged
 * (its next set, its pair partner, or the next exercise after it), else the first with sets left.
 * null when every set is done.
 */
export function upNext(entries: WorkoutEntry[], done: DoneCounts, lastLogged?: string): string | null {
  const after = lastLogged && entries.some((e) => e.exerciseId === lastLogged) ? nextCurrent(entries, done, lastLogged) : null;
  const e = after ? entries.find((x) => x.exerciseId === after) : undefined;
  if (e && hasSetsLeft(e, done)) return e.exerciseId;
  return firstOpen(entries, done);
}

/** "4 sets × 8 to 12" with another set count: "3 sets × 8 to 12" (rounds and holds alike). */
export function recount(text: string, n: number): string {
  return text.replace(/^\d+ (sets?|rounds?)\b/, (_, w: string) => `${n} ${w.startsWith('round') ? (n === 1 ? 'round' : 'rounds') : n === 1 ? 'set' : 'sets'}`);
}

/**
 * PLAN 2.2d round 2: the one place the session's row count is applied. Rows added (+ Add set) or
 * removed (Remove set) per exercise change its sets and its "N sets × …" lines, so the day list, the
 * done ring, the set line, the finish lines and the 60% rule all count the same rows. Never below 0.
 */
export function adjustEntries<E extends Pick<WorkoutEntry, 'exerciseId' | 'sets' | 'setsText' | 'line'>>(entries: readonly E[], adjust: Readonly<Record<string, number>> | undefined): E[] {
  if (!adjust) return [...entries];
  return entries.map((e) => {
    const by = adjust[e.exerciseId] ?? 0;
    if (!by) return e;
    const sets = Math.max(0, e.sets + by);
    return { ...e, sets, setsText: recount(e.setsText, sets), line: recount(e.line, sets) };
  });
}

/** How much of a plan day a finished workout covered (Today's week strip, the finish screen). */
/** `logged` / `planned`: working sets (each exercise capped at its plan), the numbers behind `share`. */
export type DayProgress = { done: number; total: number; share: number; complete: boolean; logged: number; planned: number };

/** A stretch: the plan's name says so as a whole word ("Static Pigeon Stretch"; never "Stretching band row"). */
export const isStretchName = (name: string): boolean => /\bstretch\b/i.test(name);

/**
 * A working exercise of the day (PLAN 2.0a): not a warm up block, not a stretch, not the cardio
 * finisher. Only these count toward "1 of 12 lifts finished" and the share that decides the
 * next day. Timed working holds (a plank) do count.
 */
export function isWorkingEntry(entry: Pick<WorkoutEntry, 'warmup' | 'finisher' | 'name'>): boolean {
  return !entry.warmup && !entry.finisher && !isStretchName(entry.name);
}

/**
 * The day's working exercises (isWorkingEntry). `done` counts those with every planned set logged
 * (1 of 4 is not done); `share` is working sets logged over working sets planned (0 to 1), each
 * exercise capped at its plan so extra sets never make up for skipped ones; `complete` (the full
 * tick on Today) only when every working exercise is done.
 */
export function dayProgress(entries: readonly WorkoutEntry[], setsOf: (exerciseId: string) => number): DayProgress {
  const lifts = entries.filter(isWorkingEntry);
  const planned = lifts.reduce((a, e) => a + Math.max(1, e.sets), 0);
  const logged = lifts.reduce((a, e) => a + Math.min(Math.max(1, e.sets), setsOf(e.exerciseId)), 0);
  const done = lifts.filter((e) => setsOf(e.exerciseId) >= Math.max(1, e.sets)).length;
  return { done, total: lifts.length, share: planned ? logged / planned : 0, complete: lifts.length > 0 && done === lifts.length, logged, planned };
}

/** Working exercises with a set logged (a warm up set too) that are not finished yet: "· 2 started". */
export function startedCount(entries: readonly WorkoutEntry[], done: DoneCounts, logged: (exerciseId: string) => boolean): number {
  return entries.filter((e) => isWorkingEntry(e) && logged(e.exerciseId) && (done[e.exerciseId] ?? 0) < Math.max(1, e.sets)).length;
}
