// PLAN YOU1: the giant title's fit for names: the longest word decides, wide scripts count a full em.
import { describe, expect, it } from 'vitest';
import { titleEm, titleLineEm } from '../titleFit';

describe('titleLineEm', () => {
  it('a short title is sized by its longest word, as ever', () => {
    for (const t of ['Plan', 'Beginner Full Body 3 Day', 'Six Week Volume Builder', 'Full body A']) expect(titleLineEm(t)).toBe(titleEm(t));
  });
  it('a long one by the narrowest line that holds it in two', () => {
    const t = 'No Equipment 3 Day, easy on knees and wrists';
    expect(titleLineEm(t)).toBeGreaterThan(titleEm(t));
    expect(titleLineEm(t)).toBeLessThan(t.length * 0.45);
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
