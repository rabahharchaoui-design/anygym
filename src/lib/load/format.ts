// Display (the only rounding): amounts, weights, totals and the math line.
import type { Collars, Load, Unit } from '../../db/types';
import { sumLoad, type Horns } from './sum';
import { convertForGym, otherUnit } from './units';

// ---------------------------------------------------------------- display (the only rounding)

/**
 * Display rule (SPEC 5.4), same for kg and lb:
 * - A value that is exact to 2 decimals (every real plate, bar, dumbbell and stack weight) is
 *   shown exactly with trailing zeros dropped: 60, 102.5, 132.5, 1.25. A real weight is never
 *   rounded into a different number.
 * - Anything else (a converted value) is rounded to 1 decimal, dropping ".0": 44.1, 146.
 */
export function formatAmount(value: number): string {
  const hundredths = value * 100;
  const exact = Math.abs(hundredths - Math.round(hundredths)) < 1e-6;
  const text = exact ? (Math.round(hundredths) / 100).toString() : value.toFixed(1).replace(/\.0$/, '');
  return text === '-0' ? '0' : text;
}

/**
 * A weight that exists on a saved dumbbell rack (the wheel, the rack editor, the rack in words). A
 * rack saved before the 2-decimal rule may hold 3-decimal dumbbells (3.125 lb, 0.125 kg): those are
 * real weights, so they are shown exactly (at most 3 decimals, trailing zeros dropped), never as
 * "3.1". Anything finer, or a 2-decimal weight, follows formatAmount. Rack weights only: converted
 * and computed numbers keep formatAmount's rounding.
 */
export function formatRackAmount(value: number): string {
  const thousandths = value * 1000;
  const exact3 = Math.abs(thousandths - Math.round(thousandths)) < 1e-6;
  const exact2 = Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;
  return exact3 && !exact2 ? (Math.round(thousandths) / 1000).toString() : formatAmount(value);
}

/** "3.125 lb": formatRackAmount with the unit. */
export function formatRackWeight(value: number, unit: Unit): string {
  return `${formatRackAmount(value)} ${unit}`;
}

/**
 * The weight of a stored load in the precision of what it was done with: a dumbbell or one held
 * weight comes off a rack, so it reads as the rack shows it (3.125); every other kind by the general rule.
 */
export function formatLoadAmount(value: number, kind: Load['kind']): string {
  return kind === 'dumbbell_each' || kind === 'single' ? formatRackAmount(value) : formatAmount(value);
}

/** "185 lb", "102.5 kg". With the stored load's `kind`: formatLoadAmount's precision. */
export function formatWeight(value: number, unit: Unit, kind?: Load['kind']): string {
  return `${kind ? formatLoadAmount(value, kind) : formatAmount(value)} ${unit}`;
}

/**
 * The small math line under the total (SPEC 5.3), e.g.
 *   45 bar + 2 × (45 + 25) = 185 lb
 *   20 bar + 2 × (20 + 5) + 5 collars = 75 kg
 *   2 × 45 + bar                 (bar weight not known yet)
 *   20 bar + 2 × 20 + 3 other = 63 kg   (an older record's gap, see otherOf)
 * A base of 0 (plates only) is left out. `baseLabel` names the base ("bar", or e.g. "start" on a
 * plate loaded machine).
 */
export function formatMathLine(
  bar: number | null,
  perSide: readonly number[],
  collars: Collars,
  unit: Unit,
  baseLabel = 'bar',
  other = 0,
  horns: Horns = 2,
): string {
  const { total, collarsTotal } = sumLoad({ bar, perSide, collars, unit, other, horns });
  const parts: string[] = [];
  if (bar !== null && bar !== 0) parts.push(`${formatAmount(bar)} ${baseLabel}`);
  // One horn (PLAN 3.6w): the plates count once, so no "2 ×".
  if (horns === 1) parts.push(...perSide.map(formatAmount));
  else if (perSide.length === 1) parts.push(`2 × ${formatAmount(perSide[0]!)}`);
  else if (perSide.length > 1) parts.push(`2 × (${perSide.map(formatAmount).join(' + ')})`);
  if (collarsTotal) parts.push(`${formatAmount(collarsTotal)} collars`);
  if (total === null) return [...parts, baseLabel].join(' + ');
  let left = parts.length ? parts.join(' + ') : `0 ${baseLabel}`;
  if (other > 0) left += ` + ${formatAmount(other)} other`;
  if (other < 0) left += ` − ${formatAmount(-other)} other`;
  return `${left} = ${formatWeight(total, unit)}`;
}

// One set in words (formatSet, formatSession): src/lib/setWords.ts (Session 2 gate B1).

/** "about 20.4 kg": a weight shown in the other unit (display only, never stored). */
export function formatInOther(value: number, unit: Unit): string {
  const to = otherUnit(unit);
  return `about ${formatWeight(convertForGym(value, unit, to), to)}`;
}

/** "4,350 lb", "1,234.5 kg": formatWeight with thousands separators. */
export function formatTotal(value: number, unit: Unit, kind?: Load['kind']): string {
  const [whole, frac] = (kind ? formatLoadAmount(value, kind) : formatAmount(value)).split('.');
  const grouped = whole!.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${frac ? `${grouped}.${frac}` : grouped} ${unit}`;
}

/**
 * A total for a tight place (the Total lifted tile, the first workout's hero): "4,350 lb" up to
 * 999,999, then a short form that never claims more than was lifted (cut, not rounded): "1.23M lb",
 * "12.3M lb", "123M lb", "1.23B lb". Three digits are kept, so it stays within about 8 characters.
 */
export function formatTotalCompact(value: number, unit: Unit): string {
  if (!(value >= 1_000_000)) return formatTotal(value, unit);
  const [div, suffix] = value >= 1_000_000_000 ? [1_000_000_000, 'B'] : [1_000_000, 'M'];
  const scaled = value / div;
  const decimals = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
  const cut = Math.floor(scaled * 10 ** decimals + 1e-9) / 10 ** decimals;
  const text = cut.toFixed(decimals);
  return `${decimals ? text.replace(/\.?0+$/, '') : text}${suffix} ${unit}`;
}

/**
 * The plates put on a machine, in words, when its total is not known yet (PLAN 3.7a): "1 × 45 lb
 * plate", "2 × 20 + 1.25 kg plates", heaviest first. Counts only; no total is made here.
 */
export function formatPlatesOn(perSide: readonly number[], unit: Unit): string {
  if (perSide.length === 0) return 'No plates yet';
  if (perSide.length === 1) return `1 × ${formatAmount(perSide[0]!)} ${unit} plate`;
  const counts = new Map<number, number>();
  for (const w of [...perSide].sort((a, b) => b - a)) counts.set(w, (counts.get(w) ?? 0) + 1);
  return `${[...counts].map(([w, n]) => (n > 1 ? `${n} × ${formatAmount(w)}` : formatAmount(w))).join(' + ')} ${unit} plates`;
}
