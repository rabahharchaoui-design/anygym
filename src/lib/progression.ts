// Progression engine (SPEC 6): "Last time" and "Next" for one exercise. Pure: no Dexie, no React.
// It only decides which rule applies; every weight comes from load.ts (SPEC 5.4).
//
// SHAPE
//   progress(input) → {
//     lastTime: the newest session's working sets, or null (never done here)
//     next:     { load, reps, seconds?, reason, kind } — the target for today
//     perSet:   one row per set for the set table (PLAN 1.7c: SET · LAST TIME · WEIGHT · REPS)
//   }
//   `next.load` is a Load this gym can make exactly, or null with an honest reason (never a guess).
//   `next.reps` is the prescription, else the rep range, else the reps to beat; null when there
//   is nothing to go on (first quick workout: the card keeps its default) or for timed holds.
//
// RULES (SPEC 6), working sets of the same load kind only (warmups, drops and sets logged with
// another kind of weight are ignored):
//   2 every working set hit the top of the range at the same load → one step up (load.ts stepUp),
//     counted from what was really lifted (PLAN 3.6e): 9 kg on a 2.5 kg rack goes to 10, not 12.5;
//     bodyweight: +1 rep a set, and after 3 sessions in a row at the top, a nudge to add weight.
//     No step up here (top of the rack, full sleeve) → same load, +1 rep a set.
//   3 a working set below the bottom of the range in each of the last two sessions → ~10% lighter,
//     rounded to a loadable weight, "Reset and build back up". Not for bodyweight or timed.
//   4 else same load, beat the reps: +1 rep on the first set that missed the top. A rack without
//     that weight: the next one down, said so ("No 9 kg here: 7.5 kg is the next one down").
//   5 no history (the caller keys it: machines per gym, free weights shared) → load null,
//     "First time: pick a weight you could do 2 more reps with".
//   6 a prescription sets the reps (and the number of rows); the load still follows 2 to 4.
//   7 history in another unit → converted and rounded to the nearest loadable weight here,
//     reason "≈ 27.5 kg, last time 60 lb". The "≈" number is always last time's weight converted,
//     never the raised or reset one; the rule's own reason follows it (PLAN 3.6e).
// No rep range (quick workout, no plan yet): rules 2 and 3 cannot apply, so it is rule 4 with
// the last session's reps as the target ("Aim for 10, 10 or better"); a range is never invented.
// Timed holds: no load progression, only "Beat your time". No estimated 1RM, ever.
import type { Load, SetKind, Unit } from '../db/types';
import { IMPORTED_LABEL, isImportOrder } from './import/importOrder';
import { formatSession, formatTarget } from './setWords';
import {
  comparableWeight,
  SAME_AFTER_CONVERTING,
  convertForGym,
  formatWeight,
  heldWeightOf,
  loadAt,
  loadableAtMost,
  nearestLoadable,
  pickedWeight,
  resetWeight,
  sameHorns,
  sameResistance,
  stepUp,
  stepUpFrom,
  timedLoad,
  type LoadSetup,
  heaviestHeld,
} from './load';

export type RepRange = [number, number];
export type RepTarget = number | RepRange;

export type PastSet = { kind: SetKind; reps?: number; seconds?: number; load: Load };
/** One earlier workout with this exercise. `date` is its start time. */
export type PastSession = { date: number; gymId: string; unit: Unit; sets: PastSet[] };

export type ProgressionInput = {
  exerciseId: string;
  loadKind: Load['kind'];
  /** The active gym's unit. */
  unit: Unit;
  /** What this exercise can load at the active gym (load.ts LoadSetup without the unit). */
  gym: Omit<LoadSetup, 'unit'>;
  repRange: RepRange | null;
  /** Newest first. */
  history: PastSession[];
  prescription?: { sets: number; reps: RepTarget };
  /** A cardio machine (the catalog says so): timed, but moving, never a hold. */
  cardio?: boolean;
};

export type SetLine = { reps?: number; seconds?: number; load: Load };

