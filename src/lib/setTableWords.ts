// Words for the set table's cells (split from setTable.ts, PLAN SV2, without behavior change): the
// WEIGHT, amount and LAST TIME cells, the column header, the Last time line and the set numbers.
// No weight math here: weights come from load.ts.
import type { Load, Unit } from '../db/types';
import { cellWeight, formatAmount, formatLoadAmount, platesOnly } from './load';
import { cellWords, formatSet } from './setWords';
import { formatSetsShort, formatWhen, type PastSet, type SetLine } from './progression';
import type { SetType } from './setTypes';
import type { KeptPick } from './setTable';

/**
 * Whether a logged set counts reps or seconds (PLAN 1.7h): from the set itself (its count, then its
 * load kind). Today's load type is only used for a record that says neither.
 */
export function countModeOf(set: { reps?: number; seconds?: number; load?: Pick<Load, 'kind'> }, todayKind?: Load['kind']): 'reps' | 'seconds' {
  if (set.reps !== undefined) return 'reps';
  if (set.seconds !== undefined) return 'seconds';
  const kind = set.load?.kind ?? todayKind;
  return kind === 'timed' ? 'seconds' : 'reps';
}

// ---------------------------------------------------------------- words for the cells

/**
 * The WEIGHT cell: "185", "30" (one dumbbell), "+25" (added to bodyweight), "Just you", "40 + bar"
 * while the bar weight is unknown, '' when nothing is picked. Units live in the column header.
 */
export function weightCell(kind: Load['kind'], load: Load | null, plates: readonly number[], unit: Load['unit']): string {
  if (load) {
    if (load.kind === 'bodyweight') return load.added ? `+${formatAmount(load.added)}` : 'Just you';
    const w = cellWeight(load);
    return w === null ? '' : formatLoadAmount(w, load.kind);
  }
  if ((kind === 'barbell' || kind === 'plate_machine') && plates.length) {
    return `${formatAmount(platesOnly(plates, unit))} + ${kind === 'barbell' ? 'bar' : 'start'}`;
  }
  return '';
}

/**
 * The WEIGHT cell of a kept pick (PLAN 1.7i): what was picked, with its unit when that is not
 * today's ("135 lb", "+25 lb", "90 lb + bar"), never converted.
 */
export function keptCell(kept: KeptPick, kind: Load['kind'], unit: Unit): string {
  const tag = kept.unit !== unit ? ` ${kept.unit}` : '';
  if (kept.load) {
    if (kept.load.kind === 'bodyweight') return kept.load.added ? `+${formatAmount(kept.load.added)}${tag}` : 'Just you';
    const w = cellWeight(kept.load);
    return w === null ? '' : `${formatLoadAmount(w, kept.load.kind)}${tag}`;
  }
  if (kept.plates.length) return `${formatAmount(platesOnly(kept.plates, kept.unit))}${tag} + ${kind === 'plate_machine' ? 'start' : 'bar'}`;
  return '';
}

/**
 * A saved row's cells (PLAN 1.7i), always from the set's own record: its unit, load kind and
 * count. Anything that differs from today's column heading says so: "135 lb" under a kg heading,
 * "30 each" under a plain heading, "60 total" under an "each" or "+ lb" heading, "10 reps" or
 * "10 × 135 lb" in today's Hold column, "45 s" in today's Reps column.
 */
export function savedCells(set: { reps?: number; seconds?: number; load?: Load }, kind: Load['kind'], unit: Unit): { weight: string; amount: string } {
  const load = set.load;
  const mode = countModeOf(set, kind);
  if (kind === 'timed') {
    if (mode === 'seconds') return { weight: '', amount: set.seconds ? `${set.seconds} s` : '' };
    return { weight: '', amount: formatSet(set) };
  }
  const amount = mode === 'seconds' ? `${set.seconds ?? 0} s` : set.reps ? `${set.reps}` : '';
  if (!load) return { weight: '', amount };
  const tag = load.unit !== unit ? ` ${load.unit}` : '';
  if (load.kind === 'bodyweight') return { weight: load.added ? `+${formatAmount(load.added)}${tag}` : 'Just you', amount };
  const w = cellWeight(load);
  if (w === null) return { weight: '', amount };
  // The heading says "each" (dumbbells) or "+ lb" (added to bodyweight): a set loaded another way says how.
  const each = load.kind === 'dumbbell_each' && kind !== 'dumbbell_each' ? ' each' : '';
  const total = load.kind !== 'dumbbell_each' && (kind === 'dumbbell_each' || kind === 'bodyweight') ? ' total' : '';
  return { weight: `${formatLoadAmount(w, load.kind)}${tag}${each}${total}`, amount };
}

/**
 * The LAST TIME cell, weight first (setWords.cellWords): "185 × 12", "30 × 12", "12 reps", "+25 × 12",
 * "45 s"; a warm up or drop set is tagged ("Warm up 135 × 10"), another unit says so ("185 lb × 12").
 */
export function lastTimeCell(s: SetLine | PastSet | undefined, activeUnit?: Load['unit']): string {
  if (!s) return '';
  const kind = 'kind' in s ? s.kind : 'work';
  // Words, never a bare letter (gate fix 1): the cell may wrap onto a second line.
  const tag = kind === 'warmup' ? 'Warm up ' : kind === 'drop' ? 'Drop ' : '';
  if (s.load.kind === 'bodyweight' || s.load.kind === 'timed') return `${tag}${cellWords(s, null, activeUnit)}`;
  return `${tag}${cellWords(s, cellWeight(s.load), activeUnit)}`;
}

/** The WEIGHT column header: "lb", "lb each" for dumbbells, "Added lb" for bodyweight. */
export function weightHeader(kind: Load['kind'], unit: Load['unit']): string {
  if (kind === 'dumbbell_each') return `${unit} each`;
  if (kind === 'bodyweight') return `+ ${unit}`;
  return unit;
}

/**
 * The one Last time line above the table (SPEC 6, 20.2): "Last time (Fri): 4 sets × 10 at 185 lb", or
 * the reps when they differ ("Last time (Fri): 185 lb × 12, 12, 10"). Exact
 * numbers, through progression's words.
 */
export function lastTimeNote(date: number, sets: SetLine[], now: number): string {
  return `Last time (${formatWhen(date, now)}): ${formatSetsShort(sets)}`;
}

/**
 * What each row's set number shows (gate 3): warm ups read "W", working sets are numbered 1 to n
 * in order, so "Set 2 of 3" in the header matches the row numbers. Input: every row's type, logged
 * rows first, in table order.
 */
export function setNumbers(types: readonly SetType[]): string[] {
  let n = 0;
  return types.map((t) => (t === 'warmup' ? 'W' : String(++n)));
}
