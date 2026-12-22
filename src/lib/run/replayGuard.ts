// The replay guard (PLAN 4.4d, 4.6a 4, R1 7): a location watch started again may first hand back the
// phone's last position as if it were new. Only that first callback is checked. Pure.
// - The phone's last raw position is known (a restart in this session): only that exact spot is the replay.
// - It is not (after the app was closed): the dot stands in for it. The dot is the estimate, which runs
//   a few metres behind the raw fixes at poor accuracy (about 3 m at 20 m, 7 m at 40 m, more on a turn:
//   Grok run audit 1222-1520, MAJOR), so a position within the dot's own accuracy of it (at least
//   REPLAY_NEAR_M) is the replay. Taken as new, it restarted the line there and every real position
//   after it was dropped as an impossible jump until the run called it a GPS gap.
import { haversineM } from '../gps';

/** The least distance from the dot that counts as the replay. */
export const REPLAY_NEAR_M = 2;

export type ReplayGuard = { lat: number; lng: number; near: boolean; accuracy?: number };

/** The guard from the phone's last raw position (exact), else from the dot (near, within its accuracy). */
export function replayGuard(raw: { lat: number; lng: number } | null, dot: { lat: number; lng: number; accuracy?: number } | null): ReplayGuard | null {
  if (raw) return { lat: raw.lat, lng: raw.lng, near: false };
  return dot ? { lat: dot.lat, lng: dot.lng, near: true, ...(dot.accuracy !== undefined ? { accuracy: dot.accuracy } : {}) } : null;
}

/** Whether this first position after the restart is the phone's old one handed back. */
export function isReplay(guard: ReplayGuard | null, fix: { lat: number; lng: number }): boolean {
  if (!guard) return false;
  if (!guard.near) return guard.lat === fix.lat && guard.lng === fix.lng;
  return haversineM(guard, fix) <= Math.max(REPLAY_NEAR_M, guard.accuracy ?? 0);
}