/** 'coach' (PLAN 3.8): a coach decision for this lift won over the rules above (lib/coach/target.ts). */
export type NextKind = 'increase' | 'reset' | 'beat_reps' | 'first_time' | 'converted' | 'coach';

export type Next = {
  load: Load | null;
  reps: RepTarget | null;
  /** Timed only: the hold to beat. */
  seconds?: number;
  reason: string;
  kind: NextKind;
  /** PLAN 3.5g: the coach holds the weight (Not now on the Level up card): no "Beat last time". */
  held?: true;
  /** PLAN 3.5j: the weight is the heaviest this gym has, under what last time was or what is due ("Heaviest here is 22 kg: add reps"). */
  atTop?: true;
  /** PLAN 3.6e: this gym cannot make last time's weight; the load is the next one down (or the lightest here) and the reason says so. No "Beat last time". */
  closest?: true;
};

export type SetTarget = { load: Load | null; reps?: number; seconds?: number };

export type Progression = {
  lastTime: { date: number; sets: SetLine[] } | null;
  next: Next;
  perSet: Array<{ lastTime?: SetLine; target: SetTarget }>;
};

export const FIRST_TIME = 'First time: pick a weight you could do 2 more reps with';
export const FIRST_TIME_BODYWEIGHT = 'First time: stop when you could do 2 more reps';
export const FIRST_TIME_TIMED = 'First time: hold while your form stays good';
/** A treadmill or a bike is timed too, but nobody holds still on it (first-time user review, Dec 26). */
export const FIRST_TIME_CARDIO = 'First time: go at a pace you can keep to the end';
export const RESET = 'Reset and build back up';
/** PLAN 3.6h2: last time was counted on another number of machine sides than the machine's answer now. */
export const HORNS_CHANGED = 'Counted another way last time: pick a weight you could do 2 more reps with';

const line = (s: PastSet): SetLine => {
  const out: SetLine = { load: s.load };
  if (s.reps !== undefined) out.reps = s.reps;
  if (s.seconds !== undefined) out.seconds = s.seconds;
  return out;
};

const repsOf = (s: SetLine): number => s.reps ?? 0;
const allTop = (sets: SetLine[], [, hi]: RepRange) => sets.every((s) => repsOf(s) >= hi);
const anyBelow = (sets: SetLine[], [lo]: RepRange) => sets.some((s) => repsOf(s) < lo);
const clampTo = (n: number, r: RepTarget | undefined): number =>
  r === undefined ? n : typeof r === 'number' ? r : Math.min(r[1], Math.max(r[0], n));

/**
 * The heaviest working load: the one "same load" refers to. Sets may be in different units
 * (imported history), so each is compared in one unit through load.ts; the load keeps its own unit.
 * A stack compares its TOTAL resistance (pin + added, PLAN 1.7i): 100 + 25 outranks 110 + 0.
 */
function heaviest(sets: SetLine[]): Load {
  const unit = sets[0]!.load.unit;
  const w = (l: Load) => comparableWeight(l, unit);
  return sets.reduce((a, b) => (w(b.load) > w(a.load) ? b : a)).load;
}

