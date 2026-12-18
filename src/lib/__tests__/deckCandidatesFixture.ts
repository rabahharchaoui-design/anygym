// PLAN DECK1: test fixture: the usable candidates set in the gate as a phone with no Review decisions
// gets them (db/deckCandidates.ts does the same with the phone's rows).
import { loadCandidateFile, setDeckCandidates } from '../../data/candidateGate';
import catalogFile from '../../../data/catalog.json';
import precheckFile from '../../../data/candidate-precheck.json';
import { candidateVerdicts, deckCandidateIds, type CatalogMove } from '../candidates/usable';
import { parsePrecheck } from '../candidates/fastReview';

/** The usable candidates, as the deck sets them on a phone with no Review decisions. */
export async function setUsableCandidates(): Promise<number> {
  const file = await loadCandidateFile();
  const pre = parsePrecheck(precheckFile);
  const catalog = (catalogFile as { exercises: CatalogMove[] }).exercises.map(({ id, name, equipment }) => ({ id, name, equipment }));
  const ids = deckCandidateIds(candidateVerdicts({ candidates: file.candidates, careful: new Map(pre.checkCarefully.map((id) => [id, pre.notes[id] ?? ''])), hasPhotos: () => true, catalog }), []);
  setDeckCandidates(ids);
  return ids.length;
}

