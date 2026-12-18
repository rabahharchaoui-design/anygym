// True once the page is being left (a reload, a new address, closing): a file fetch the browser
// cancels then is not a missing file, so no load error may flash and nothing may be logged
// (PLAN PB1 for screens, PLAN 7.3 for Today's muscle drawings). Back from the page cache: in use again.
let leaving = false;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => (leaving = true));
  window.addEventListener('pagehide', () => (leaving = true));
  window.addEventListener('pageshow', () => (leaving = false));
}

export const pageLeaving = (): boolean => leaving;