export function progress(input: ProgressionInput): Progression {
  const { loadKind, unit, prescription } = input;
  const setup: LoadSetup = { ...input.gym, unit };
  const sessions = input.history
    .map((s) => ({ date: s.date, sets: s.sets.filter((x) => x.kind === 'work' && x.load.kind === loadKind).map(line) }))
    .filter((s) => s.sets.length > 0);
  const range: RepRange | null = input.repRange ?? (Array.isArray(prescription?.reps) ? prescription.reps : null);
  const rows = prescription?.sets;

  const last = sessions[0];
  if (!last) return firstTime(input);
  const lastTime = { date: last.date, sets: last.sets };
  const lastAt = (i: number): SetLine | undefined => last.sets[i];
  const count = rows ?? last.sets.length;
  const fill = <T>(make: (i: number) => T): T[] => Array.from({ length: count }, (_, i) => make(i));

  if (loadKind === 'timed') {
    const best = Math.max(...last.sets.map((s) => s.seconds ?? 0));
    const load = timedLoad(unit);
    return {
      lastTime,
      next: { load, reps: null, seconds: best, reason: 'Beat your time', kind: 'beat_reps' },
      perSet: fill((i) => ({ lastTime: lastAt(i), target: { load, seconds: lastAt(i)?.seconds ?? best } })),
    };
  }

  const ref = heaviest(last.sets);
  // PLAN 3.6h2: logged on both sides of a machine now known to load one (or the other way round).
  // Last time shows what was logged, as logged; the next weight starts over like a first time.
  if (!sameHorns(ref, setup)) {
    const fresh = firstTime(input);
    return { ...fresh, lastTime, next: { ...fresh.next, reason: HORNS_CHANGED } };
  }
  const converted = ref.unit !== unit;
  const picked = pickedWeight(ref)!;
  // What last time really was: a stack's total resistance (pin + added), else the picked weight.
  // A conversion converts all of it and the reason quotes all of it; the pin is only for stepping.
  const quoted = ref.kind === 'stack' ? ref.total : picked;
  const here = converted ? convertForGym(quoted, ref.unit, unit) : picked;
  const added = !converted && ref.kind === 'stack' ? (ref.added ?? 0) : 0;
  const onRack = !converted && !!loadAt(loadKind, here, setup, added);
  const base = onRack ? here : nearestLoadable(loadKind, here, setup);
  // PLAN 3.6e: the same unit, but this rack cannot make it. "Same load" is then the next one down,
  // never a heavier weight that was not lifted; a step up or a reset counts from the real weight.
  const offRack = !converted && !onRack && base !== null;
  // PLAN 3.5j: last time was heavier than anything on this rack (another gym, or the gym's dumbbell
  // max): the target is the heaviest here, and the line says so ("Heaviest here is 22 kg: add reps").
  const top = loadKind === 'dumbbell_each' || loadKind === 'single' ? heaviestHeld(loadKind, setup) : null;
  const heaviestLine = top === null ? '' : `Heaviest here is ${formatWeight(top, unit, loadKind)}: add reps`;
  const capped = top !== null && here > top + 1e-9;

  // Equivalent loads count as the same: 20 kg and 44.09 lb, a 100 + 25 stack and a 125 pin (PLAN 1.7k).
  const exactHeld = loadKind === 'single' && !!setup.heldExact && !setup.heldPlates;
  const sameAll = last.sets.every((s) => sameResistance(s.load, ref));
  const lastReps = last.sets.map(repsOf);
  const plusOne = (i: number) => (lastReps[i] ?? lastReps[lastReps.length - 1]!) + 1;
  // Rule 4: +1 on the first set that missed the top (with no range: the reps to beat as they were).
  const missed = range ? lastReps.findIndex((r) => r < range[1]) : -1;
  const beat = (i: number) => {
    const r = lastReps[i] ?? lastReps[lastReps.length - 1]!;
    return i === missed ? r + 1 : r;
  };

  let kind: NextKind;
  let value: number | null = offRack ? loadableAtMost(loadKind, here, setup) : base;
  // The converted weight, rounded up, was already a real step up (13 kg → 30 lb): no "≈" for it.
  let roundedUp = false;
  let repsFor: (i: number) => number;
  let reason: string;
  let nextReps: RepTarget | null = prescription?.reps ?? range;

  if (range && sameAll && allTop(last.sets, range)) {
    if (loadKind === 'bodyweight') {
      kind = 'increase';
      repsFor = plusOne;
      const miss = sessions.findIndex((s) => !(s.sets.every((x) => sameResistance(x.load, ref)) && allTop(s.sets, range)));
      const streak = miss === -1 ? sessions.length : miss;
      reason = streak >= 3 ? '3 sessions at the top: try adding weight' : `All sets hit ${range[1]}. Add 1 rep a set`;
      if (!prescription) nextReps = plusOne(0);
    } else {
      const up = value === null ? null : onRack ? stepUp(loadKind, value, setup) : stepUpFrom(loadKind, here, setup, converted ? SAME_AFTER_CONVERTING : 0);
      if (up === null && value !== null) {
        kind = 'beat_reps';
        repsFor = plusOne;
        // A weight typed exactly (a kettlebell, PLAN 1.7k): the gym's list is not known, so the
        // next one up is never claimed or made up.
        reason = exactHeld ? `All sets hit ${range[1]}. Go heavier if you have it, or add a rep to each set` : top !== null ? heaviestLine : 'Heaviest weight here. Add a rep to each set';
      } else {
        kind = 'increase';
        roundedUp = converted && up === base;
        value = up;
        repsFor = () => range[0];
        reason = `All sets hit ${range[1]}. Time to go up`;
      }
    }
  } else if (range && loadKind !== 'bodyweight' && sessions[1] && anyBelow(last.sets, range) && anyBelow(sessions[1].sets, range)) {
    kind = 'reset';
    // A stack resets its total resistance (pin + added); only the pin moves (PLAN 1.7i).
    value = value === null ? null : resetWeight(loadKind, here, setup, added);
    repsFor = () => range[1];
    reason = RESET;
  } else {
    kind = 'beat_reps';
    repsFor = beat;
    reason = '';
  }

  const targetReps = (i: number) => clampTo(repsFor(i), prescription?.reps);
  if (kind === 'beat_reps' && !reason) reason = `Aim for ${fill(targetReps).join(', ')} or better`;
  if (nextReps === null) nextReps = targetReps(0);

  const load = value === null ? null : loadAt(loadKind, value, setup, added);
  const rule = kind;
  const shown = (l: Load) => formatWeight(l.kind === 'stack' ? l.total : pickedWeight(l)!, unit, l.kind);
  const was = formatWeight(quoted, ref.unit, ref.kind);
  if (load && converted && loadKind !== 'bodyweight') {
    kind = 'converted';
    // "≈" quotes last time's weight converted and rounded (base), never the weight a rule moved it to.
    const approx = `≈ ${formatWeight(base!, unit)}, last time ${was}`;
    if (rule === 'increase') reason = `${roundedUp ? `Last time ${was}` : approx}. ${reason}`;
    else if (rule === 'reset') reason = `${capped ? `Last time ${was}` : approx}. ${RESET}`;
    else reason = approx;
  }
  // PLAN 3.6e: "same load" on a rack without it. Not said when the heaviest here line says it (capped).
  const closest = !!load && offRack && rule === 'beat_reps' && !capped && value !== here;
  if (closest) reason = `No ${was} here: ${shown(load!)} is ${value! < here ? 'the next one down' : 'the lightest'}`;
  const atTop = !!load && top !== null && rule !== 'reset' && (capped || reason === heaviestLine);
  if (load && capped && rule !== 'reset') reason = heaviestLine;
  if (!load) reason = noLoadReason(loadKind, setup);
  if (!load && exactHeld) {
    // Typed exactly (PLAN 1.7k): no lighter or converted weight is made up; the user types it.
    if (kind === 'reset') reason = `${RESET}: type a lighter weight you have`;
    else if (converted) {
      kind = 'converted';
      reason = `Last time ${was}. Type the weight in ${unit}`;
    }
  }
  if (!load && loadKind === 'bodyweight' && converted && quoted > 0) {
    // Weighted history in the other unit (PLAN 1.7j): never turned into "just you". The row waits
    // for the user to pick the added weight in today's unit, and says why.
    kind = 'converted';
    reason = `Last time +${formatWeight(quoted, ref.unit)}. Pick the added weight in ${unit}`;
  }

  return {
    lastTime,
    next: { load, reps: nextReps, reason, kind, ...(atTop ? { atTop: true as const } : {}), ...(closest ? { closest: true as const } : {}) },
    perSet: fill((i) => ({ lastTime: lastAt(i), target: { load, reps: targetReps(i) } })),
  };
}

