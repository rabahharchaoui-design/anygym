// PLAN DECK1 (A): a swap or curate deck asks for its candidate moves when it opens (never at app
// start) and re-draws when they land or a Review decision changes them. Returns a number that changes
// with them, for the deck's memos.
import { useEffect, useState } from 'react';
import { approvedVersion, deckCandidatesVersion, onApprovedChange } from '../data/candidateGate';
import { loadDeckCandidates } from '../db/deckCandidates';

const stamp = () => `${approvedVersion()}:${deckCandidatesVersion()}`;

export function useDeckCandidates(): string {
  const [now, setNow] = useState(stamp);
  useEffect(() => {
    const off = onApprovedChange(() => setNow(stamp()));
    loadDeckCandidates().then(
      () => setNow(stamp()),
      (e: unknown) => console.warn('AnyGym deck candidates unavailable', e),
    );
    return off;
  }, []);
  return now;
}
