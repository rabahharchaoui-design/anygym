// PLAN 5.3: lib/load's threshold check for plate-master (the only weight comparison the badge makes).
import { describe, expect, it } from 'vitest';
import { barbellLoad, KG_PER_LB, reaches, singleLoad } from '../load';

describe('reaches', () => {
  it('compares the stored total in the gym unit, exactly', () => {
    const bar = barbellLoad(45, [45, 45], 'none', 'lb')!;
    expect(bar.total).toBe(225);
    expect(reaches(bar, 'lb', 225)).toBe(true);
    expect(reaches(barbellLoad(45, [45, 44.95], 'none', 'lb')!, 'lb', 225)).toBe(false);
    expect(reaches(barbellLoad(20, [20, 20], 'none', 'kg')!, 'kg', 100)).toBe(true);
  });
  it('a weight converted to exactly the amount reaches it (no 224.99999999)', () => {
    expect(reaches(singleLoad(225 * KG_PER_LB, 'kg'), 'lb', 225)).toBe(true);
    expect(reaches(singleLoad(100, 'kg'), 'lb', 225)).toBe(false);
  });
});
