// PLAN YOU1: the giant title's fit for names: the longest word decides, wide scripts count a full em.
import { describe, expect, it } from 'vitest';
import { biggestFit, isLongTitle, titleEm } from '../titleFit';

describe('a long title', () => {
  it('is one over 28 characters, one word or many', () => {
    expect(isLongTitle('No Equipment 3 Day, easy now')).toBe(false);
    expect(isLongTitle('No Equipment 3 Day, easy legs')).toBe(true);
    expect(isLongTitle('Donaudampfschifffahrtskapitaen')).toBe(true);
  });
  it('takes the biggest half pixel size that fits, never over the start or under the floor', () => {
    expect(biggestFit(80, 18, (s) => s <= 41.7)).toBe(41.5);
    expect(biggestFit(80, 18, () => true)).toBe(80);
    expect(biggestFit(80, 18, (s) => s <= 18)).toBe(18);
    expect(biggestFit(12, 18, () => true)).toBe(18);
    expect(biggestFit(80, 18, () => false)).toBeNull();
  });
});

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
