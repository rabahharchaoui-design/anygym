// Weekly minors 3: what the tracker knows after one rough fix and silence (pinned, unchanged by the
// fix, which is words and dot only): the fix is remembered but the track has not started, so no
// time and no distance count, and it is not a gap (the clock was never counting).
import { describe, expect, it } from 'vitest';
import { addPoint, MAX_ACCURACY_M, readTracker, startTracker } from '..';

const T0 = 1_700_000_000_000;

describe('one rough first fix (minors 3)', () => {
  it('starts the settle chain only: lastGood set, nothing recorded, no time, no distance', () => {
    const { state, event } = addPoint(startTracker({ splitM: 1000 }), { lat: 48, lng: 2, t: T0, accuracy: 55 });
    expect(55).toBeGreaterThan(MAX_ACCURACY_M);
    expect(event).toEqual({ type: 'held', reason: 'settling' });
    expect(state.lastGood).not.toBeNull();
    expect(state.lastRecorded).toBeNull();
    expect(state.movingMs).toBe(0);
    expect(state.distanceM).toBe(0);
    const r = readTracker(state);
    expect(r.movingSec).toBe(0);
    expect(r.currentPace).toBeNull();
  });
});
