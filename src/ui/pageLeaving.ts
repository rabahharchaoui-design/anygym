// True once the page is being left (a reload, a new address, closing, or the app going to the
// background, where iOS fires pagehide): a file fetch the browser cancels then is not a missing
// file, so no load error may flash and nothing may be logged (PLAN PB1 for screens, PLAN 7.3 for
// Today's muscle drawings).
// Grok PWA audit Dec 20: the page can come back in the same visit (unlocking the phone, the page
// cache). It is in use again on pageshow and on visibilitychange to visible, and whoever swallowed a
// failure while it was away asks again then (onPageReturn / afterPageReturn), so nothing stays
// blank or waiting for good.
let leaving = false;
const returns = new Set<() => void>();
const back = () => {
  if (!leaving) return;
  leaving = false;
  for (const fn of [...returns]) fn();
};
// Guarded per object: unit tests stand in a bare window or document for one of them.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('beforeunload', () => (leaving = true));
  window.addEventListener('pagehide', () => (leaving = true));
  window.addEventListener('pageshow', back);
}
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') back();
  });
}

export const pageLeaving = (): boolean => leaving;

/** Runs `fn` each time the page comes back after it was being left. Returns an unsubscribe. */
export function onPageReturn(fn: () => void): () => void {
  returns.add(fn);
  return () => returns.delete(fn);
}

/** Resolves the next time the page comes back (never, if it really is gone). */
export function afterPageReturn(): Promise<void> {
  return new Promise((resolve) => {
    const off = onPageReturn(() => {
      off();
      resolve();
    });
  });
}