function firstTime({ loadKind, repRange: range, prescription, cardio }: ProgressionInput): Progression {
  const reps = prescription?.reps ?? range;
  const reason = loadKind === 'bodyweight' ? FIRST_TIME_BODYWEIGHT : loadKind === 'timed' ? (cardio ? FIRST_TIME_CARDIO : FIRST_TIME_TIMED) : FIRST_TIME;
  const rowReps = reps === null ? undefined : typeof reps === 'number' ? reps : reps[0];
  const perSet = Array.from({ length: prescription?.sets ?? 0 }, () => ({ target: { load: null, reps: rowReps } as SetTarget }));
  return { lastTime: null, next: { load: null, reps: loadKind === 'timed' ? null : reps, reason, kind: 'first_time' }, perSet };
}

/** Why there is no weight to suggest, in one plain sentence. */
function noLoadReason(kind: Load['kind'], s: LoadSetup): string {
  if (kind === 'barbell' && s.base === null) return 'Set the bar weight to see your next weight';
  if (kind === 'plate_machine' && s.base === null) return 'Set the starting weight to see your next weight';
  return 'No matching weight here: pick the closest you have';
}

// ---------------------------------------------------------------- words for the set card

const repsText = (r: RepTarget): string => (typeof r === 'number' ? `${r}` : `${r[0]} to ${r[1]}`);

