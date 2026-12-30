// The one line under the live run's big number (SPEC 12.2, PLAN 4.4a, 4.4f 2): what the run is doing
// when it is not simply running. Pure: the run, its status and the clock come in.
import { GAP_SEC, type RunStatus } from '../gps';
import type { LiveRun } from './live';
import { inGap } from './liveClock';

export type LiveNoteTone = 'paused' | 'auto' | 'wait';
export type LiveNoteWords = { tone: LiveNoteTone; text: string } | null;

/** The clock stands because GPS is lost: said wherever that clock is shown (RUN15: it steps back when this begins). */
const ON_HOLD: LiveNoteWords = { tone: 'wait', text: 'GPS lost · time on hold' };

/** The last good position is older than GAP_SEC: the phone has stopped giving positions. */
const gpsStale = (run: LiveRun, nowMs: number): boolean => run.tracker.lastGood !== null && nowMs - run.tracker.lastGood.t > GAP_SEC * 1000;

export function liveNote(run: LiveRun, status: RunStatus, nowMs: number): LiveNoteWords {
  if (status === 'paused') return { tone: 'paused', text: run.closed ? 'Paused while the app was closed' : 'Paused' };
  // A timed run (no track: location was off from the start) says what that means, unless its Distance goal
  // already does ("Not measured without location"). Refused in the middle of a run, its distance is kept.
  if (run.gps === 'denied') return { tone: 'wait', text: run.tracker.timedAt !== undefined && run.goal?.kind !== 'distance' ? 'Location is off · only your time is kept' : 'Location is off for AnyGym' };
  // Resumed after a pause by hand, no new position yet (PLAN R1 2): no pace is shown, and why.
  // Minors 3: a rough first fix only starts the settle chain (no track yet, the clock at 0:00): still
  // looking, however old that fix gets.
  if (status === 'waiting' || run.tracker.afterPause || run.tracker.lastRecorded === null) return { tone: 'wait', text: 'Looking for GPS' };
  // Auto paused, but no position for a while: it is not known that the runner stands (PLAN 4.4f 2).
  if (status === 'auto-paused') return gpsStale(run, nowMs) ? ON_HOLD : { tone: 'auto', text: 'Auto paused · move to go on' };
  // PLAN 4.4a: no position for a while: the time holds (it never goes back) until GPS returns.
  if (inGap(run.tracker, nowMs)) return ON_HOLD;
  return null;
}

/**
 * The note while the clock is held for want of a position, else null: for a place that says the rest in
 * its own words (the hidden run's card). With location refused it is the line that says so.
 */
export function holdNote(run: LiveRun, status: RunStatus, nowMs: number): LiveNoteWords {
  const held = inGap(run.tracker, nowMs) || (status === 'auto-paused' && gpsStale(run, nowMs));
  return held ? liveNote(run, status, nowMs) : null;
}
