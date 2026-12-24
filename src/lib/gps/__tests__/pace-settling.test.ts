import { describe, expect, it } from 'vitest';
import { addPoint, readTracker, startTracker, type TrackerState } from '../tracker';
import type { RawPoint } from '../types';
import { at } from './fixtures';

// Grok run audit Dec 25 (reports/grok/audit-1225-0204-run.md): under trees the phone sends fixes
// about 55 m accurate with its own speed of 2.8 m/s. Held as settling, they started no track
// (distance 0, time 0:00, "Looking for GPS"), yet their speeds made a pace (5:57/km). No bad data:
// no pace before the track has started.

const feed = (points: RawPoint[], state = startTracker({ splitM: 1000 })): TrackerState => points.reduce((s, p) => addPoint(s, p).state, state);
const rough = (east: number, sec: number): RawPoint => ({ ...at(east, 0, sec, 55), speed: 2.8 });

describe('no pace before the track starts', () => {
  it('rough fixes with speed that never agree: no pace, no distance, no time, however many come', () => {
    let s = startTracker({ splitM: 1000 });
    // 115 m apart every 5 s: each just outside what the one before allows (55 + 55 m), so no three agree.
    for (let i = 0; i < 8; i++) {
      s = feed([rough(i * 115, i * 5)], s);
      const r = readTracker(s);
      expect(s.lastRecorded, `fix ${i + 1} started no track`).toBeNull();
      expect(r.distanceM).toBe(0);
      expect(r.movingSec).toBe(0);
      expect(r.currentPace, `fix ${i + 1}: no pace`).toBeNull();
      expect(r.averagePace).toBeNull();
    }
  });

  it('rough fixes that agree: no pace while they settle, a pace once the track has started', () => {
    // 14 m apart every 5 s at 2.8 m/s: the third agreeing fix starts the track.
    const one = feed([rough(0, 0)]);
    const two = feed([rough(14, 5)], one);
    expect(two.lastRecorded).toBeNull();
    expect(readTracker(two).currentPace, 'second fix, still settling: no pace').toBeNull();
    const three = feed([rough(28, 10)], two);
    expect(three.lastRecorded).not.toBeNull();
    expect(readTracker(three).currentPace, 'the track started: its pace shows').toBeCloseTo(1 / 2.8, 3);
  });
});
