// Before Dec 27 2026 a lb / kg switch replaced a confirmed rack with the app's preset and left the gym
// confirmed (bug hunt Dec 27). The one proof of it still stored: a workout started here AFTER the gym was
// confirmed was logged in the other unit, so the units changed after the confirmation, and the preset it
// has now was never what was confirmed. Pure.
import { hasPresetRack } from '../db/gyms';
import type { Gym, Session, WorkoutSet } from '../db/types';

type Rack = Pick<Gym, 'type' | 'unit' | 'dumbbellRange' | 'equipmentCheckedAt' | 'otherUnit' | 'rackDoubt'>;

/** Could this gym's rack be one the old switch put there? Never once it switched the new way (otherUnit): that keeps the rack, and setGymUnit noted it on the one it left (rackDoubt). */
export const mayBeOldSwitch = (gym: Rack): boolean => gym.equipmentCheckedAt !== undefined && gym.otherUnit === undefined && hasPresetRack(gym);

/** The confirmation a doubt noted at a switch is about, while its preset rack is still the one in use; undefined: nothing to ask. */
export const asksOldSwitch = (gym: Rack): number | undefined => (gym.equipmentCheckedAt !== undefined && hasPresetRack(gym) ? gym.rackDoubt : undefined);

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
