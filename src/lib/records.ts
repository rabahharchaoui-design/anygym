// Personal records for the finish screen (PLAN 1.7c, SPEC 21.1). Pure: no Dexie, no React.
// Only from real history, never invented:
//   - No earlier work set of this exercise (same load kind, any unit) → no record at all.
//   - Heaviest: this workout's heaviest working weight beats every earlier working weight, all
//     of them compared in today's unit through load.ts (a 100 kg lift beats a 110 lb one).
//     Not for holds or bodyweight without added weight (there is no weight to compare).
//   - Most reps at a weight: this workout did more reps at a resistance lifted before (load.ts
//     sameResistance: in any unit, after conversion; just you is the same in lb and kg), and no
//     earlier set at that weight or heavier, in any unit, had as many reps. One per exercise, the
//     heaviest such weight. Today's sets count in every unit (PLAN 1.7i).
// Working sets only (kind 'work', to failure included): warm ups and drop sets never count.
// A plate machine whose "one side or both" answer changed (PLAN 3.6e): only sets counted the same
// way are compared (load.ts countedAlike); the same plates counted another way are never a record.
// Weights are compared through load.ts (comparableWeight, sameResistance); no arithmetic here.
import type { Load } from '../db/types';
import { beatsVolume, biggerGain, comparableWeight, countedAlike, formatTotal, formatWeight, gainRatio, heavierBy, heavierThan, heldWeightOf, sameResistance, setScore } from './load';
import { formatSet } from './setWords';
import type { PastSet } from './progression';

export type RecordKind = 'heaviest' | 'most_reps';

export type PersonalRecord = { exerciseId: string; kind: RecordKind; text: string };

type Work = { reps?: number; load: Load };

/** Working sets of this kind of load, counted the way `like` is (see above). */
const working = (sets: readonly PastSet[], like: Load): Work[] => sets.filter((s) => s.kind === 'work' && s.load.kind === like.kind && countedAlike(s.load, like)) as Work[];

/** `fmt` is formatWeight ("1005 lb") or, for the numbers the celebration shows big, formatTotal ("1,005 lb"). */
const weightText = (load: Load, fmt: typeof formatWeight = formatWeight): string => {
  if (load.kind === 'dumbbell_each') return `${fmt(heldWeightOf(load)!, load.unit, load.kind)} each`;
  if (load.kind === 'bodyweight') return load.added ? `+${fmt(load.added, load.unit)}` : 'bodyweight';
  return fmt(load.total, load.unit, load.kind);
};

/**
 * Records for one exercise: `today` is this workout's sets, `before` every earlier set of it
 * (already keyed per gym and bar for machines and Smith by the caller, as in SPEC 6).
 */
export function recordsFor(exerciseId: string, name: string, today: readonly PastSet[], before: readonly PastSet[]): PersonalRecord[] {
  const first = today.find((s) => s.kind === 'work');
  if (!first || first.load.kind === 'timed') return [];
  const kind = first.load.kind;
  const unit = first.load.unit;
  const w = (load: Load) => comparableWeight(load, unit);
  const now = working(today, first.load);
  const past = working(before, first.load);
  if (!now.length || !past.length) return [];
  const out: PersonalRecord[] = [];

  const hasWeight = kind !== 'bodyweight' || now.some((s) => (s.load.added ?? 0) > 0);
  if (hasWeight) {
    const top = now.reduce((a, b) => (w(b.load) > w(a.load) ? b : a));
    const pastTop = Math.max(...past.map((s) => w(s.load)));
    if (w(top.load) > pastTop) out.push({ exerciseId, kind: 'heaviest', text: `${name}: heaviest ever, ${weightText(top.load)}` });
  }

  let best: { load: Load; reps: number } | null = null;
  for (const s of now) {
    const reps = s.reps ?? 0;
    // Lifted before at exactly this weight, and never as many reps at this weight or heavier.
    if (!past.some((p) => sameResistance(p.load, s.load))) continue;
    if (past.some((p) => w(p.load) >= w(s.load) && (p.reps ?? 0) >= reps)) continue;
    if (!best || w(s.load) > w(best.load) || (w(s.load) === w(best.load) && reps > best.reps)) best = { load: s.load, reps };
  }
  // Weight × reps, the one order the finish screen uses (critic B4).
  if (best) out.push({ exerciseId, kind: 'most_reps', text: `${name}: ${recordSetText(best)}, most reps at this weight` });
  return out;
}

/**
 * The best set of one exercise in a workout, for the finish screen list (ux-critic, PLAN 1.7e):
 * working sets when there are any (else every set); a hold is the longest, everything else the
 * heaviest (compared through load.ts), then the most reps at that weight. Undefined for no sets.
 */
export function bestSetOf<T extends BestSetLike>(sets: readonly T[]): T | undefined {
  const work = sets.filter((s) => s.kind === 'work');
  return pickBest(work.length ? work : sets);
}

