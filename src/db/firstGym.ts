// Merge on a fresh install (issue #21, SPEC 9.2): the gym the app made by itself at first start gives
// way to the restored ones, so no second "My Gym" is left. Only when nothing was ever said or done with
// it on this phone, read inside the merge's own transaction before anything is added.
import type { Backup } from '../lib/backup';
import { gymInUse } from './gymList';
import { makeFirstGym } from './gyms';
import type { AnyGymDB } from './schema';
import type { Gym } from './types';

/** Every field is still exactly what first start wrote (its id and time aside), and no field was added. */
const asMade = (gym: Gym): boolean => JSON.stringify(gym) === JSON.stringify({ ...makeFirstGym(gym.createdAt), id: gym.id });

/** The backup holds this very gym, or a row that names it: then it is not a gym of this phone only. */
function namedIn({ tables }: Backup, id: string): boolean {
  return (
    tables.gyms.some((g) => g.id === id) ||
    tables.sessions.some((s) => s.gymId === id) ||
    tables.sets.some((s) => s.gymId === id) ||
    tables.exerciseSettings.some((s) => s.gymId === id) ||
    tables.tombstones.some((t) => t.set.gymId === id)
  );
}

/**
 * The phone's gym a merge of this backup replaces, or null (every gym stays). It is the phone's only
 * gym, as first start made it; no workout, set or machine answer is of it, no run is on the phone, and
 * the backup brings a gym and does not name this one.
 */
export async function untouchedFirstGym(backup: Backup, db: AnyGymDB): Promise<Gym | null> {
  const gyms = await db.gyms.toArray();
  const gym = gyms[0];
  if (!gym || gyms.length !== 1 || !backup.tables.gyms.length || !asMade(gym) || namedIn(backup, gym.id)) return null;
  if ((await db.runs.count()) > 0 || (await gymInUse(gym.id, db))) return null;
  if ((await db.exerciseSettings.filter((x) => x.gymId === gym.id).count()) > 0) return null;
  return gym;
}

/** The restored gyms with one active: the backup's active one, or (none, or several) the oldest, as the app reads them. */
export function withOneActive<T extends Pick<Gym, 'id' | 'isActive' | 'createdAt'>>(gyms: readonly T[]): T[] {
  const byAge = [...gyms].sort((a, b) => a.createdAt - b.createdAt);
  const active = byAge.find((g) => g.isActive) ?? byAge[0];
  return gyms.map((g) => ({ ...g, isActive: g.id === active?.id }));
}
