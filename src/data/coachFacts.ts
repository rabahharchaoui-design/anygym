// The curated why notes over the committed data (PLAN 3.5f): data/coach-facts.json, the only source
// of a card's why line and its two "more" sentences. src/lib/coachFacts.ts stays pure.
import file from '../../data/coach-facts.json';
import type { CoachFact, FactFile, MoveFacts } from '../lib/coachFacts';
import { requiresOf } from '../lib/swap';
import { SWAP_DATA } from './patterns';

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
  const requires = requiresOf(SWAP_DATA, id);
  if (!requires) return null;
  return { gear: requires.flat(), ids: [...new Set([id, SWAP_DATA.sameAs(id)])] };
}
