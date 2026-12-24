// The curated why notes over the committed data (PLAN 3.5f): data/coach-facts.json, the only source
// of a card's why line and its two "more" sentences. src/lib/coachFacts.ts stays pure.
import file from '../../data/coach-facts.json';
import type { CoachFact, FactFile, MoveFacts } from '../lib/coachFacts';
import type { LoadKind } from '../lib/loadKinds';
import { requiresOf } from '../lib/swap';
import { loadKindsOf } from './loadKinds';
import { DECK_SWAP_DATA, SWAP_DATA, candidateLoadOf } from './patterns';

export const FACT_FILE = file as unknown as FactFile;
export const COACH_FACTS: readonly CoachFact[] = FACT_FILE.facts;
const BY_ID = new Map(COACH_FACTS.map((f) => [f.id, f]));
export const factById = (id: string | undefined): CoachFact | undefined => (id ? BY_ID.get(id) : undefined);

/**
 * Open bug Dec 15: what an "about" fact's gear guards read of a move: every gear its ladder or plan row
 * names (any alternative) and its ids (the workout id and the catalog id it is the same as). Null when
 * the move's gear is not known: then only facts true of the whole pattern fit.
 */
export function moveFactsOf(id: string): MoveFacts | null {
  const requires = requiresOf(DECK_SWAP_DATA, id);
  if (!requires) return null;
  return { gear: requires.flat(), ids: [...new Set([id, SWAP_DATA.sameAs(id)])], loaded: loadedOf(id) };
}

/** Load kinds that put an added weight in the hands or on the machine (never bodyweight, timed or a band). */
const ADDED: ReadonlySet<LoadKind> = new Set<LoadKind>(['barbell', 'dumbbell_each', 'single', 'stack', 'plate_machine']);

/**
 * Honesty Dec 25: whether a move carries an added weight for sure, for the facts marked `loaded`: its
 * ladder or deck candidate load (bodyweight, timed: no), else every load kind its catalog equipment
 * allows (a machine or cable: yes; body only: no; bands, other or not known: not sure, so no). A move
 * someone loads with a vest is still no here: its card then says only what is true either way.
 */
export function loadedOf(id: string): boolean {
  const ids = [...new Set([id, SWAP_DATA.sameAs(id)])];
  const sure = ids.map((x) => candidateLoadOf(x)).find((l) => l !== undefined && l !== 'unknown');
  if (sure) return ADDED.has(sure as LoadKind);
  return ids.some((x) => loadKindsOf(x).every((k) => ADDED.has(k)));
}
