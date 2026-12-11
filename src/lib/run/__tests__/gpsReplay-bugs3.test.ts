// Open bug (Grok run 1210-0801, fix-bugs-1211b): back on Run after half a minute away, the phone's
// first callback replays the fix from before, so the chip said GPS ready at the place you left. A
// position older than the watch's start (beyond the fix lag) is not taken; the chip says Finding you.
import { describe, expect, it } from 'vitest';
import { FIX_LAG_MS, freshForWatch, gpsStatus, GEO_START, type GeoState } from '..';

const left = 1_000_000; // the app went to the background
const back = left + 30_000; // the watch restarts on return
const pos = (timestamp: number) => ({ coords: { latitude: 13.4, longitude: 144.7, accuracy: 8 }, timestamp });

describe('freshForWatch', () => {
  it('the replayed position from before the return is not taken; a fresh one is', () => {
    expect(freshForWatch(pos(left - 1_000).timestamp, back)).toBe(false);
    expect(freshForWatch(pos(back - FIX_LAG_MS - 1).timestamp, back)).toBe(false);
    expect(freshForWatch(pos(back - FIX_LAG_MS).timestamp, back)).toBe(true);
    expect(freshForWatch(pos(back + 1_200).timestamp, back)).toBe(true);
  });
  it('a position with no usable timestamp counts as now (nothing to compare)', () => {
    expect(freshForWatch(undefined, back)).toBe(true);
    expect(freshForWatch(Number.NaN, back)).toBe(true);
  });
  it('while only the replay has come, the chip searches ("Finding you"), never ready', () => {
    const watching: GeoState = { ...GEO_START, permission: 'granted', watching: true, fix: null };
    const replay = pos(left - 1_000);
    const taken = freshForWatch(replay.timestamp, back) ? { lat: 1, lng: 1, accuracy: 8, t: back } : null;
    expect(gpsStatus({ ...watching, fix: taken }, back + 100)).toBe('searching');
  });
});