/**
 * TF1 D: the best of the sets a finish row counts (every set but warm ups, drop sets included, as
 * "2 sets · best 60 lb × 8" counts them), so the count and the best always come from the same sets.
 * Only warm ups: the best of those (the row then names no count). Records and PRs are not this.
 */
export function bestCountedSetOf<T extends BestSetLike>(sets: readonly T[]): T | undefined {
  const counted = sets.filter((s) => s.kind !== 'warmup');
  return pickBest(counted.length ? counted : sets);
}

type BestSetLike = { kind: PastSet['kind']; reps?: number; seconds?: number; load?: Load };

/** A hold is the longest, everything else the heaviest (through load.ts), then the most reps there. */
function pickBest<T extends BestSetLike>(pool: readonly T[]): T | undefined {
  const first = pool[0];
  if (!first) return undefined;
  const unit = first.load?.unit ?? 'lb';
  const weight = (s: T) => (s.load ? comparableWeight(s.load, unit) : 0);
  let best = first;
  for (const s of pool.slice(1)) {
    if (first.load?.kind === 'timed' || (s.reps === undefined && s.seconds !== undefined)) {
      if ((s.seconds ?? 0) > (best.seconds ?? 0)) best = s;
      continue;
    }
    const w = weight(s);
    const b = weight(best);
    if (w > b || (w === b && (s.reps ?? 0) > (best.reps ?? 0))) best = s;
  }
  return best;
}

// ---------------------------------------------------------------- live PRs (PLAN 2.2e)
//
// A logged set is a PR the moment it beats this exercise's best so far: every earlier working set
// (`before`, keyed per gym and bar by the caller as for recordsFor) plus the working sets logged
// before it today, in order. Never on the first ever session (no earlier working set: no claim).
// Three ways to beat it, all compared through load.ts:
//   - volume:    best set volume, weight × reps (beatsVolume: the same weight needs more reps);
//   - heaviest:  heavier than every earlier set (heavierThan, never conversion noise);
//   - most_reps: more reps than any earlier set at this resistance or heavier, at a resistance
//                lifted before (bodyweight with nothing added: just you, the only way it counts).
// A tie is never a PR. No estimated max is shown (SPEC 6: no 1RM numbers in v1).

export type SetRecordKind = 'volume' | 'heaviest' | 'most_reps';

/**
 * One set that set a record: which way (the biggest gain), by how much (a ratio), in words, and
 * the earlier set it beat ("185 lb × 5", with that workout's date; no date: earlier today).
 */
export type SetRecord = {
  setId: string;
  kind: SetRecordKind;
  /** Over the best so far (earlier workouts and this one's earlier sets). */
  gain: number;
  /** Over the best before this workout (round 3): what the finish lead ranks, so 185 × 7 after 185 × 6 today leads. */
  gainOverHistory: number;
  text: string;
  beat: { text: string; date?: number };
  /** The set alone: "185 lb × 6". */
  setText: string;
  /**
   * "+10 lb" or "+2 reps" (PLAN 3.6b): what it added over the best before this workout, when one
   * plain number says it (a heavier weight, or more reps at a weight lifted before). Else absent.
   */
  plus?: string;
  /**
   * Set when it is also heavier than every earlier set, whatever `kind` names it (a set can win on
   * volume and weight at once): the weight alone ("185 lb"), the words, the gain over the earlier
   * workouts and how much heavier ("+10 lb").
   */
  heaviest?: { weight: string; text: string; gainOverHistory: number; plus?: string };
  /** PLAN 7.1: set when it is also the most reps at this weight, whatever `kind` names it (the Records list). */
  mostReps?: true;
};

/** An earlier set with the date of its workout (records only). */
export type DatedSet = PastSet & { date?: number };

export type RecordSet = { id: string; kind: PastSet['kind']; reps?: number; load: Load };

const RECORD_WORDS: Record<SetRecordKind, string> = { volume: 'your best yet', heaviest: 'heaviest ever', most_reps: 'most reps at this weight' };

/** "185 lb × 6", "50 lb each × 8", "+25 lb × 8", "12 reps" (bodyweight, nothing added). */
export function recordSetText(s: { reps?: number; load: Load }): string {
  return formatSet({ reps: s.reps ?? 0, load: s.load });
}

