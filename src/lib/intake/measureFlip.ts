// TF1 carry-over 3: the About you unit toggles. A flip shows (and saves) the person's own entry in the
// other unit, always converted from what they entered, never from the last conversion: switching back
// gives their exact entry, and switching again and again never drifts. Math goes through src/lib/load.
import type { Unit } from '../../db/types';
import { cmToFtIn, ftInToCm } from '../load';
import type { Height } from './answers';
import { flipBodyweight } from './ruler';

export type Bodyweight = { value: number; unit: Unit };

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
