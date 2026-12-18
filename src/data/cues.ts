// The form cues (data/exercise-cues.json, SPEC 4.4) as their own download (PLAN HT1: every exercise's
// cues grew the file past the main bundle's budget). Fetched as soon as this module loads, so it is
// there long before anyone opens an exercise; until then an exercise simply has no cues yet (never a
// guess), and screens that show cues re-draw when they land (hooks/useCues). A failed fetch (offline
// before the app was kept) is tried again the next time a screen asks.
import type { CueEntry, CueFile } from '../lib/exerciseInfo';

// PLAN DECK1: the cues of the candidate moves the decks offer (data/candidate-cues.json, the same rules)
// are their own download too, fetched with the catalog's; a candidate shows them only once the decks
// know it (data/candidateGate.ts), so a held candidate never shows anything.
let file: CueFile | null = null;
let candidates: CueFile | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

const fileOf = (m: unknown) => ((m as { default?: CueFile }).default ?? m) as CueFile;

export function loadCues(): Promise<void> {
  loading ??= Promise.all([import('../../data/exercise-cues.json'), import('../../data/candidate-cues.json')])
    .then(([catalog, candidate]) => {
      file = fileOf(catalog);
      candidates = fileOf(candidate);
      for (const f of listeners) f();
    })
    .catch(() => {
      loading = null;
    });
  return loading;
}
void loadCues();

/** One exercise's cues by catalog id (or a candidate's id), once the files have landed. */
export const cueEntry = (catalogId: string): CueEntry | undefined => file?.exercises[catalogId] ?? candidates?.exercises[catalogId];
/** Changes once, when the cues land. */
export const cuesLoaded = (): boolean => file !== null;
export function subscribeCues(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}
