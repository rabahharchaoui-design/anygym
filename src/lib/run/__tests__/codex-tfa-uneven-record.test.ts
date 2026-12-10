import { expect, it } from 'vitest';
import { EARTH_RADIUS_M } from '../../gps/geo';
import { bestEffortSec } from '../efforts';
import type { RunPoint } from '../../../db/types';

// audit-audit-theme-history-and-records-20261129.md finding 1; SPEC 12.9: fastest 5 km.
it('finds the fastest 5 km when its start falls between GPS samples', () => {
  const point = (meters: number, seconds: number): RunPoint => [0, (meters / EARTH_RADIUS_M) * 180 / Math.PI, seconds * 1000, 5];
  const points = [point(0, 0), point(3000, 1500), point(7000, 2500)];
  // The last 4 km takes 1000 s; the preceding 1 km takes 500 s.
  expect(bestEffortSec(points, [], 5000)).toBeCloseTo(1500, 3);
});
