// The muscle lists the source got wrong, corrected in data/muscle-overrides.json against each move's
// own steps, read through the same lookups the sheets, the lists and the set counts use.
import { describe, expect, it } from 'vitest';
import { infoForCatalog, infoForExercise } from '../exerciseInfo';
import { focusFacts } from '../focus';
import { exercisesForMuscle } from '../muscleExercises';
import { profileFor } from '../order';
import { SWAP_DATA } from '../patterns';
import { workoutIdOf } from '../../lib/swap';

const shown = (id: string) => {
  const m = infoForExercise(id).muscles!;
  return { primary: m.primary.map((t) => t.label), secondary: m.secondary.map((t) => t.label), shading: m.shading, text: m.text };
};

describe('corrected muscle labels', () => {
  it('Split Squats: a jumping lunge, quads first and the hamstrings help', () => {
    expect(shown('Split_Squats')).toEqual({
      primary: ['quads'],
      secondary: ['calves', 'glutes', 'hamstrings'],
      shading: { quadriceps: 'primary', calves: 'secondary', gluteal: 'secondary', hamstring: 'secondary' },
      text: 'Quads · Calves, glutes, hamstrings',
    });
  });
  it('Back Flyes with bands: straight arms, so no triceps', () => {
    expect(shown('Back_Flyes_-_With_Bands')).toEqual({
      primary: ['rear delts'],
      secondary: ['mid back'],
      shading: { 'back-deltoids': 'primary', 'upper-back': 'secondary' },
      text: 'Rear delts · Mid back',
    });
  });
  it.each(['dumbbell-single-arm-overhead-tricep-extension', 'Standing_One-Arm_Dumbbell_Triceps_Extension', 'Lying_Dumbbell_Tricep_Extension'])('%s: only the forearm moves, so triceps alone', (id) => {
    expect(shown(id)).toEqual({ primary: ['triceps'], secondary: [], shading: { triceps: 'primary' }, text: 'Triceps' });
  });
  it('every move on the lunge ladder has the same main muscle', () => {
    const ids = SWAP_DATA.patterns.lunge.candidates.map(workoutIdOf);
    expect(ids).toContain('Split_Squats');
    for (const id of ids) expect(shown(id).primary, id).toEqual(['quads']);
  });
  it('Split Squats is listed under quads, not hamstrings, and its sets count as quads', () => {
    const listed = (region: 'quadriceps' | 'hamstring') => exercisesForMuscle(region).map((e) => e.id);
    expect(listed('quadriceps')).toContain('Split_Squats');
    expect(listed('hamstring')).not.toContain('Split_Squats');
    expect(focusFacts('Split_Squats', profileFor('Split_Squats'))).toMatchObject({ muscles: ['quads'], picks: ['legs', 'quads'] });
  });
  it('the correction changes the muscles only: the steps and the held demo stay', () => {
    expect(infoForCatalog('Split_Squats').demo).toBeNull();
  });
});
