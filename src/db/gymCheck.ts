// The gym check's reads and writes (PLAN G1, docs/gym-check-g1.md). The rule itself is lib/gymCheck.ts.
import { db as defaultDb, type AnyGymDB } from './schema';
import type { Gym } from './types';
import { lastWorkoutByGym } from '../lib/gymCheck';
import { wasSwitchedAfterCheck } from '../lib/oldUnitSwitch';
import { writeFreeingRoom } from './writeFreeingRoom';

/** "Looks right": the gym's equipment is confirmed now. Only that changes (and a doubt about the rack is answered). */
export async function confirmGymEquipment(gymId: string, now = Date.now(), db: AnyGymDB = defaultDb): Promise<Gym> {
  return writeFreeingRoom(db, [db.gyms], async () => {
    const gym = await db.gyms.get(gymId);
    if (!gym) throw new Error('Gym not found');
    const next: Gym = { ...gym, equipmentCheckedAt: now };
    delete next.rackDoubt;
    await db.gyms.put(next);
    return next;
  });
}

/**
 * When the last finished workout at each gym ended (PLAN G1c), read from the sessions every time:
 * nothing is stored, so it can never go stale. A read only; it never writes.
 */
export async function lastWorkouts(db: AnyGymDB = defaultDb): Promise<Map<string, number>> {
  return lastWorkoutByGym(await db.sessions.toArray());
}

/** The last finished workout at one gym (one indexed read). Undefined: none. */
export async function lastWorkoutAt(gymId: string, db: AnyGymDB = defaultDb): Promise<number | undefined> {
  return lastWorkoutByGym(await db.sessions.where('gymId').equals(gymId).toArray()).get(gymId);
}

/** The saved workouts prove this gym's units were changed the old way after it was confirmed (lib/oldUnitSwitch.ts). A read only. */
export async function oldSwitchFound(gym: Gym, db: AnyGymDB = defaultDb): Promise<boolean> {
  const sessions = (await db.sessions.where('gymId').equals(gym.id).toArray()).filter((s) => s.startedAt > (gym.equipmentCheckedAt ?? Infinity));
  return wasSwitchedAfterCheck(gym, sessions, await db.sets.where('sessionId').anyOf(sessions.map((s) => s.id)).toArray());
}
