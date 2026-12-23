// Honesty fix (Dec 23): a move that raises the arm both to the side and to the front has no sure
// shoulder part. shoulderRule says nothing, the builder keeps the move with no shoulder part named, and
// usable.ts holds it out of the decks until a person sets the part. Plain side and front raises keep
// their parts (SPEC 4.5).
import { describe, expect, it } from 'vitest';
import candidateFile from '../../../../data/catalog-candidates.json';
import catalogFile from '../../../../data/catalog.json';
import { SHOULDER_NOT_SURE, shoulderRule, sideAndFront } from '../rules';
import { candidateVerdicts, type CatalogMove } from '../usable';
import { candidateMuscles } from '../view';
import type { CandidateFile, SourceExercise } from '../types';

const FILE = candidateFile as unknown as CandidateFile;
const src = (id: string, instructions: string[] = ['Raise the weights.']): SourceExercise => ({
  id,
  name: id.replace(/_/g, ' '),
  force: 'push',
  level: 'beginner',
  mechanic: 'isolation',
  equipment: 'dumbbell',
  primaryMuscles: ['shoulders'],
  secondaryMuscles: ['traps'],
  instructions,
  category: 'strength',
  images: ['a/0.jpg', 'a/1.jpg'],
});

describe('shoulderRule: a side and front raise in one move has no sure part', () => {
  it('"Side Laterals to Front Raise" returns null', () => {
    expect(shoulderRule(src('Side_Laterals_to_Front_Raise'), 'lateral delt')).toBeNull();
  });
  it('plain "Side Lateral Raise" is still the side delts', () => {
    expect(shoulderRule(src('Side_Lateral_Raise', ['Raise the dumbbells out to your sides to shoulder height.']), 'lateral delt')?.part).toBe('side');
  });
  it('plain "Front Raise" is still the front delts', () => {
    expect(shoulderRule(src('Front_Raise', ['Raise the weights directly in front of you to shoulder height.']), 'lateral delt')?.part).toBe('front');
  });
  it('a lateral name whose steps also raise in front, or a raise whose steps go front and side, returns null', () => {
    expect(shoulderRule(src('Lateral_Thing', ['Raise the weights directly in front of you to shoulder height.']), 'lateral delt')).toBeNull();
    expect(shoulderRule(src('Alternating_Deltoid_Raise', ['Raise the weights directly in front of you.', 'Alternate to the front and side.']), 'lateral delt')).toBeNull();
    // An arm only held in front at the start is not a front raise.
    expect(sideAndFront('one arm incline lateral raise', ['Hold a dumbbell, keeping it extended in front of you parallel to the floor.'])).toBe(false);
  });
});

describe('shoulderRule: rotation means turning the upper arm, never a torso twist', () => {
  it('"External Rotation" is the rotator cuff; "Pallof Press With Rotation" (a core move) only steadies the shoulders', () => {
    expect(shoulderRule(src('External_Rotation_with_Band'), 'accessory')?.part).toBe('rotator cuff');
    expect(shoulderRule(src('Cable_Internal_Rotation'), 'accessory')?.part).toBe('rotator cuff');
    expect(shoulderRule(src('Pallof_Press_With_Rotation'), 'core')?.part).toBe('leave out');
  });
});

describe('the real candidate file', () => {
  const by = new Map(FILE.candidates.map((c) => [c.id, c]));
  const catalog = (catalogFile as { exercises: CatalogMove[] }).exercises.map(({ id, name, equipment }) => ({ id, name, equipment }));
  const verdicts = new Map(candidateVerdicts({ candidates: FILE.candidates, careful: new Map(), hasPhotos: () => true, catalog }).map((v) => [v.id, v]));

  it('Side Laterals to Front Raise names no shoulder part and is held, not usable', () => {
    const c = by.get('Side_Laterals_to_Front_Raise')!;
    expect(c.muscleOverride).toEqual({ shoulders: 'leave out', why: SHOULDER_NOT_SURE });
    expect(c.muscleText).not.toMatch(/delts/i);
    expect(candidateMuscles(c)).toBeNull(); // the honest empty state: "Not sure", no map
    const v = verdicts.get(c.id)!;
    expect(v.usable).toBe(false);
    expect(v.usable ? '' : v.reasons.join()).toMatch(/shoulder part not sure/);
  });

  it('Pallof Press With Rotation names no rotator cuff', () => {
    expect(by.get('Pallof_Press_With_Rotation')?.muscleText).not.toMatch(/rotator cuff/i);
  });

  it('no usable candidate names both a side and a front raise', () => {
    for (const c of FILE.candidates) {
      if (!verdicts.get(c.id)?.usable) continue;
      expect(sideAndFront(c.id.replace(/_/g, ' ').toLowerCase(), c.instructions), c.id).toBe(false);
    }
  });
});
