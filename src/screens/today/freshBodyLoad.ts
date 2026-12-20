// PLAN 7.3: Today's muscle drawings (FreshBody, about 50 KB) are their own download, asked for as
// the app starts, in parallel with the database, so they never hold up the first screen. The
// "Worked lately" card shows only once they are here, so it is drawn whole in one frame, as when
// they were part of the first download (nothing drawn later, nothing moves).
// A fetch the browser cancels because the page is going away (a reload) is not a failure. Any other
// failure (no signal before the app was saved) says so: the card then shows with empty slots of the
// drawings' size, never the app's error screen, and stays so (Grok PWA audit Dec 19: going back to
// 'wait' for a retry removed the card, the retry failed, the card came back, in a loop). Asked again
// quietly, one ask at a time, only when signal returns, when the app comes back to the foreground
// and when Today shows the card again; a retry never leaves 'failed' until the file is here. WebKit
// keeps a failed module failed for the life of the page, so there a retry may only succeed after the
// next launch: it then stays quiet, never spinning.
import type { FreshBody } from './FreshBody';
import { onPageReturn, pageLeaving } from '../../ui/pageLeaving';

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
  return (asking ??= import('./FreshBody').then(
    (m) => set(m.FreshBody),
    () => {
      asking = null;
      if (!pageLeaving() && state !== 'failed') set('failed');
    },
  ));
}

/** A quiet retry: only after a failure, and never more than one ask at a time. */
export function retryFreshBody(): void {
  if (state === 'failed') void loadFreshBody();
}

// A failure swallowed while the page was away (locked phone, app in the background: Grok PWA audit
// Dec 20) left the state on 'wait', which hides the card: asked again once when the page is back,
// so it ends loaded or 'failed' (words and empty slots), never waiting for good.
onPageReturn(() => {
  if (typeof state !== 'function' && !asking) void loadFreshBody();
});

if (typeof window !== 'undefined') {
  window.addEventListener('online', retryFreshBody);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') retryFreshBody();
  });
}

export const freshBodyState = (): FreshBodyState => state;
export function subscribeFreshBody(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
