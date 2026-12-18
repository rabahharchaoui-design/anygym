import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain .mjs script, no types
import { limitOf } from '../perf-budget.mjs';

describe('startup budget limit (PLAN 7.3)', () => {
  it('is the baseline plus its growth when there is no ceiling', () => {
    expect(limitOf({ initialJsGzipBytes: 100_000, allowedGrowthPercent: 10 })).toBe(110_000);
  });
  it('never goes above the ceiling', () => {
    expect(limitOf({ initialJsGzipBytes: 390_000, allowedGrowthPercent: 10, ceilingGzipBytes: 409_600 })).toBe(409_600);
    expect(limitOf({ initialJsGzipBytes: 300_000, allowedGrowthPercent: 10, ceilingGzipBytes: 409_600 })).toBe(330_000);
  });
  it('the committed baseline holds the 400 KB ceiling', () => {
    const base = JSON.parse(readFileSync(new URL('../perf-baseline.json', import.meta.url), 'utf8'));
    expect(base.ceilingGzipBytes).toBe(400 * 1024);
    expect(limitOf(base)).toBeLessThanOrEqual(400 * 1024);
  });
});
