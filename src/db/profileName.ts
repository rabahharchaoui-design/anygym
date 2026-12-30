// PLAN YOU1: the name from the You tab's Name row, saved at once. Trimmed, spaces collapsed, at most
// 24 characters (lib/profileName.ts); empty clears it. The intake's own copy of the answer follows,
// so running the intake again starts from the name the person sees. The name never leaves the phone.
import { cleanName } from '../lib/profileName';
import { getProfile } from './intake';
import { db as defaultDb, type AnyGymDB } from './schema';
import type { Profile } from './types';
import { writeFreeingRoom } from './writeFreeingRoom';

export async function setProfileName(raw: string, db: AnyGymDB = defaultDb, now = Date.now()): Promise<Profile> {
  const name = cleanName(raw);
  return writeFreeingRoom(db, [db.profile, db.gyms], async () => {
    const existing = await getProfile(db);
    const gyms = await db.gyms.orderBy('createdAt').toArray();
    const unit = (gyms.find((g) => g.isActive) ?? gyms[0])?.unit ?? 'lb';
    const next: Profile = { ...(existing ?? { id: 'me', createdAt: now, defaultUnit: unit }) };
    if (name) next.name = name;
    else delete next.name;
    if (next.intake) {
      const intake = { ...next.intake };
      if (name) intake.name = name;
      else delete intake.name;
      next.intake = intake;
    }
    await db.profile.put(next);
    return next;
  });
}
