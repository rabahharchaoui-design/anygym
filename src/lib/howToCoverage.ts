// PLAN HT1 / HOW1 triple check: every exercise a workout can open has a How to: a demo, cues, or the
// honest line on purpose (a plan row the exercise map marked match none, with its reason). Pure: the
// rows in, the problems and the reports/howto-coverage.md text out (src/data/__tests__/howToCoverage).
import type { HowToBucket } from './howTo';

export interface CoverageRow {
  id: string;
  name: string;
  bucket: HowToBucket;
  /** Numbered cues the section shows (0 to 3). */
  cues: number;
  /** Why there is no demo: G hid it in his review, no sure catalog match, or none (a demo shows). */
  demo: 'shown' | 'hidden by review' | 'no sure match';
  /** The exercise map's reason for match none: the honest line is on purpose. */
  fallback: string | null;
  /** A hand checked same movement match (data/howto-matches.json) and why it was accepted. */
  match: string | null;
  /** Where the photos and cues come from, and their license. */
  source: string;
  /** Same-name moves in the catalog or the candidates, for G to check by hand (never shipped from here). */
  candidates: string[];
}

/** Every row that would show an empty How to without a reason on record. Empty means all covered. */
export function coverageProblems(rows: readonly CoverageRow[]): string[] {
  const out: string[] = [];
  for (const r of rows) {
    if (r.bucket === 'nothing' && !r.fallback) out.push(`${r.id}: no demo, no cues and no recorded reason`);
    if (r.bucket === 'animation' && r.demo !== 'shown') out.push(`${r.id}: animation without a shown demo`);
    if (r.cues > 3) out.push(`${r.id}: ${r.cues} cues (at most 3)`);
  }
  return out;
}

const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : '0%');
const cell = (s: string) => s.replace(/\|/g, '/');

export function coverageReport(rows: readonly CoverageRow[]): string {
  const n = rows.length;
  const demo = rows.filter((r) => r.demo === 'shown').length;
  const cued = rows.filter((r) => r.cues > 0).length;
  const count = (b: HowToBucket) => rows.filter((r) => r.bucket === b).length;
  const animCues = rows.filter((r) => r.bucket === 'animation' && r.cues > 0).length;
  const lines = [
    '# How to coverage (PLAN HT1 / HOW1)',
    '',
    'Written by `npm run howto-coverage` (src/data/__tests__/howToCoverage.test.ts checks it is current). Every exercise id a workout can open: every plan exercise in data/exercise-map.json and every catalog exercise in data/catalog.json, and (PLAN DECK1) every candidate move the swap and curate decks offer.',
    '',
    `- Exercises: ${n}`,
    `- With a How to section that is not empty (demo, cues or muscles): ${n - count('nothing')} (${pct(n - count('nothing'), n)})`,
    `- Honest line on purpose (no sure demo, cues or muscles; the map says why): ${count('nothing')}`,
    `- Demo coverage: ${demo} of ${n} (${pct(demo, n)})`,
    `- Cue coverage: ${cued} of ${n} (${pct(cued, n)})`,
    `- Buckets: demo and cues ${animCues}, demo without cues ${count('animation') - animCues}, words only (cues or muscles, no demo) ${count('words')}, nothing sure ${count('nothing')}`,
    '',
    '## Missing',
    '',
    '### Demo shown, no cues yet (cues to write from the source instructions)',
    '',
    ...listOr(rows.filter((r) => r.bucket === 'animation' && r.cues === 0).map((r) => `- ${r.id} (${r.name})`)),
    '',
    '### No demo (G hid it, or no sure match)',
    '',
    ...listOr(rows.filter((r) => r.demo !== 'shown').map((r) => `- ${r.id} (${r.name}): ${r.demo}${r.cues ? `, ${r.cues} cues` : ', no cues'}`)),
    '',
    '### Accepted same movement matches for match none plan rows (data/howto-matches.json)',
    '',
    ...listOr(rows.filter((r) => r.match).map((r) => `- ${r.id} (${r.name}) uses ${r.match}`)),
    '',
    '### Honest line only, with same-name moves for G to check (not shipped)',
    '',
    ...listOr(rows.filter((r) => r.bucket === 'nothing').map((r) => `- ${r.id} (${r.name}): ${(r.fallback ?? '').replace(/\.$/, '')}${r.candidates.length ? `. To check: ${r.candidates.join(', ')}` : ''}`)),
    '',
    '## Every exercise',
    '',
    '| id | bucket | demo | cues | source and license |',
    '| --- | --- | --- | --- | --- |',
    ...rows.map((r) => `| ${cell(r.id)} | ${r.bucket} | ${r.demo} | ${r.cues} | ${cell(r.source)} |`),
    '',
  ];
  return lines.join('\n');
}

const listOr = (items: string[]) => (items.length ? items : ['- none']);
