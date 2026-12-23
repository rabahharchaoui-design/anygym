// Honesty fixes (Dec 24): a usable candidate never states a muscle from a source row with no steps to
// check it against (Side Jackknife said "Abs" for a side-lying obliques move), and a cable core move
// names no chest or triceps: the arms only hold the handle against the side pull (Pallof press).
import { describe, expect, it } from 'vitest';
import candidateFile from '../../../../data/catalog-candidates.json';
import catalogFile from '../../../../data/catalog.json';
import cueFile from '../../../../data/candidate-cues.json';
import { steadyOnly } from '../rules';
import { candidateVerdicts, type CatalogMove } from '../usable';
import type { CandidateFile, CandidateRecord, SourceExercise } from '../types';

const FILE = candidateFile as unknown as CandidateFile;
const catalog = (catalogFile as { exercises: CatalogMove[] }).exercises.map(({ id, name, equipment }) => ({ id, name, equipment }));
const verdicts = new Map(candidateVerdicts({ candidates: FILE.candidates, careful: new Map(), hasPhotos: () => true, catalog }).map((v) => [v.id, v]));
const by = new Map(FILE.candidates.map((c) => [c.id, c]));
const reasons = (id: string) => {
  const v = verdicts.get(id)!;
  return v.usable ? [] : v.reasons;
};
const src = (over: Partial<SourceExercise>): SourceExercise => ({ id: 'X', name: 'X', force: 'pull', level: 'beginner', mechanic: 'isolation', equipment: 'cable', primaryMuscles: ['abdominals'], secondaryMuscles: ['chest', 'shoulders', 'triceps'], instructions: ['a'], category: 'strength', images: [], ...over });

describe('no steps, no sure muscle', () => {
  it('a candidate whose source has no instructions is held, whatever else agrees', () => {
    const good = by.get('Pallof_Press_With_Rotation')!;
    const bare: CandidateRecord = { ...good, instructions: [] };
    const v = candidateVerdicts({ candidates: [bare], careful: new Map(), hasPhotos: () => true, catalog })[0]!;
    expect(v.usable).toBe(false);
    expect(v.usable ? '' : v.reasons.join()).toMatch(/no source instructions/);
  });
  it('Side Jackknife is held, and no usable candidate lacks instructions', () => {
    expect(reasons('Side_Jackknife').join()).toMatch(/no source instructions/);
    for (const c of FILE.candidates) if (verdicts.get(c.id)?.usable) expect(c.instructions.some((l) => l.trim()), c.id).toBe(true);
  });
  it('the cue file covers only usable candidates', () => {
    for (const id of Object.keys((cueFile as { exercises: Record<string, unknown> }).exercises)) expect(verdicts.get(id)?.usable, id).toBe(true);
  });
});

describe('a cable core move steadies with the arms', () => {
  it('leaves chest and triceps out of a cable core move, never of a press or a non-cable core move', () => {
    expect(steadyOnly(src({}), 'core')?.muscles).toEqual(['chest', 'triceps']);
    expect(steadyOnly(src({}), 'horizontal push')).toBeNull();
    expect(steadyOnly(src({ equipment: 'body only' }), 'core')).toBeNull();
    expect(steadyOnly(src({ secondaryMuscles: ['obliques'] }), 'core')).toBeNull();
  });
  it('both Pallof presses say Abs only, by the rule, with the shoulders left out as before', () => {
    for (const id of ['Pallof_Press', 'Pallof_Press_With_Rotation']) {
      const c = by.get(id)!;
      expect(c.muscleText, id).toBe('Abs');
      expect(c.secondaryMuscles, id).toEqual(['shoulders']);
      expect(c.regions.secondary, id).toEqual([]);
      expect(c.muscleOverride?.shoulders, id).toBe('leave out');
      expect(c.checks.muscles.how, id).toMatch(/chest and triceps left out/);
    }
    expect(verdicts.get('Pallof_Press_With_Rotation')?.usable).toBe(true);
  });
});
