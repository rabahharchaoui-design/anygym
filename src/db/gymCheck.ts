// The gym check's reads and writes (PLAN G1, docs/gym-check-g1.md). The rule itself is lib/gymCheck.ts.
import { db as defaultDb, type AnyGymDB } from './schema';
import type { Gym } from './types';

/** "Looks right": the gym's equipment is confirmed now. Only that one field changes. */
export async function confirmGymEquipment(gymId: string, now = Date.now(), db: AnyGymDB = defaultDb): Promise<Gym> {
  return db.transaction('rw', db.gyms, async () => {
    const gym = await db.gyms.get(gymId);
    if (!gym) throw new Error('Gym not found');
    const next: Gym = { ...gym, equipmentCheckedAt: now };
    await db.gyms.put(next);
    return next;
  });
}

/**
 * When a workout was last done at this gym: the newest start of one that was trained here (in
 * progress or finished). Imported workouts carry a file order, not a date, so they never count.
 * Undefined: none.
 */
export async function lastWorkoutAt(gymId: string, db: AnyGymDB = defaultDb): Promise<number | undefined> {
  let last: number | undefined;
  await db.sessions
    .where('gymId')
    .equals(gymId)
    .each((s) => {
      if (s.imported) return;
      const at = s.endedAt ?? s.startedAt;
      if (last === undefined || at > last) last = at;
    });
  return last;
}
