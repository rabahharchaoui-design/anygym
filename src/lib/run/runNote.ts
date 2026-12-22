// The one line under a finished run's numbers (Grok honesty audit 1220-0522, MAJOR): Time, Distance and
// Pace must never disagree without a word. Pure; the finish screen, the run's detail in History and
// the share card all read it from the stored row, so a run saved before this rule reads the same.
// Held seconds (heldSec: the first GAP_SEC of a GPS gap, or a cold start's wait for its first trusted
// fix) are in the time and left out of the pace (rowPace). RUN15 (the owner, Dec 20): gap time is not
// moving time, so new runs hold none and get only the dashed caption when a stretch is dashed; runs
// saved before it keep their held seconds (never rewritten) and keep the words that explain them:
// the older caption (DASHED_NOTE_HELD), or the line about the first seconds when nothing is dashed.
import type { Run } from '../../db/types';
import { shortClock } from './format';
import { DASHED_NOTE, DASHED_NOTE_HELD } from './summary';

export type RunNote = {
  /** The caption under the numbers on the finish screen and the run's detail; null: none. */
  line: string | null;
  /** The share card's short line (it carries no route caption); null: none. */
  card: string | null;
};

/** Held seconds worth a word: whole seconds, at least one. */
const heldOf = (run: Pick<Run, 'heldSec'>): number => Math.round(run.heldSec ?? 0);

export function runNote(run: Pick<Run, 'heldSec'>, dashed: boolean): RunNote {
  const held = heldOf(run);
  const card = held > 0 ? `${shortClock(held)} of the time waited for GPS, not in the pace` : null;
  if (dashed) return { line: held > 0 ? DASHED_NOTE_HELD : DASHED_NOTE, card };
  if (held > 0) return { line: `The first ${shortClock(held)} waited for a GPS fix: they are in your time, not in your pace.`, card };
  return { line: null, card: null };
}
