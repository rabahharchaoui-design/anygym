// PLAN YOU1: the giant title's fit for names: the longest word decides, wide scripts count a full em.
import { describe, expect, it } from 'vitest';
import { titleEm, titleLineEm, titleVars } from '../titleFit';

describe('titleLineEm', () => {
  it('a short title is sized by its longest word, as ever', () => {
    for (const t of ['Plan', 'Beginner Full Body 3 Day', 'Six Week Volume Builder', 'Full body A']) expect(titleLineEm(t)).toBe(titleEm(t));
  });
  it('each letter from 29 to 32 is a small step, never a jump, and only a long title has a floor', () => {
    const names = ['No Equipment 3 Day, easy now', 'No Equipment 3 Day, easy legs', 'No Equipment 3 Day, easy on me', 'No Equipment 3 Day, easy on hip', 'No Equipment 3 Day, easy on neck'];
    expect(names.map((n) => n.length)).toEqual([28, 29, 30, 31, 32]);
    // The size on a 353 px line (iPhone 15), at most the biggest a giant title gets there.
    const sizes = names.map((n) => Math.min(88, 353 / titleLineEm(n)));
    sizes.slice(1).forEach((s, i) => { expect(s).toBeLessThan(sizes[i]!); expect(s / sizes[i]!).toBeGreaterThan(0.75); });
    expect(titleVars(names[0]!)).toEqual({ '--title-em': titleEm(names[0]!).toFixed(3) });
    expect(titleVars(names[1]!)['--title-min']).toBe('var(--text-mono-body)');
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
