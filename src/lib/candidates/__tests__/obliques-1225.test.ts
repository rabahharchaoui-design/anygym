// Honesty fix (Dec 25): when a candidate's own name or steps say the obliques ("the main emphasis is on
// your obliques"), the source's "abdominals" is not a sure abs label: the move is held until a person
// sets the primary to obliques, and no cue says "Builds the abs" for it.
import { describe, expect, it } from 'vitest';
import candidateFile from '../../../../data/catalog-candidates.json';
import catalogFile from '../../../../data/catalog.json';
import cueFile from '../../../../data/candidate-cues.json';
import { candidateVerdicts, type CatalogMove } from '../usable';
import type { CandidateFile, CandidateRecord } from '../types';

const FILE = candidateFile as unknown as CandidateFile;
const catalog = (catalogFile as { exercises: CatalogMove[] }).exercises.map(({ id, name, equipment }) => ({ id, name, equipment }));
const verdicts = new Map(candidateVerdicts({ candidates: FILE.candidates, careful: new Map(), hasPhotos: () => true, catalog }).map((v) => [v.id, v]));
const by = new Map(FILE.candidates.map((c) => [c.id, c]));
const reasons = (id: string) => {
  const v = verdicts.get(id)!;
  return v.usable ? [] : v.reasons;
};
const HELD = ['Oblique_Crunches_-_On_The_Floor', 'Oblique_Crunches', 'Kneeling_Cable_Crunch_With_Alternating_Oblique_Twists'];

describe('obliques named by the source are never labelled abs', () => {
  it('the three moves whose name or steps say obliques are held, with the reason', () => {
    for (const id of HELD) expect(reasons(id).join(), id).toMatch(/obliques named/);
  });
  it('a synthetic move: obliques in a step holds it; obliques listed as primary does not', () => {
    const base = by.get('Cross-Body_Crunch')!;
    const said: CandidateRecord = { ...base, instructions: [...base.instructions, 'The main emphasis is on your obliques.'] };
    const listed: CandidateRecord = { ...said, primaryMuscles: ['obliques'] };
    const [a, b] = candidateVerdicts({ candidates: [said, listed], careful: new Map(), hasPhotos: () => true, catalog });
    expect(a!.usable ? '' : a!.reasons.join()).toMatch(/obliques named/);
    expect(b!.usable ? '' : b!.reasons.join()).not.toMatch(/obliques named/);
  });
  it('no usable candidate says obliques without listing them, and no held one keeps a cue', () => {
    const cues = (cueFile as { exercises: Record<string, unknown> }).exercises;
    for (const c of FILE.candidates) {
      if (!verdicts.get(c.id)?.usable) {
        expect(cues[c.id], c.id).toBeUndefined();
        continue;
      }
      if (!c.primaryMuscles.includes('obliques')) expect(`${c.name} ${c.instructions.join(' ')}`, c.id).not.toMatch(/\bobliques?\b/i);
    }
  });
});
