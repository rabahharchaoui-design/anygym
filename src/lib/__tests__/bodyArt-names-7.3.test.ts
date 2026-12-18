import { describe, expect, it } from 'vitest';
import { REGION_NAMES as names } from '../bodyArt/names';
import { REGION_NAMES, REGIONS } from '../bodyArt';

// PLAN 7.3: the names live apart from the drawings (so the coach does not download them); the body
// map and the coach must still read the very same complete list.
describe('muscle names without the drawings', () => {
  it('shares the same complete, nonempty names as the body map', () => {
    expect(names).toBe(REGION_NAMES);
    expect(Object.keys(names).sort()).toEqual([...REGIONS].sort());
    for (const region of REGIONS) expect(names[region].trim()).not.toBe('');
  });
});
