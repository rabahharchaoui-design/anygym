// The way off an auto pause under GPS wander (gps leaving.ts): two stops a run, three speeds, short and
// long stops, several seeds. `extra`: seconds the clock gave a leg beyond the time really moved
// (standing counted as running); `short`: seconds it left out. The limits are what the rule reaches
// here, measured over 40 seeds, not a wish: without the phone's speed a drift of several meters looks
// like part of the walk off, so the rare worst leg is some seconds off.
import { describe, expect, it } from 'vitest';
import { noisyRuns } from './noisyStops';

const SEEDS = 12;
const share = (xs: number[], ok: (x: number) => boolean) => xs.filter(ok).length / xs.length;

type Row = { every: 1 | 5 | 'sparse'; speed: boolean; sigma: number; extra: number; short: number; within3: number };
const TABLE: Row[] = [
  { every: 1, speed: true, sigma: 2, extra: 1, short: 3, within3: 1 },
  { every: 1, speed: true, sigma: 3, extra: 1, short: 3, within3: 1 },
  { every: 1, speed: true, sigma: 5, extra: 1, short: 4.1, within3: 0.98 },
  { every: 5, speed: true, sigma: 2, extra: 3, short: 4.5, within3: 0.95 },
  { every: 5, speed: true, sigma: 3, extra: 3, short: 6, within3: 0.9 },
  { every: 1, speed: false, sigma: 2, extra: 4.5, short: 5, within3: 0.9 },
  { every: 1, speed: false, sigma: 3, extra: 6.5, short: 8.5, within3: 0.86 },
  { every: 5, speed: false, sigma: 2, extra: 5, short: 5.5, within3: 0.9 },
  { every: 5, speed: false, sigma: 3, extra: 7.5, short: 8, within3: 0.86 },
];

describe('the way off an auto pause under GPS wander', () => {
  for (const { every, speed, sigma, extra, short, within3 } of TABLE) {
    it(`a fix every ${every} s, ${speed ? 'with' : 'without'} the phone's speed, wander ${sigma} m: timed within ${extra} s over and ${short} s under, no gap flag`, () => {
      const runs = noisyRuns({ every, speed, sigma }, SEEDS);
      const legs = runs.flatMap((r) => r.legs);
      expect(legs.length).toBeGreaterThan(runs.length);
      const off = legs.map((l) => l.took - l.moved);
      expect(Math.max(...off)).toBeLessThanOrEqual(extra);
      expect(Math.min(...off)).toBeGreaterThanOrEqual(-short);
      expect(share(off, (x) => Math.abs(x) <= 3)).toBeGreaterThanOrEqual(within3);
      for (const r of runs) {
        expect(r.gaps).toBe(0);
        expect(r.row.splitGaps).toEqual([]);
        expect(r.row.distanceM - r.row.timedM!).toBeCloseTo(0, 6);
      }
    });
  }

  it('sparse fixes (3 to 14 s): a split is flagged only in a run with a real GPS gap, and a leg never takes longer than its way', () => {
    for (const speed of [true, false]) {
      for (const r of noisyRuns({ every: 'sparse', speed, sigma: 3 }, SEEDS)) {
        if (r.gaps === 0) expect(r.row.splitGaps).toEqual([]);
        if (r.gaps === 0) expect(r.row.distanceM - r.row.timedM!).toBeCloseTo(0, 6);
        for (const l of r.legs) expect(l.took - l.moved).toBeLessThanOrEqual(8.5);
      }
    }
  });

  it('strong wander (5 m): what all legs of a run add is explained by the time moved while the clock stood', () => {
    for (const speed of [true, false]) {
      for (const every of [1, 5] as const) {
        for (const r of noisyRuns({ every, speed, sigma: 5 }, SEEDS)) {
          const took = r.legs.reduce((sum, l) => sum + l.took, 0);
          const moved = r.legs.reduce((sum, l) => sum + l.moved, 0);
          expect(took - moved).toBeLessThanOrEqual(15);
          if (r.gaps === 0) expect(r.row.splitGaps).toEqual([]);
        }
      }
    }
  });
});
