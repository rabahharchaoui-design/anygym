// PLAN DECK1 (A): hands the gate the candidate moves the swap and curate decks offer on this phone:
// the ones every automatic check agrees on (lib/candidates/usable.ts) plus the ones approved here,
// minus the ones marked Wrong or Fix here. Loaded on demand when a deck opens (the candidate file and
// the pre check are their own chunks, never part of the startup download), and worked out again after
// every Review decision once loaded. A failed load leaves the decks as they were (no candidates).
import catalog from '../../data/catalog.json';
import { db as defaultDb, type AnyGymDB } from './schema';
import { isReviewRow, type CandidateReviewRow } from '../lib/candidates/review';
import type { CandidateVerdict, CatalogMove } from '../lib/candidates/usable';
import type { CandidateRecord } from '../lib/candidates/types';
import { loadCandidateFile, setDeckCandidates } from '../data/candidateGate';
import { loadPrecheck } from '../data/candidatePrecheck';

const CATALOG: readonly CatalogMove[] = (catalog as { exercises: CatalogMove[] }).exercises.map(({ id, name, equipment }) => ({ id, name, equipment }));

/** Its own two photos, where the build puts them (scripts/__tests__ and the usable test prove the files exist). */
const ownPhotos = (c: CandidateRecord) => c.images.webp[0] === `exc/${c.id}/0.webp` && c.images.webp[1] === `exc/${c.id}/1.webp`;

// The rule is its own download too, fetched with the candidate file (never part of the app start).
let rule: { verdicts: CandidateVerdict[]; ids: typeof import('../lib/candidates/usable').deckCandidateIds } | null = null;
let loading: Promise<number> | null = null;

/** The decks' candidates from this phone's decisions (after the first load; before it, nothing). */
export function refreshDeckCandidates(rows: readonly CandidateReviewRow[]): number {
  if (!rule) return 0;
  const ids = rule.ids(rule.verdicts, rows);
  setDeckCandidates(ids);
  return ids.length;
}

/** Loads the candidates once and hands the deck's set to the gate; resolves with how many the decks offer. */
export function loadDeckCandidates(db: AnyGymDB = defaultDb): Promise<number> {
  loading ??= (async () => {
    const [file, precheck, rows, usable] = await Promise.all([loadCandidateFile(), loadPrecheck(), db.candidateReviews.toArray(), import('../lib/candidates/usable')]);
    const careful = new Map(precheck.checkCarefully.map((id) => [id, precheck.notes[id] ?? '']));
    rule = { verdicts: usable.candidateVerdicts({ candidates: file.candidates, careful, hasPhotos: ownPhotos, catalog: CATALOG }), ids: usable.deckCandidateIds };
    return refreshDeckCandidates(rows.filter(isReviewRow));
  })().catch((e: unknown) => {
    loading = null;
    throw e;
  });
  return loading;
}
