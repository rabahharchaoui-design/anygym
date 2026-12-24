// TF1 carry-over 3: the About you unit toggles. A flip shows (and saves) the person's own entry in the
// other unit, always converted from what they entered, never from the last conversion: switching back
// gives their exact entry, and switching again and again never drifts. Math goes through src/lib/load.
import type { Unit } from '../../db/types';
import { cmToFtIn, ftInToCm } from '../load';
import type { Bodyweight, Height, IntakeAnswers } from './answers';
import { flipBodyweight } from './ruler';

/** The entered bodyweight in `to`: exactly as entered in its own unit, else on a tick inside the range. */
export const bodyweightAs = (entered: Bodyweight, to: Unit): Bodyweight =>
  entered.unit === to ? entered : { value: flipBodyweight(entered.value, entered.unit, to), unit: to };

/** The entered height in `to`: exactly as entered in its own unit, else to the nearest cm or inch. */
export function heightAs(entered: Height, to: 'cm' | 'in'): Height {
  if (entered.unit === to) return entered;
  if (entered.unit === 'in') return { unit: 'cm', cm: ftInToCm(entered.ft, entered.in) };
  const f = cmToFtIn(entered.cm);
  return { unit: 'in', ft: f.ft, in: f.in };
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The entry a height flip converts from: the remembered one while `value` is it or its conversion, else `value`. */
export const heightOrigin = (entered: Height | undefined, value: Height): Height => (entered && same(heightAs(entered, value.unit), value) ? entered : value);

/** The same for bodyweight. */
export const bodyweightOrigin = (entered: Bodyweight | undefined, value: Bodyweight): Bodyweight => (entered && same(bodyweightAs(entered, value.unit), value) ? entered : value);

/**
 * TF1 review c: the remembered entries once `key` takes `value` (the draft keeps them). A conversion
 * of the remembered entry (a flip) keeps it; any other value is the person's new entry; none clears it.
 */
export function enteredAfter(a: IntakeAnswers, key: 'height' | 'bodyweight', value: Height | Bodyweight | undefined): IntakeAnswers['entered'] {
  const out = { ...a.entered };
  // The remembered entry, else the answer itself (an older draft, or a redo starting from the profile).
  if (!value) delete out[key];
  else if (key === 'height') out.height = heightOrigin(a.entered?.height ?? a.height, value as Height);
  else out.bodyweight = bodyweightOrigin(a.entered?.bodyweight ?? a.bodyweight, value as Bodyweight);
  return out.height || out.bodyweight ? out : undefined;
}
