// The movement pattern ladders over the committed data (PLAN 3.4, SPEC 7.2).
import file from '../../data/patterns.json';
import { PATTERNS, candidateFacts, type Candidate, type PatternFile, type PatternLadder, type Pattern, type SwapData } from '../lib/swap';
import { pickerId } from '../lib/picker';
import type { BarId } from '../db/types';
import type { ExerciseLoadType } from '../lib/loadTypeRule';
import { EXERCISE_MAP } from './muscles';
import { approvedLadder, approvedVersion, deckCandidatesVersion, deckLadder, knownCandidate } from './candidateGate';

export const PATTERN_FILE = file as unknown as PatternFile;

// One key per exercise: a plan id, its picker aliases and the catalog id it maps to, is (`is` in the data) or is linked with.
const KEY = new Map<string, string>();
for (const e of EXERCISE_MAP) if (e.catalogId && e.match !== 'none') KEY.set(e.planId, e.catalogId);
for (const [id, row] of Object.entries(PATTERN_FILE.planExercises)) if (row.is) KEY.set(id, row.is);
for (const ladder of Object.values(PATTERN_FILE.patterns)) {
  for (const c of ladder.candidates as Candidate[]) if (c.planId && !KEY.has(c.planId)) KEY.set(c.planId, c.id);
}

// PLAN 3.5e: a candidate G approved on this phone joins its ladder last, behind every sure move.
// Nothing approved: the committed ladders themselves, unchanged.
let ladders: { version: number; patterns: Record<Pattern, PatternLadder> } = { version: 0, patterns: PATTERN_FILE.patterns };
function laddersNow(): Record<Pattern, PatternLadder> {
  const v = approvedVersion();
  if (ladders.version !== v) {
    const patterns = {} as Record<Pattern, PatternLadder>;
    for (const p of PATTERNS) {
      const base = PATTERN_FILE.patterns[p];
      patterns[p] = { ...base, candidates: [...base.candidates, ...approvedLadder(p)] };
    }
    ladders = { version: v, patterns };
  }
  return ladders.patterns;
}

export const SWAP_DATA: SwapData = {
  get patterns() {
    return laddersNow();
  },
  planExercises: PATTERN_FILE.planExercises,
  sameAs: (id) => {
    const shown = pickerId(id);
    return KEY.get(shown) ?? KEY.get(id) ?? shown;
  },
};

// PLAN DECK1 (A): the swap and curate decks' ladders: SWAP_DATA's, then the candidates every automatic
// check agrees on (data/candidateGate.ts deckLadder), last. Only the decks and the lookups of what a
// card holds use it; plans, quick builds and Up next keep SWAP_DATA. With no deck candidates set it is
// SWAP_DATA's ladders exactly; an id SWAP_DATA knows gets the same pattern and gear from both.
let deckLadders: { version: string; patterns: Record<Pattern, PatternLadder> } = { version: '', patterns: PATTERN_FILE.patterns };
function deckLaddersNow(): Record<Pattern, PatternLadder> {
  const v = `${approvedVersion()}:${deckCandidatesVersion()}`;
  if (deckLadders.version !== v) {
    const base = laddersNow();
    const patterns = {} as Record<Pattern, PatternLadder>;
    for (const p of PATTERNS) patterns[p] = { ...base[p], candidates: [...base[p].candidates, ...deckLadder(p)] };
    deckLadders = { version: v, patterns };
  }
  return deckLadders.patterns;
}

export const DECK_SWAP_DATA: SwapData = {
  get patterns() {
    return deckLaddersNow();
  },
  planExercises: PATTERN_FILE.planExercises,
  sameAs: SWAP_DATA.sameAs,
};

/** How a catalog only candidate is loaded (plan exercises answer this themselves). */
// PLAN 3.5j: an approved move outside the ladders (a treadmill run) says its own load (timed).
export const candidateLoadOf = (id: string): ExerciseLoadType | undefined => candidateFacts(DECK_SWAP_DATA, id)?.load ?? knownCandidate(id)?.load;
export const candidateBarOf = (id: string): BarId | undefined => candidateFacts(DECK_SWAP_DATA, id)?.bar;
/** Sets of this exercise count each side, when the ladder knows it. */
export const countsEachSide = (id: string): boolean => candidateFacts(DECK_SWAP_DATA, id)?.eachSide === true;
