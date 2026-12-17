import { describe, expect, it } from 'vitest';
import type { ExerciseInfo } from '../exerciseInfo';
import { howToBucket, muscleTag, startEnd, sureParts } from '../howTo';
import type { MuscleMapData } from '../muscles';

const muscles: MuscleMapData = {
  primary: [{ muscle: 'quadriceps', label: 'quads', regions: ['quadriceps'] }],
  secondary: [{ muscle: 'glutes', label: 'glutes', regions: ['gluteal'] }],
  shading: {},
  text: 'Quads · Glutes',
};
const base: ExerciseInfo = { match: 'exact', demo: { webp: ['ex/a/0.webp', 'ex/a/1.webp'], jpg: ['ex/a/0.jpg', 'ex/a/1.jpg'] }, muscles, cues: ['One', 'Two', 'Three', 'Four'], variantNote: null, watchOut: null, goodFor: null };

describe('PLAN HT1: how to buckets', () => {
  it('a sure demo is the animation bucket, with at most 3 cues', () => {
    expect(howToBucket(base)).toBe('animation');
    expect(sureParts(base).tips).toEqual(['One', 'Two', 'Three']);
  });

  it('no demo but sure cues or muscles is words only', () => {
    expect(howToBucket({ ...base, demo: null })).toBe('words');
    expect(howToBucket({ ...base, demo: null, cues: [] })).toBe('words');
  });

  it('a plan row with no sure match never shows its own note as a cue: nothing', () => {
    const none: ExerciseInfo = { match: 'none', demo: null, muscles: null, cues: ['Plan note'], variantNote: null, watchOut: null, goodFor: null };
    expect(sureParts(none).tips).toEqual([]);
    expect(howToBucket(none)).toBe('nothing');
    expect(howToBucket({ ...none, match: 'unknown', cues: [] })).toBe('nothing');
  });

  it('a variant note counts as something sure and comes first', () => {
    const v: ExerciseInfo = { ...base, match: 'variant', demo: null, muscles: null, cues: [], variantNote: 'Feet wider' };
    expect(sureParts(v).note).toBe('Feet wider');
    expect(howToBucket(v)).toBe('words');
  });

  it('the muscle tag is the info page muscle line', () => {
    expect(muscleTag(base)).toBe('Quads · Glutes');
    expect(muscleTag({ ...base, muscles: { ...muscles, text: '' } })).toBe('Quads · Glutes');
    expect(muscleTag({ ...base, muscles: null })).toBeNull();
  });

  it('a 4 frame sequence loops only its start and end frames', () => {
    const seq = { webp: ['s/0.webp', 's/1.webp', 's/2.webp', 's/3.webp'], jpg: ['s/0.jpg', 's/1.jpg', 's/2.jpg', 's/3.jpg'] } as unknown as NonNullable<ExerciseInfo['demo']>;
    expect(startEnd(seq)).toEqual({ webp: ['s/0.webp', 's/3.webp'], jpg: ['s/0.jpg', 's/3.jpg'] });
    const pair = base.demo!;
    expect(startEnd(pair)).toBe(pair);
  });
});
