// PLAN M19a: a workout discarded from its own "Discard workout?" hands its Undo to Today, where the
// toast shows (an Undo is a function, so it cannot ride in the route's state). One at a time; taken once.
import type { Discard } from './useDiscard';

let held: { sessionId: string; d: Discard } | null = null;

export function handDiscard(sessionId: string, d: Discard): void {
  held = { sessionId, d };
}

/** The Undo handed over for this workout, once (null after that, or after a reload). */
export function takeDiscard(sessionId: string): Discard | null {
  if (held?.sessionId !== sessionId) return null;
  const d = held.d;
  held = null;
  return d;
}