/** "190 lb × 10 to 12", "30 lb each × 10", "13 reps", "+25 lb × 8", "45 s" (setWords). null without a load. */
export function formatNext(next: Next): string | null {
  return next.load ? formatTarget(next.load, next.reps, next.seconds) : null;
}

/**
 * The one target line on the exercise view (ux-critic, Session 1 gate): "Beat last time: 11 reps
 * at 185 lb", "… 12 reps at 30 lb each", "… 13 reps", "… 8 reps + 25 lb", "… 45 s". Words only:
 * the load and reps come from progress() as they are (next, and the first set's target). null
 * when there is no load to beat (first time, or no matching weight: the reason says why).
 */
export function beatLine(p: Pick<Progression, 'next' | 'perSet'>): string | null {
  const { load } = p.next;
  if (!load) return null;
  if (load.kind === 'timed') return p.next.seconds ? `Beat last time: ${p.next.seconds} s` : null;
  const first = p.perSet[0]?.target.reps;
  const reps: RepTarget | null = first ?? p.next.reps;
  if (reps === null) return null;
  const r = `${repsText(reps)} ${reps === 1 ? 'rep' : 'reps'}`;
  // PLAN 3.5g: a held weight is the same as last time, not a number to beat. PLAN 3.6e: nor is
  // another weight than last time's, picked because this gym does not have it.
  const lead = p.next.held || p.next.closest ? '' : 'Beat last time: ';
  if (load.kind === 'bodyweight') return `${lead}${load.added ? `${r} + ${formatWeight(load.added, load.unit)}` : r}`;
  if (load.kind === 'dumbbell_each') return `${lead}${r} at ${formatWeight(heldWeightOf(load)!, load.unit, load.kind)} each`;
  return `${lead}${r} at ${formatWeight(load.total, load.unit, load.kind)}`;
}

/** Last time's sets in the one wording (setWords.formatSession): "4 sets × 10 at 185 lb", "185 lb × 12, 12, 10". */
export function formatSets(sets: SetLine[]): string {
  return formatSession(sets);
}

/** Kept for callers: the same words as formatSets. */
export const formatSetsShort = formatSets;

const DAY = 24 * 60 * 60 * 1000;
const startOfDay = (t: number) => new Date(t).setHours(0, 0, 0, 0);

/** "today", "yesterday", "Tue" within the week, else "Oct 12". Local time. "Imported" for imported history (no date). */
export function formatWhen(date: number, now: number): string {
  if (isImportOrder(date)) return IMPORTED_LABEL;
  const days = Math.round((startOfDay(now) - startOfDay(date)) / DAY);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return new Date(date).toLocaleDateString('en-US', { weekday: 'short' });
  return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
