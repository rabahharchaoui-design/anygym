// PLAN G1b (docs/gym-check-g1.md): the slim "Check what <gym> has" row on Today. A gym made without
// asking (the first start "My Gym", an intake whose equipment was skipped, any gym from before G1
// that was never confirmed) asks once from Today. Pure: the gym and the day in, yes or no out.
import type { Gym } from '../db/types';

/** "Not now" on the row: that gym is not asked again on this local day (YYYY-MM-DD). */
export type CheckLater = { gymId: string; day: string };

type RowGym = Pick<Gym, 'id' | 'equipmentCheckedAt'>;

/**
 * Show the row? Only for the ACTIVE gym whose equipment was never confirmed ("Looks right" removes it
 * for good), never during a workout, and not again on the day "Not now" was tapped for that gym.
 * A confirmed gym never sees it, however old the confirmation (the 60/30 day re ask is the switch's), except
 * once when its rack came from the old unit switch (`oldSwitch`, lib/oldUnitSwitch.ts).
 */
export function showsCheckRow(gym: RowGym | undefined, opts: { inWorkout: boolean; later: CheckLater | null; today: string; oldSwitch?: boolean }): boolean {
  if (!gym || opts.inWorkout) return false;
  if (gym.equipmentCheckedAt !== undefined && !opts.oldSwitch) return false;
  return !(opts.later && opts.later.gymId === gym.id && opts.later.day === opts.today);
}

/** The words on the row. */
export const checkRowWords = (name: string): string => `Check what ${name} has`;

/** Reads a stored "Not now" back; anything else (old, broken, missing) is no "Not now". */
export function parseCheckLater(raw: string | null): CheckLater | null {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (v && typeof v === 'object' && typeof (v as CheckLater).gymId === 'string' && typeof (v as CheckLater).day === 'string') return { gymId: (v as CheckLater).gymId, day: (v as CheckLater).day };
  } catch {
    // Not ours.
  }
  return null;
}
