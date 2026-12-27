// Before Dec 27 2026 a lb / kg switch replaced a confirmed rack with the app's preset and left the gym
// confirmed (bug hunt Dec 27). The one proof of it still stored: a workout started here AFTER the gym was
// confirmed was logged in the other unit, so the units changed after the confirmation, and the preset it
// has now was never what was confirmed. Pure.
import { hasPresetRack } from '../db/gyms';
import type { Gym, Session, WorkoutSet } from '../db/types';

type Rack = Pick<Gym, 'type' | 'unit' | 'dumbbellRange' | 'equipmentCheckedAt' | 'otherUnit'>;

/** Could this gym's rack be one the old switch put there? Never once it switched the new way (otherUnit): that keeps the rack, and setGymUnit asked this of the one it left. */
export const mayBeOldSwitch = (gym: Rack): boolean => gym.equipmentCheckedAt !== undefined && gym.otherUnit === undefined && hasPresetRack(gym);

/**
 * True only with that proof. `sessions`: the ones at this gym, `sets`: theirs. Left out, as they prove
 * nothing: imported workouts (their unit is the file's), sets lifted at another gym (their own gymId),
 * and just you or a hold (no weight picked in a unit).
 */
export function wasSwitchedAfterCheck(gym: Rack, sessions: readonly Session[], sets: readonly WorkoutSet[]): boolean {
  if (!mayBeOldSwitch(gym)) return false;
  const since = new Set(sessions.filter((s) => !s.imported && s.startedAt > gym.equipmentCheckedAt!).map((s) => s.id));
  return sets.some((x) => since.has(x.sessionId) && x.gymId === undefined && !!x.load && x.load.kind !== 'bodyweight' && x.load.kind !== 'timed' && x.load.unit !== gym.unit);
}
