// "What does <gym> have?" (PLAN G1, docs/gym-check-g1.md): when switching to a gym asks for its
// equipment first. Pure: the gym's own dates in, yes or no out.
import type { Gym } from '../db/types';

const DAY = 24 * 60 * 60 * 1000;
/** A confirmation older than this may be asked again (equipment changes). */
export const RECHECK_AFTER_MS = 60 * DAY;
/** ...but only when nobody trained there for longer than this. */
export const UNUSED_AFTER_MS = 30 * DAY;

type CheckedGym = Pick<Gym, 'id' | 'equipmentCheckedAt'>;

/** Confirmed, but longer ago than RECHECK_AFTER_MS: whether it asks again depends on the last workout there. */
export const confirmIsOld = (gym: CheckedGym, now: number): boolean =>
  gym.equipmentCheckedAt !== undefined && now - gym.equipmentCheckedAt > RECHECK_AFTER_MS;

/**
 * Ask before switching to `gym`? Never for the gym you are at. Always when its equipment was never
 * confirmed. Again when the confirmation is older than 60 days AND the last workout there (none
 * counts as long ago) is older than 30 days. Exactly on a limit does not ask.
 */
export function needsGymCheck(gym: CheckedGym, activeId: string | undefined, now: number, lastWorkoutAt?: number): boolean {
  if (gym.id === activeId) return false;
  if (gym.equipmentCheckedAt === undefined) return true;
  if (!confirmIsOld(gym, now)) return false;
  return lastWorkoutAt === undefined || now - lastWorkoutAt > UNUSED_AFTER_MS;
}
