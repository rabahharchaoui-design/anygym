// PLAN 4.6d (1): the dashed caption says the rule the filter applies, from the filter's own numbers:
// a GPS gap up to GAP_BRIDGE_MAX_SEC at a believable speed (MAX_SPEED_MPS) adds its straight line;
// a longer or faster one adds none. Verified Dec 11: already true on s4-run (PLAN 4.6c 4); this
// pins the words to the rule so the two cannot drift apart again.
import { describe, expect, it } from 'vitest';
import { GAP_BRIDGE_MAX_SEC, judgePoint, MAX_SPEED_MPS, type GpsPoint } from '../../gps';
import { at, T0 } from '../../gps/__tests__/fixtures';
import { DASHED_NOTE } from '../summary';

const prev = { ...at(0, 0, 0), t: T0 } as GpsPoint;
const after = (sec: number, mps: number) => judgePoint(prev, at(mps * sec, 0, sec));
const bridged = (sec: number, mps: number) => {
  const v = after(sec, mps);
  return v.ok && v.link === 'gap' ? v.bridged : null;
};

describe('the dashed caption matches the gap rule (PLAN 4.6d 1)', () => {
  it('the filter: up to the limit at a believable speed bridges; longer or faster does not', () => {
    expect(bridged(GAP_BRIDGE_MAX_SEC, 3)).toBe(true);
    expect(bridged(GAP_BRIDGE_MAX_SEC + 1, 3)).toBe(false);
    expect(bridged(60, MAX_SPEED_MPS + 2)).toBe(false);
  });

  it('the caption names that limit and both ways out, and never says every gap counts', () => {
    const minutes = GAP_BRIDGE_MAX_SEC / 60;
    expect(Number.isInteger(minutes)).toBe(true);
    expect(DASHED_NOTE).toContain(`A GPS gap of up to ${minutes} minutes at a believable speed adds its straight-line distance to the total`);
    expect(DASHED_NOTE).toContain('A longer or faster gap adds no distance.');
    expect(DASHED_NOTE).not.toMatch(/gap distance counts/i);
  });
});