/** The record sets among `today` (its working sets in logged order), see above. */
export function recordSets(today: readonly RecordSet[], before: readonly DatedSet[]): SetRecord[] {
  const first = today.find((s) => s.kind === 'work');
  if (!first || first.load.kind === 'timed') return [];
  const kind = first.load.kind;
  const unit = first.load.unit;
  const w = (load: Load) => comparableWeight(load, unit);
  type Pooled = Work & { date?: number };
  const pool: Pooled[] = working(before, first.load) as Pooled[];
  if (!pool.length) return [];
  const history = [...pool];
  /** The same gain, measured against the earlier workouts only. */
  const overHistory = (k: SetRecordKind, s: RecordSet, fallback: number): number => {
    if (k === 'volume') return gainRatio(setScore(s, unit), Math.max(...history.map((p) => setScore(p, unit))));
    if (k === 'heaviest') return gainRatio(w(s.load), Math.max(...history.map((p) => w(p.load))));
    const same = history.filter((p) => sameResistance(p.load, s.load));
    return same.length ? gainRatio(s.reps ?? 0, Math.max(...same.map((p) => p.reps ?? 0))) : fallback;
  };
  const out: SetRecord[] = [];
  for (const s of today) {
    if (s.kind !== 'work' || s.load.kind !== kind || !countedAlike(s.load, first.load)) continue;
    const reps = s.reps ?? 0;
    if (reps > 0) {
      const hasWeight = kind !== 'bodyweight' || (s.load.added ?? 0) > 0;
      // The earlier best each way (the latest one on a tie): what the set beat.
      const bestBy = (score: (p: Pooled) => number) => pool.reduce((a, b) => (score(b) >= score(a) ? b : a));
      const wins: Array<{ kind: SetRecordKind; gain: number; beat: Pooled }> = [];
      if (hasWeight && pool.every((p) => beatsVolume(s, p, unit))) {
        const beat = bestBy((p) => setScore(p, unit));
        wins.push({ kind: 'volume', gain: gainRatio(setScore(s, unit), setScore(beat, unit)), beat });
      }
      if (hasWeight && pool.every((p) => heavierThan(s.load, p.load, unit))) {
        const beat = bestBy((p) => w(p.load));
        wins.push({ kind: 'heaviest', gain: gainRatio(w(s.load), w(beat.load)), beat });
      }
      const same = pool.filter((p) => sameResistance(p.load, s.load));
      if (same.length && !pool.some((p) => !heavierThan(s.load, p.load, unit) && (p.reps ?? 0) >= reps)) {
        const beat = same.reduce((a, b) => ((b.reps ?? 0) >= (a.reps ?? 0) ? b : a));
        wins.push({ kind: 'most_reps', gain: gainRatio(reps, beat.reps ?? 0), beat });
      }
      // The biggest gain names it; on a tie the order above (volume, heaviest, most reps).
      const top = wins.reduce<(typeof wins)[number] | null>((a, b) => (!a || biggerGain(b.gain, a.gain) ? b : a), null);
      if (top) {
        const setText = recordSetText(s);
        // Over the earlier workouts only (PLAN 3.6b): how much heavier, and how many more reps at this weight.
        const heavier = wins.some((x) => x.kind === 'heaviest') ? (heavierBy(s.load, history.reduce((a, b) => (w(b.load) > w(a.load) ? b : a)).load) ?? undefined) : undefined;
        const sameBefore = history.filter((p) => sameResistance(p.load, s.load));
        const moreReps = sameBefore.length ? reps - Math.max(...sameBefore.map((p) => p.reps ?? 0)) : 0;
        const plus = top.kind !== 'most_reps' && heavier ? heavier : moreReps > 0 ? `+${moreReps} ${moreReps === 1 ? 'rep' : 'reps'}` : undefined;
        out.push({
          setId: s.id,
          kind: top.kind,
          gain: top.gain,
          gainOverHistory: overHistory(top.kind, s, top.gain),
          text: `${setText}, ${RECORD_WORDS[top.kind]}`,
          beat: { text: recordSetText(top.beat), ...(top.beat.date !== undefined ? { date: top.beat.date } : {}) },
          setText,
          ...(plus ? { plus } : {}),
          ...(wins.some((x) => x.kind === 'heaviest')
            ? { heaviest: { weight: weightText(s.load, formatTotal), text: `${setText}, ${RECORD_WORDS.heaviest}`, gainOverHistory: overHistory('heaviest', s, top.gain), ...(heavier ? { plus: heavier } : {}) } }
            : {}),
          ...(wins.some((x) => x.kind === 'most_reps') ? { mostReps: true as const } : {}),
        });
      }
    }
    pool.push({ reps: s.reps, load: s.load });
  }
  return out;
}

/** The finish screen's lead line (PLAN 2.2e): the biggest real win of the workout, or null. */
export type Win = { exerciseId: string; setId: string; kind: SetRecordKind; text: string; name: string; detail: string };

/**
 * The biggest win among each exercise's record sets (in workout order): the largest gain over the
 * exercise's best before this workout (a later set that beat an earlier PR of today leads); a tie
 * goes to the earlier one. "Barbell Bench Press 185 lb × 6, your best yet".
 */
export function biggestWin(groups: ReadonlyArray<{ exerciseId: string; name: string; records: readonly SetRecord[] }>): Win | null {
  let best: { g: (typeof groups)[number]; r: SetRecord } | null = null;
  for (const g of groups) for (const r of g.records) if (!best || biggerGain(r.gainOverHistory, best.r.gainOverHistory)) best = { g, r };
  return best ? { exerciseId: best.g.exerciseId, setId: best.r.setId, kind: best.r.kind, text: `${best.g.name} ${best.r.text}`, name: best.g.name, detail: best.r.text } : null;
}
