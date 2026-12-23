// "What does <gym> have?" (PLAN G1, docs/gym-check-g1.md): when switching to a gym asks for its
// equipment first. Pure: the gym's own dates in, yes or no out.
import type { Gym, Session } from '../db/types';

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

type DatedSession = Pick<Session, 'gymId' | 'endedAt' | 'imported'>;

/**
 * PLAN G1c: when the last finished workout at each gym ended, derived from the sessions themselves
 * (never a stored copy, so a Finish, its Undo, a delete, an import or a restore is followed at once).
 * A workout still in progress has not finished; imported ones carry a file order, not a date.
 */
export function lastWorkoutByGym(sessions: Iterable<DatedSession>): Map<string, number> {
  const out = new Map<string, number>();
  for (const s of sessions) {
    if (s.imported || s.endedAt === undefined) continue;
    const prev = out.get(s.gymId);
    if (prev === undefined || s.endedAt > prev) out.set(s.gymId, s.endedAt);
  }
  return out;
}

/**
 * What still holds "Looks right" back about the dumbbells, in words, or null when nothing does.
 * `unfinished`: the rack fields show something that is not a complete, valid rack. Nothing is
 * written then (the saved rack stays as it was), so the check is never confirmed while the fields
 * show something other than what is saved.
 */
export function rackHold(dumbbells: boolean, hasSavedRack: boolean, unfinished: boolean): string | null {
  if (!dumbbells) return null;
  if (!hasSavedRack) return 'Type the dumbbells it has';
  return unfinished ? 'Finish the dumbbells, or turn them off' : null;
}
