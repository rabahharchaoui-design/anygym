// PLAN DECK1 (A): the usable candidate rule. Synthetic records prove each check holds a candidate back;
// the real file is checked once (every usable one really has its two photos on disk) and, with
// DECK_CANDIDATES_OUT=<file>, the report of every candidate (usable per pattern, held and why) is written.
import { existsSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import candidateFile from '../../../../data/catalog-candidates.json';
import catalogFile from '../../../../data/catalog.json';
import precheckFile from '../../../../data/candidate-precheck.json';
import { absEvidence } from '../absRule';
import { candidateVerdicts, deckCandidateIds, movementKey, usableByPattern, type CatalogMove, type UsableInput } from '../usable';
import type { CandidateFile, CandidateRecord } from '../types';
import { parsePrecheck } from '../fastReview';

const FILE = candidateFile as unknown as CandidateFile;
const CATALOG = (catalogFile as { exercises: CatalogMove[] }).exercises.map(({ id, name, equipment }) => ({ id, name, equipment }));
const PRE = parsePrecheck(precheckFile);
const CAREFUL = new Map(PRE.checkCarefully.map((id) => [id, PRE.notes[id] ?? '']));
const onDisk = (c: CandidateRecord) => c.images.webp.every((p) => existsSync(`public/${p}`)) && c.images.webp[0] === `exc/${c.id}/0.webp` && c.images.webp[1] === `exc/${c.id}/1.webp`;

const GOOD: CandidateRecord = {
  id: 'Dumbbell_Spider_Curl',
  name: 'Dumbbell Spider Curl',
  equipment: 'dumbbell',
  category: 'strength',
  level: 'beginner',
  force: 'pull',
  mechanic: 'isolation',
  pattern: 'biceps',
  ladder: true,
  styles: ['hypertrophy'],
  requires: [['dumbbells']],
  load: 'dumbbell_each',
  primaryMuscles: ['biceps'],
  secondaryMuscles: [],
  regions: { primary: ['biceps'], secondary: [] },
  muscleText: 'Biceps',
  instructions: ['Curl.'],
  images: { webp: ['exc/Dumbbell_Spider_Curl/0.webp', 'exc/Dumbbell_Spider_Curl/1.webp'], jpg: ['exc/Dumbbell_Spider_Curl/0.webp', 'exc/Dumbbell_Spider_Curl/1.webp'] },
  checks: {
    gear: { source: 'dumbbell', ours: 'dumbbells', agree: true, how: '' },
    muscles: { source: 'biceps', ours: 'Biceps', agree: true, how: "biceps works biceps; the source's primary biceps matches" },
    pattern: { source: 'strength, force pull, isolation', ours: 'biceps', agree: true, how: '' },
    photo: { confidence: 'contact-sheet', note: 'Both photos show the named move at thumbnail size.' },
  },
  confidence: 'high',
  status: 'candidate',
};
const input = (c: CandidateRecord, over: Partial<UsableInput> = {}): UsableInput => ({ candidates: [c], careful: new Map(), hasPhotos: () => true, catalog: [], ...over });
const verdict = (c: CandidateRecord, over: Partial<UsableInput> = {}) => candidateVerdicts(input(c, over))[0]!;
const reasons = (c: CandidateRecord, over: Partial<UsableInput> = {}) => {
  const v = verdict(c, over);
  return v.usable ? [] : v.reasons;
};

describe('DECK1 (A): a candidate is usable only when every automatic check agrees', () => {
  it('a candidate whose checks all agree is usable', () => expect(verdict(GOOD).usable).toBe(true));
  it('a pattern the source disagrees with is held (force, mechanic, category)', () => {
    expect(reasons({ ...GOOD, force: 'push' }).join()).toMatch(/source force: push/);
    expect(reasons({ ...GOOD, mechanic: 'compound' }).join()).toMatch(/is isolation/);
    expect(reasons({ ...GOOD, category: 'stretching' }).join()).toMatch(/stretching/);
    expect(reasons({ ...GOOD, pattern: 'mobility', ladder: false }).join()).toMatch(/no deck slot/);
  });
  it('gear or load set by hand is held', () => {
    expect(reasons({ ...GOOD, requires: [['dumbbells'], ['flat_bench', 'adjustable_bench']] }).join()).toMatch(/gear added by hand/);
    expect(reasons({ ...GOOD, requires: [['kettlebells']] }).join()).toMatch(/gear replaced by hand/);
    expect(reasons({ ...GOOD, equipment: 'machine' }).join()).toMatch(/gear named by hand/);
    expect(reasons({ ...GOOD, load: 'single' }).join()).toMatch(/load set by hand/);
    expect(reasons({ ...GOOD, load: 'unknown' }).join()).toMatch(/load unknown/);
    // A bench the name itself asks for is not a hand guess.
    expect(verdict({ ...GOOD, id: 'Incline_Dumbbell_Curl', name: 'Incline Dumbbell Curl', requires: [['dumbbells'], ['adjustable_bench']] }).usable).toBe(true);
  });
  it('muscles set or corrected by hand are held, and so is a move with no sure primary muscle', () => {
    expect(reasons({ ...GOOD, checks: { ...GOOD.checks, muscles: { ...GOOD.checks.muscles, how: 'corrected by hand: x' } } }).join()).toMatch(/muscles corrected by hand/);
    expect(reasons({ ...GOOD, muscleOverride: { shoulders: 'rear', why: 'set by hand in the curation after reading the instructions' } }).join()).toMatch(/shoulder part set by hand/);
    expect(verdict({ ...GOOD, muscleOverride: { shoulders: 'rear', why: 'a rear or reverse move works the rear delts' } }).usable).toBe(true);
    expect(reasons({ ...GOOD, regions: { primary: [], secondary: [] } }).join()).toMatch(/no sure primary/);
  });
  it('photos: missing, not looked at, a note, or unsure at the pre check: held', () => {
    expect(reasons(GOOD, { hasPhotos: () => false }).join()).toMatch(/photos are missing/);
    expect(reasons({ ...GOOD, checks: { ...GOOD.checks, photo: { confidence: 'not-viewed', note: '' } } }).join()).toMatch(/not looked at/);
    expect(reasons({ ...GOOD, checks: { ...GOOD.checks, photo: { confidence: 'contact-sheet', note: 'the photos show an EZ bar' } } }).join()).toMatch(/photo note/);
    expect(reasons(GOOD, { careful: new Map([[GOOD.id, 'arm goes forward']]) }).join()).toMatch(/pre check: arm goes forward/);
  });
  it('the same movement with the same implement as a catalog move is held; another implement is not', () => {
    expect(movementKey('Barbell Curls')).toBe(movementKey('Curl'));
    expect(reasons(GOOD, { catalog: [{ id: 'X', name: 'Spider Curl', equipment: 'dumbbell' }] }).join()).toMatch(/the same movement and implement as Spider Curl/);
    expect(verdict(GOOD, { catalog: [{ id: 'X', name: 'Spider Curl', equipment: 'barbell' }] }).usable).toBe(true);
  });
  it("the phone's own Review wins both ways", () => {
    const v = candidateVerdicts({ candidates: [GOOD, { ...GOOD, id: 'Held', force: 'push' }, { ...GOOD, id: 'Other' }], careful: new Map(), hasPhotos: () => true, catalog: [] });
    expect(deckCandidateIds(v, [])).toEqual(['Dumbbell_Spider_Curl', 'Other']);
    expect(deckCandidateIds(v, [{ id: 'Dumbbell_Spider_Curl', decision: 'wrong', at: 1 }, { id: 'Held', decision: 'approve', at: 1 }, { id: 'Other', decision: 'fix', reason: 'photo', at: 1 }])).toEqual(['Held']);
  });
});

describe('DECK1 (A): the real candidate file', () => {
  const verdicts = candidateVerdicts({ candidates: FILE.candidates, careful: CAREFUL, hasPhotos: onDisk, catalog: CATALOG });
  it('every candidate gets a verdict; every usable one has both of its own photos on disk', () => {
    expect(verdicts).toHaveLength(FILE.candidates.length);
    const byId = new Map(FILE.candidates.map((c) => [c.id, c]));
    for (const v of verdicts) if (v.usable) expect(onDisk(byId.get(v.id)!), v.id).toBe(true);
  });
  it('writes reports/deck1-candidates.md when asked', () => {
    const out = process.env.DECK_CANDIDATES_OUT;
    if (!out) return;
    const per = usableByPattern(verdicts);
    const held = verdicts.filter((v) => !v.usable);
    const reasonCount = new Map<string, number>();
    for (const v of held) if (!v.usable) for (const r of v.reasons) {
      const k = r.split(': ')[0]!;
      reasonCount.set(k, (reasonCount.get(k) ?? 0) + 1);
    }
    const lines = [
      '# DECK1: which candidate moves the decks offer without a phone approval',
      '',
      'Written by `DECK_CANDIDATES_OUT=reports/deck1-candidates.md npx vitest run src/lib/candidates/__tests__/usable-deck1.test.ts` from `src/lib/candidates/usable.ts` (candidateVerdicts).',
      'A candidate is usable only when every automatic check agrees (pattern against the source category, force and mechanic; gear and load exactly as the source and the name give them; muscles never set or corrected by hand, a sure primary region; both of its own photos in public/exc/<id>/, seen with no note and not on the pre check list; not the same movement and implement as a catalog move). A phone\'s own Review approvals and rejections still win both ways.',
      '',
      `Total ${verdicts.length}: usable ${verdicts.length - held.length}, held ${held.length}.`,
      '',
      '## Usable per pattern',
      '',
      '| Pattern | Usable |',
      '| --- | ---: |',
      ...Object.entries(per)
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([p, n]) => `| ${p} | ${n} |`),
      '',
      '## Top reasons a candidate is held (a candidate can have several)',
      '',
      '| Reason | Candidates |',
      '| --- | ---: |',
      ...[...reasonCount.entries()].sort((a, b) => b[1] - a[1]).map(([r, n]) => `| ${r} | ${n} |`),
      '',
      '## Every candidate',
      '',
      'Muscles: what the app says for it. Abs shown by: the words of its own name or steps that make a source "abdominals" sure (absEvidence).',
      '',
      '| Candidate | Pattern | Muscles | Abs shown by | Verdict |',
      '| --- | --- | --- | --- | --- |',
      ...verdicts.map((v, i) => {
        const c = FILE.candidates[i]!;
        const abs = c.primaryMuscles.includes('abdominals') ? (absEvidence(c) ?? 'nothing') : '';
        return `| ${v.id} | ${v.pattern} | ${c.muscleText || 'not sure'} | ${abs} | ${v.usable ? 'usable' : `held: ${v.reasons.join('; ')}`} |`;
      }),
      '',
    ];
    writeFileSync(out, lines.join('\n'));
  });
});
