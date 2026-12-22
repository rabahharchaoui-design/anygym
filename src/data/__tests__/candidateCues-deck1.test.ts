// PLAN DECK1: the candidate cues (data/candidate-cues.json) follow the catalog cues' rules (PLAN HOW1):
// the same validator against each candidate's own source instructions, only usable candidates, and
// they reach a candidate's How to once the decks know it.
import { afterEach, describe, expect, it } from 'vitest';
import candidateCues from '../../../data/candidate-cues.json';
import candidateFile from '../../../data/catalog-candidates.json';
import catalogFile from '../../../data/catalog.json';
import precheckFile from '../../../data/candidate-precheck.json';
import { validateCues, type CatalogImages, type CueFile } from '../../lib/exerciseInfo';
import { candidateVerdicts, type CatalogMove } from '../../lib/candidates/usable';
import { parsePrecheck } from '../../lib/candidates/fastReview';
import type { CandidateFile } from '../../lib/candidates/types';
import { loadCues } from '../cues';
import { infoForExercise } from '../exerciseInfo';
import { setDeckCandidates, loadCandidateFile } from '../candidateGate';

const FILE = candidateFile as unknown as CandidateFile;
const CUES = candidateCues as CueFile;
const BY_ID = new Map<string, CatalogImages>(FILE.candidates.map((c) => [c.id, c as unknown as CatalogImages]));
const pre = parsePrecheck(precheckFile);
const catalog = (catalogFile as { exercises: CatalogMove[] }).exercises.map(({ id, name, equipment }) => ({ id, name, equipment }));
const USABLE = new Set(candidateVerdicts({ candidates: FILE.candidates, careful: new Map(pre.checkCarefully.map((id) => [id, pre.notes[id] ?? ''])), hasPhotos: () => true, catalog }).filter((v) => v.usable).map((v) => v.id));

afterEach(() => setDeckCandidates([]));

describe('DECK1: candidate cues', () => {
  it('pass the catalog cue validator against each candidate\'s own instructions', () => {
    expect(validateCues(CUES, [], BY_ID)).toEqual([]);
  });
  it('are only for usable candidates, and every usable candidate with source instructions has them', () => {
    for (const id of Object.keys(CUES.exercises)) expect(USABLE.has(id), id).toBe(true);
    for (const id of USABLE) if (BY_ID.get(id)!.instructions.length) expect(CUES.exercises[id], id).toBeDefined();
  });
  it("show in a usable candidate's How to once the decks know it", async () => {
    await Promise.all([loadCues(), loadCandidateFile()]);
    const id = Object.keys(CUES.exercises)[0]!;
    expect(infoForExercise(id).cues).toEqual([]);
    setDeckCandidates([id]);
    expect(infoForExercise(id).cues).toEqual(CUES.exercises[id]!.cues.map((c) => c.text));
  });
});
