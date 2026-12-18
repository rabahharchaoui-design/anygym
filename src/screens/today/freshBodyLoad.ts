// PLAN 7.3: Today's muscle drawings (FreshBody, about 50 KB) are their own download, asked for as
// the app starts, in parallel with the database, so they never hold up the first screen. The
// "Worked lately" card shows only once they are here, so it is drawn whole in one frame, as when
// they were part of the first download (nothing drawn later, nothing moves).
// A fetch the browser cancels because the page is going away (a reload) is not a failure. Any other
// failure (no signal before the app was saved) says so: the card then shows with empty slots of the
// drawings' size, never the app's error screen, and the next card asks again.
import type { FreshBody } from './FreshBody';
import { pageLeaving } from '../../ui/pageLeaving';

export type FreshDrawing = typeof FreshBody;
export type FreshBodyState = FreshDrawing | 'wait' | 'failed';

let state: FreshBodyState = 'wait';
let asking: Promise<unknown> | null = null;
const listeners = new Set<() => void>();
const set = (next: FreshBodyState) => {
  state = next;
  for (const l of listeners) l();
};

/** Asks for the drawings unless they are here or on the way. */
export function loadFreshBody(): Promise<unknown> {
  if (typeof state === 'function') return Promise.resolve();
  if (state === 'failed') set('wait');
  return (asking ??= import('./FreshBody').then(
    (m) => set(m.FreshBody),
    () => {
      asking = null;
      if (!pageLeaving()) set('failed');
    },
  ));
}

export const freshBodyState = (): FreshBodyState => state;
export function subscribeFreshBody(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
