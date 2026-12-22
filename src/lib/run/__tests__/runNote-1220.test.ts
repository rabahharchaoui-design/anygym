// Grok honesty audit 1220-0522 (MAJOR): a cold start that waited 45 s for a trusted fix ran 0.30 km in
// 1:41 after it. The finish screen showed Time 1:56, Distance 0.30 km and Pace 5:33/km with no word: the
// held 15 s are in the time and out of the pace, and nothing was dashed, so the route caption that
// explains held time never showed. One rule (runNote) decides the line for the finish screen, the
// run's detail and the share card, from the stored row (older runs read the same).
import { describe, expect, it } from 'vitest';
import type { Run, RunPoint } from '../../../db/types';
import { at } from '../../gps/__tests__/fixtures';
import { toRunPoint } from '../../gps';
import { DASHED_NOTE, DASHED_NOTE_HELD, drawRunRoute, formatPace, posterLabel, posterOf, rowPace, runNote, summaryOf } from '..';

/** The audit's run as saved: 101 s at 3 m/s from the first trusted fix, 15 s held before it, no gap. */
function coldRun(over: Partial<Run> = {}): Run {
  const points: RunPoint[] = [];
  for (let s = 0; s <= 101; s++) {
    const p = at(3 * s, 0, 45 + s);
    points.push(toRunPoint({ lat: p.lat!, lng: p.lng!, t: p.t!, accuracy: 5 }));
  }
  return { id: 'cold', startedAt: points[0]![2] - 45_000, endedAt: points[101]![2], type: 'free', movingSec: 116, elapsedSec: 146, distanceM: 303, timedM: 303, heldSec: 15, points, gaps: [], splits: [], ...over };
}
const dashedOf = (run: Run) => drawRunRoute(run).dashed.length > 0;

describe('the note under a run (Grok honesty 1220-0522)', () => {
  it('the audit case: the time includes 15 s the pace leaves out, and the summary says so', () => {
    const run = coldRun();
    const s = summaryOf(run, 'km');
    expect([s.distance, s.time]).toEqual(['0.30', '1:56']);
    expect(formatPace(rowPace(run), 'km')).toBe('5:33'); // 101 s over 303 m: the held 15 s are out of it
    expect(dashedOf(run)).toBe(false);
    expect(runNote(run, false).line).toBe('The first 15 s waited for a GPS fix: they are in your time, not in your pace.');
  });

  it('held time with a dashed gap keeps the route caption', () => {
    expect(runNote({ heldSec: 15 }, true).line).toBe(DASHED_NOTE_HELD); // RUN15 (the owner, Dec 20): gap time is not moving time
  });

  it('no held time, no note; a dashed route alone keeps its caption', () => {
    expect(runNote({}, false)).toEqual({ line: null, card: null });
    expect(runNote({ heldSec: 0 }, false)).toEqual({ line: null, card: null });
    expect(runNote({ heldSec: 0.4 }, false)).toEqual({ line: null, card: null });
    expect(runNote({}, true)).toEqual({ line: DASHED_NOTE, card: null });
  });

  it('a run saved before this rule: held time and no gap shows the note; neither shows nothing', () => {
    // Older rows carry heldSec (snapshot.ts) and gaps exactly as stored; nothing is rewritten.
    const older = coldRun({ heldSec: 15, timedM: undefined });
    expect(runNote(older, dashedOf(older)).line).toMatch(/^The first 15 s waited for a GPS fix/);
    const plain = coldRun({ heldSec: undefined, movingSec: 101 });
    expect(runNote(plain, dashedOf(plain)).line).toBeNull();
  });

  it('the share card prints the three numbers with the held line, in its picture and its label', () => {
    const p = posterOf(coldRun(), 'km', false);
    expect(p.held).toBe('15 s of the time waited for GPS, not in the pace');
    expect(posterLabel(p)).toBe(`Share card with your route: ${p.distance}, ${p.time}, ${p.pace}. 15 s of the time waited for GPS, not in the pace`);
    expect(posterOf(coldRun({ heldSec: undefined }), 'km', false).held).toBeNull();
  });
});
