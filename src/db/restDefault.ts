// Settings → Rest timer default (PLAN 7.2, SPEC 8.7): saved on the profile row (additive, not indexed,
// no schema change). Read by the workout through lib/restDefault.ts restDefaultOf.
import { validRestDefault } from '../lib/restDefault';
import { getProfile } from './intake';
import { db as defaultDb, type AnyGymDB } from './schema';
import type { Profile } from './types';
import { writeFreeingRoom } from './writeFreeingRoom';

/** Saves the default rest (30 s to 5 min in 30 s steps) and returns the updated profile. */
export async function setRestDefault(seconds: number, db: AnyGymDB = defaultDb, now = Date.now()): Promise<Profile> {
  if (!validRestDefault(seconds)) throw new Error('Invalid rest default');
  return writeFreeingRoom(db, [db.profile, db.gyms], async () => {
    const existing = await getProfile(db);
    const gyms = await db.gyms.orderBy('createdAt').toArray();
    const unit = (gyms.find((g) => g.isActive) ?? gyms[0])?.unit ?? 'lb';
    const next: Profile = { ...(existing ?? { id: 'me', createdAt: now, defaultUnit: unit }), restDefaultSec: seconds };
    await db.profile.put(next);
    return next;
  });
}
