// PLAN YOU1: the giant title's fit for names: the longest word decides, wide scripts count a full em.
import { describe, expect, it } from 'vitest';
import { titleEm } from '../titleFit';

describe('titleEm', () => {
  it('a one word name is measured whole; a longer one needs more room', () => {
    expect(titleEm('Aleksandr-Konstantin')).toBeGreaterThan(titleEm('Mira'));
    expect(titleEm('You')).toBeLessThan(titleEm('Mira'));
  });
  it('Chinese, Japanese and Korean characters count a full em or more each', () => {
    expect(titleEm('张伟')).toBeGreaterThanOrEqual(2);
    expect(titleEm('さくら')).toBeGreaterThanOrEqual(3);
    expect(titleEm('민준')).toBeGreaterThanOrEqual(2);
  });
});
