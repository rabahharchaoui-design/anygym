// What a gym lacks for an exercise, in plain words. Dumbbells ticked with no rack given yet in the gym's
// unit (a unit never answered, or a rack cleared) are not missing: they are not set, and the words say so.
import type { EquipmentId } from '../db/types';
import { GEAR } from './gearWords';
import { EQUIPMENT_LABEL } from './intake/options';
import type { GymKit } from './picker';

type Requires = readonly (readonly EquipmentId[])[];

/** The gym has dumbbells, but which ones is not answered yet: nothing can be loaded with them until it is. */
export const rackNotSet = (gym: GymKit): boolean => gym.equipment.includes('dumbbells') && gym.dumbbellRange === null;

/** Dumbbells also need a range (a gym without one has none it can load). */
export const hasGear = (id: EquipmentId, gym: GymKit): boolean => gym.equipment.includes(id) && (id !== 'dumbbells' || gym.dumbbellRange !== null);

const lacking = (requires: Requires, gym: GymKit) => requires.find((g) => !g.some((id) => hasGear(id, gym)));

const notSet = (gym: GymKit) => `not set${gym.unit ? ` in ${gym.unit}` : ''} yet`;

/** "Dumbbells not set in kg yet". */
export const rackNotSetWords = (gym: GymKit): string => `Dumbbells ${notSet(gym)}`;

/** The first thing this gym lacks, in plain words ("cable"), or null when it has it all. */
export function missingWord(requires: Requires, gym: GymKit): string | null {
  const group = lacking(requires, gym);
  return group ? GEAR[group[0]!].word : null;
}

/** Why it cannot be done here: "no cable here", "dumbbells not set in kg yet"; null when it can. */
export function missingHere(requires: Requires, gym: GymKit): string | null {
  const group = lacking(requires, gym);
  if (!group) return null;
  return group.includes('dumbbells') && rackNotSet(gym) ? `dumbbells ${notSet(gym)}` : `no ${GEAR[group[0]!].word} here`;
}

/** missingHere's words going on with a second reason: "no cable, and you asked never to see the one that fits here". */
export const missingAnd = (missing: string, more: string): string => `${missing.replace(/ here$/, '')}, and ${more}`;

/** "dumbbells not set in kg yet", alone or going on (missingAnd). */
const NOT_SET = /^dumbbells not (set.*?) yet(?:, and (.*))?$/;

/**
 * A workout keeps the reason it changed with. One about dumbbells not set follows the gym as it is now: still not
 * set (in the unit it has now), turned off since ("no dumbbells here"), or set since (`setNow`, said as it was
 * then). What it goes on with stays, and any other reason stands as it is.
 */
export function reasonNow(reason: string | undefined, gym: GymKit | undefined): { reason: string | undefined; setNow?: true } {
  const said = gym && reason ? NOT_SET.exec(reason) : null;
  if (!gym || !said) return { reason };
  const now = missingHere([['dumbbells']], gym);
  const words = now ?? `dumbbells were not ${said[1]}`;
  return { reason: said[2] ? missingAnd(words, said[2]) : words, ...(now ? {} : { setNow: true }) };
}

/** The same said about "your gym" (a stand in's note): "your gym has no barbell"; null when nothing is missing. */
export function gymLacks(requires: Requires | null, gym: GymKit): string | null {
  const group = lacking(requires ?? [], gym);
  if (!group) return null;
  return group.includes('dumbbells') && rackNotSet(gym) ? `your dumbbells are ${notSet(gym)}` : `your gym has no ${EQUIPMENT_LABEL[group[0]!].toLowerCase()}`;
}
