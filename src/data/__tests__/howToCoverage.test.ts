// PLAN HT1 / HOW1 triple check: walks every exercise id a workout can open and fails when one would show
// an empty How to without a recorded reason; keeps reports/howto-coverage.md current.
// Rewrite the report: npm run howto-coverage
import { readFileSync, writeFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadCues } from '../cues';
import catalog from '../../../data/catalog.json';
import candidateFile from '../../../data/catalog-candidates.json';
import hidden from '../demoHidden.json';
import credits from '../demoCredits.json';
import { HOW_TO_MATCHES, howToInfo, infoForExercise } from '../exerciseInfo';
import { EXERCISE_MAP } from '../muscles';
import { howToBucket, sureParts } from '../../lib/howTo';
import { coverageProblems, coverageReport, type CoverageRow } from '../../lib/howToCoverage';
import { isKnownCandidate, setDeckCandidates } from '../candidateGate';
import { setUsableCandidates } from '../../lib/__tests__/deckCandidatesFixture';

const REPORT = 'reports/howto-coverage.md';
const CATALOG = (catalog as { source: { repo: string; license: string }; exercises: { id: string; name: string }[] });
const LICENSE = `${CATALOG.source.repo}, ${CATALOG.source.license}`;
const HIDDEN = new Set((hidden as { hidden: string[] }).hidden);
// PLAN D1: replaced demo pictures name their own source; the cues stay free-exercise-db's.
const CREDITS = credits.credits as Record<string, { author: string; license: string }>;
const sourceOf = (catalogId: string) => {
  const c = CREDITS[catalogId];
  return c ? `photos: ${c.author}, ${c.license}; cues: ${LICENSE}` : LICENSE;
};
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
const NAMED = [...CATALOG.exercises.map((e) => e.name), ...(candidateFile as { candidates: { name: string }[] }).candidates.map((c) => c.name)];

/** Same-name moves for G to check by hand: every word of the plan's name in the other name. */
function sameName(name: string): string[] {
  const want = words(name);
  return [...new Set(NAMED.filter((n) => { const have = new Set(words(n)); return want.every((w) => have.has(w)); }))].sort((a, b) => a.length - b.length).slice(0, 3);
}

function rows(): CoverageRow[] {
  const out: CoverageRow[] = [];
  for (const e of EXERCISE_MAP) {
    const info = howToInfo(e.planId);
    const bucket = howToBucket(info);
    const matched = HOW_TO_MATCHES.get(e.planId);
    const catalogId = matched ? matched.catalogId : e.match === 'none' ? null : e.catalogId;
    out.push({
      id: e.planId,
      name: e.name,
      bucket,
      cues: sureParts(info).tips.length,
      demo: info.demo ? 'shown' : catalogId && HIDDEN.has(catalogId) ? 'hidden by review' : 'no sure match',
      fallback: e.match === 'none' && !matched ? (e.reason ?? 'No sure catalog match.') : null,
      match: matched ? `${matched.catalogId}: ${matched.reason}` : null,
      source: catalogId ? `${catalogId} (${sourceOf(catalogId)})` : 'none (no sure match)',
      candidates: bucket === 'nothing' ? sameName(e.name) : [],
    });
  }
  for (const c of CATALOG.exercises) {
    const info = infoForExercise(c.id);
    out.push({
      id: c.id,
      name: c.name,
      bucket: howToBucket(info),
      cues: sureParts(info).tips.length,
      demo: info.demo ? 'shown' : HIDDEN.has(c.id) ? 'hidden by review' : 'no sure match',
      fallback: null,
      match: null,
      source: sourceOf(c.id),
      candidates: [],
    });
  }
  // PLAN DECK1: the candidate moves the decks offer (every automatic check agrees) open in a workout too.
  for (const c of (candidateFile as { candidates: { id: string; name: string }[] }).candidates) {
    if (!isKnownCandidate(c.id)) continue;
    const info = infoForExercise(c.id);
    out.push({
      id: c.id,
      name: c.name,
      bucket: howToBucket(info),
      cues: sureParts(info).tips.length,
      demo: info.demo ? 'shown' : 'no sure match',
      fallback: null,
      match: null,
      source: `${LICENSE} (candidate move offered by the decks)`,
      candidates: [],
    });
  }
  return out;
}

describe('PLAN HT1: every exercise has a How to', () => {
  let all: CoverageRow[] = [];
  beforeAll(async () => {
    await Promise.all([loadCues(), setUsableCandidates()]);
    all = rows();
  });
  afterAll(() => setDeckCandidates([]));
  it('a hand checked match shows its catalog cues, and a hidden demo stays hidden', () => {
    expect(HOW_TO_MATCHES.size).toBeGreaterThan(0);
    for (const [planId, m] of HOW_TO_MATCHES) {
      const info = howToInfo(planId);
      expect(sureParts(info).tips.length).toBeGreaterThan(0);
      if (HIDDEN.has(m.catalogId)) expect(info.demo).toBeNull();
    }
  });
  it('no exercise shows an empty How to without a recorded reason', () => {
    expect(coverageProblems(all)).toEqual([]);
  });
  it('a demo G hid stays hidden', () => {
    for (const r of all) if (HIDDEN.has(r.id)) expect(r.demo).not.toBe('shown');
  });
  it('reports/howto-coverage.md is current', () => {
    const text = coverageReport(all);
    if (process.env.HOWTO_WRITE === '1') writeFileSync(REPORT, text);
    expect(readFileSync(REPORT, 'utf8')).toBe(text);
  });
});
