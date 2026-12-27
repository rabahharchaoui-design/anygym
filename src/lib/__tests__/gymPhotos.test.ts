import { describe, expect, it } from 'vitest';
import { framesFirst, gymExerciseIds } from '../gymPhotos';
import { PATTERNS, type Pattern, type PatternLadder, type SwapData } from '../swap';
import type { DemoImages } from '../exerciseInfo';

const NONE = { equipment: [], dumbbellRange: null };
const RACK = { equipment: ['barbell_rack' as const], dumbbellRange: null };
const patterns = Object.fromEntries(PATTERNS.map((p) => [p, { candidates: [] }])) as unknown as Record<Pattern, PatternLadder>;
patterns.squat = { candidates: [{ id: 'S1', planId: 'squat', requires: [['barbell_rack']] }, { id: 'S2', requires: [] }] };
patterns.core = { candidates: [{ id: 'C1', requires: [] }] };
const data: SwapData = {
  patterns,
  planExercises: { squat: { pattern: 'squat', requires: [['barbell_rack']] }, jog: { pattern: null, requires: [] }, odd: { pattern: null, requires: null }, clean: { pattern: null, requires: [['barbell_rack']] } },
  sameAs: (id) => id,
};
const demo = (id: string, n = 2): DemoImages => {
  const list = (ext: string) => Array.from({ length: n }, (_, i) => `ex/${id}/${i}.${ext}`) as [string, string];
  return { webp: list('webp'), jpg: list('jpg') };
};

describe('gymExerciseIds', () => {
  it('lists the best move of each ladder first, only what the gym can do, then the rest', () => {
    expect(gymExerciseIds(data, RACK)).toEqual(['squat', 'C1', 'S2', 'jog', 'odd', 'clean']);
  });
  it('another gym has another list; gear not known for sure stays in', () => {
    expect(gymExerciseIds(data, NONE)).toEqual(['S2', 'C1', 'jog', 'odd']);
  });
});

describe('framesFirst', () => {
  it('gives every first frame before any second, each once, only sure demos', () => {
    const of = (id: string) => (id === 'x' ? null : demo(id === 'a2' ? 'a' : id, id === 'b' ? 3 : 2));
    expect(framesFirst(['a', 'x', 'b', 'a2'], of)).toEqual(['ex/a/0.webp', 'ex/b/0.webp', 'ex/a/1.webp', 'ex/b/1.webp', 'ex/b/2.webp']);
  });
});
