// PLAN DECK1 (A): a swap or curate deck asks for its candidate moves when it opens (never at app
// start) and re-draws when they land or a Review decision changes them. Returns a string that changes
// with them, for the deck's memos. With no signal the file is only asked for when the phone already
// kept it (the service worker's candidate-list cache, vite.config.ts); otherwise the deck works as
// before and asks again once the phone is back online.
import { useEffect, useState } from 'react';
import { approvedVersion, deckCandidatesVersion, onApprovedChange } from '../data/candidateGate';
import { loadDeckCandidates } from '../db/deckCandidates';

const stamp = () => `${approvedVersion()}:${deckCandidatesVersion()}`;

/** The candidate file can be fetched now: online, or kept by the service worker. */
async function reachable(): Promise<boolean> {
  if (navigator.onLine) return true;
  try {
    return typeof caches !== 'undefined' && (await (await caches.open('candidate-list')).keys()).length > 0;
  } catch {
    return false;
  }
}

/** `open`: the deck is on screen. The candidates are only asked for then (the Quick screen holds the deck's hook before any deck opens). */
export function useDeckCandidates(open: boolean): string {
  const [now, setNow] = useState(stamp);
  useEffect(() => {
    let live = true;
    const off = onApprovedChange(() => setNow(stamp()));
    if (!open) {
      return () => {
        live = false;
        off();
      };
    }
    const load = async () => {
      if (!(await reachable()) || !live) return;
      window.removeEventListener('online', load);
      loadDeckCandidates().then(
        () => live && setNow(stamp()),
        (e: unknown) => console.warn('AnyGym deck candidates unavailable', e),
      );
    };
    window.addEventListener('online', load);
    void load();
    return () => {
      live = false;
      off();
      window.removeEventListener('online', load);
    };
  }, [open]);
  return now;
}
