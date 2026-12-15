// Open bug Dec 15 (Grok run audit 1215-0028, MINOR; PLAN 4.4e): a cold start whose first fixes are worse
// than MAX_ACCURACY_M. The seconds waited for the fixes to agree went to moving time and to heldMs, then
// the way walked meanwhile was credited as timed distance with 0 s, so a short run's average pace read
// far too fast (the audit: 0.05 km in 0:19 shows 2:38/km for 5:33/km). Those seconds stay with the meters.
import { describe, expect, it } from 'vitest';
import { addPoint, readTracker, startTracker, type RawPoint } from '..';
import { at } from './fixtures';

const SPEED = 3; // m/s: 5:33/km
const TRUE_PACE = 1 / SPEED; // s per meter

/** Jogging east at 3 m/s: three 40 m fixes 5 s apart, then good 8 m fixes every second. */
function coldStart(seconds: number): RawPoint[] {
  const poor = [0, 5, 10].map((s) => ({ ...at(SPEED * s, 0, s, 40), speed: undefined }));
  const good: RawPoint[] = [];
  for (let s = 11; s <= seconds; s++) good.push(at(SPEED * s, 0, s, 8));
  return [...poor, ...good];
}

function runTo(points: readonly RawPoint[], stopAtM: number) {
  let state = startTracker({ splitM: 1000 });
  for (const p of points) {
    state = addPoint(state, p).state;
    if (state.distanceM >= stopAtM) break;
  }
  return readTracker(state);
}

describe('cold start pace (open bug Dec 15)', () => {
  it('the audit case: finished just past 50 m, the average pace is the pace run', () => {
    const r = runTo(coldStart(60), 50);
    expect(r.distanceM).toBeGreaterThanOrEqual(50);
    // 2:38/km before the fix; within 10% of 5:33/km now.
    expect(r.averagePace!).toBeGreaterThan(TRUE_PACE * 0.9);
    expect(r.averagePace!).toBeLessThan(TRUE_PACE * 1.1);
  });

  it('further on, at 750 m, it still reads the pace run', () => {
    const r = runTo(coldStart(400), 750);
    expect(r.averagePace!).toBeGreaterThan(TRUE_PACE * 0.97);
    expect(r.averagePace!).toBeLessThan(TRUE_PACE * 1.03);
  });

  it('with no phone speed the current pace is not too fast just after the start settles', () => {
    let state = startTracker({ splitM: 1000 });
    for (const p of coldStart(14)) state = addPoint(state, p).state;
    const pace = readTracker(state).currentPace;
    if (pace !== null) expect(pace).toBeGreaterThan(TRUE_PACE * 0.8);
  });
});
