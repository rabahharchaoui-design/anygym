import { useEffect } from 'react';
import type { useNav } from '../../ui/nav';

/**
 * The exercise on screen is not in this workout any more (its row went with its last logged set, or a
 * stale link): back to the list. Through the app's navigation, which waits for a closing sheet's step
 * back: a plain redirect raced it (Edit set, Delete set), the step back undid the redirect and the
 * screen stayed blank, with the Undo out of reach.
 */
export function GoneToList({ go, sessionId }: { go: ReturnType<typeof useNav>; sessionId: string }) {
  useEffect(() => go(`/workout/${sessionId}`, { kind: 'none', replace: true }), [go, sessionId]);
  return null;
}
