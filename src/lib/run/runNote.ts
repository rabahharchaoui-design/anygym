// The one line under a finished run's numbers (Grok honesty audit 1220-0522, MAJOR): Time, Distance and
// Pace must never disagree without a word. Pure; the finish screen, the run's detail in History and
// the share card all read it from the stored row, so a run saved before this rule reads the same.
// Held seconds (heldSec) are in the time and left out of the pace (rowPace). They come from one of two
// places, and the row does not name which (heldFrom reads it from the numbers, and never guesses):
// - Location was off at the start (gps timed.ts, from Dec 26): the clock ran before there was a track.
// - The rule before RUN15 (the owner, Dec 20): the first GAP_SEC of a GPS gap, or a cold start's wait for
//   its first trusted fix. Those runs are never rewritten and keep the words that explain them.
import type { Run } from '../../db/types';
import { GAP_SEC } from '../gps';
import { shortClock } from './format';
import { FIX_LAG_MS } from './live';
import { DASHED_NOTE, DASHED_NOTE_HELD, DASHED_NOTE_UNSURE } from './summary';

export type RunNote = {
  /** The caption under the numbers on the finish screen and the run's detail; null: none. */
  line: string | null;
  /** The share card's short line (it carries no route caption); null: none. */
  card: string | null;
};

type Row = Pick<Run, 'heldSec'> & Partial<Pick<Run, 'startedAt' | 'endedAt' | 'elapsedSec' | 'points' | 'gaps' | 'autoPauses'>>;

/** Held seconds worth a word: whole seconds, at least one. */
const heldOf = (run: Row): number => Math.round(run.heldSec ?? 0);

/**
 * Where the held seconds come from, when the row proves it; else 'unsure'.
 * - 'gps': no auto pause list (saved before Dec 11), or more seconds held than passed before the track
 *   began, which location off can never do.
 * - 'off': more seconds held than the old rule could: it held only time after the first position (at most
 *   `settleSec` before the track), and GAP_SEC for each gap and for an end inside one.
 */
function heldFrom(run: Row): 'off' | 'gps' | 'unsure' {
  if (!run.autoPauses) return 'gps';
  const first = run.points?.[0]?.[2];
  const last = run.points?.[run.points.length - 1]?.[2];
  if (first === undefined || last === undefined || run.startedAt === undefined || run.elapsedSec === undefined) return 'unsure';
  const held = run.heldSec ?? 0;
  if (held > (first - run.startedAt + FIX_LAG_MS) / 1000) return 'gps';
  // elapsedSec runs from the first trusted position to the last one, which is never before `last`.
  const settleSec = Math.max(0, run.elapsedSec - (last - first) / 1000);
  const long = (ms: number) => ms > GAP_SEC * 1000;
  const holes = (run.gaps ?? []).filter(([a, b]) => long(b - a)).length + (run.endedAt === undefined || long(run.endedAt - last) ? 1 : 0);
  return held > settleSec + holes * GAP_SEC + 1 ? 'off' : 'unsure';
}

export function runNote(run: Row, dashed: boolean): RunNote {
  const held = heldOf(run);
  if (held <= 0) return { line: dashed ? DASHED_NOTE : null, card: null };
  const t = shortClock(held);
  switch (heldFrom(run)) {
    case 'gps':
      return { line: dashed ? DASHED_NOTE_HELD : `The first ${t} waited for a GPS fix: they are in your time, not in your pace.`, card: `${t} of the time waited for GPS, not in the pace` };
    case 'off': {
      const line = `Location was off at the start: the first ${t} is in your time, not in your pace.`;
      return { line: dashed ? `${DASHED_NOTE} ${line}` : line, card: `Location was off at the start: ${t} not in the pace` };
    }
    case 'unsure': {
      const line = `${t} had no GPS fix: they are in your time, not in your pace.`;
      return { line: dashed ? `${DASHED_NOTE_UNSURE} ${line}` : line, card: `${t} of the time had no GPS fix, not in the pace` };
    }
  }
}
