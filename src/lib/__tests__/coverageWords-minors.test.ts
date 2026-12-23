// Weekly minors 4: the Quick builder's coverage map in words for VoiceOver.
import { describe, expect, it } from 'vitest';
import { coverageWords, mergeMuscleMaps, type MuscleMapData, type MuscleTarget } from '../muscles';

const t = (label: string, regions: string[]): MuscleTarget => ({ muscle: label, label, regions: regions as MuscleTarget['regions'] });
const map = (primary: MuscleTarget[], secondary: MuscleTarget[]): MuscleMapData => {
  const shading: MuscleMapData['shading'] = {};
  for (const s of secondary) for (const r of s.regions) shading[r] = 'secondary';
  for (const p of primary) for (const r of p.regions) shading[r] = 'primary';
  return { primary, secondary, shading, text: '' };
};

describe('coverageWords', () => {
  it('names the primary muscles, then the secondary ones the drawing lights faintly', () => {
    const merged = mergeMuscleMaps([map([t('chest', ['chest'])], [t('triceps', ['triceps'])]), map([t('quads', ['quads'])], [])]);
    expect(coverageWords(merged)).toBe('Muscles covered. Primary: Chest, quads. Secondary: Triceps.');
  });

  it('leaves out Secondary when nothing is lit faintly', () => {
    expect(coverageWords(map([t('lats', ['lats'])], []))).toBe('Muscles covered. Primary: Lats.');
  });

  it('says nothing when no muscle is sure (the map draws nothing)', () => {
    expect(coverageWords(null)).toBeNull();
    expect(coverageWords(mergeMuscleMaps([null, undefined]))).toBeNull();
    expect(coverageWords({ primary: [], secondary: [], shading: {}, text: '' })).toBeNull();
  });
});
