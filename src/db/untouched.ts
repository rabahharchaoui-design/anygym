// Issue 21: is this phone still as the first start left it? Only then may "Restore a backup" on the
// welcome screen put a backup in place of what is here without asking Merge or Replace.
import { TABLE_NAMES } from '../lib/backup';
import { firstGym } from './bootstrap';
import type { AnyGymDB } from './schema';
import type { Gym } from './types';

/** The gym the first start makes, with nothing answered, renamed or changed on it since. */
const untouchedGym = (g: Gym): boolean => JSON.stringify(g) === JSON.stringify({ ...firstGym(g.createdAt), id: g.id });

/** Nothing on the phone but (at most) the untouched first gym. Works inside a transaction over every backup table. */
export async function isUntouched(db: AnyGymDB): Promise<boolean> {
  for (const t of TABLE_NAMES) if (t !== 'gyms' && (await db.table(t).count()) > 0) return false;
  const gyms = await db.gyms.toArray();
  return gyms.length <= 1 && gyms.every(untouchedGym);
}
