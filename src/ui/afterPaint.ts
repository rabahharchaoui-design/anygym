// PLAN 2.2e round 2 (critic B6): work that is not the answer to a tap waits until the tap's own
// frame has been painted, so the press feedback and the check animation never stall behind it.

/** Runs `fn` after the next frame has been painted (two animation frames). Returns a cancel. */
export function afterPaint(fn: () => void): () => void {
  if (typeof requestAnimationFrame !== 'function') {
    const t = setTimeout(fn, 0);
    return () => clearTimeout(t);
  }
  let inner = 0;
  const outer = requestAnimationFrame(() => {
    inner = requestAnimationFrame(() => fn());
  });
  return () => {
    cancelAnimationFrame(outer);
    if (inner) cancelAnimationFrame(inner);
  };
}

/** Runs `fn` once a closing sheet has settled (the sheet spring, about 240 ms), after paint. */
export function afterSheet(fn: () => void): void {
  setTimeout(() => afterPaint(fn), 260);
}

/**
 * Resolves once the current frame has painted and the main thread is idle (requestIdleCallback
 * where the browser has it, capped at 120 ms; otherwise the next task): the save work after a ✓
 * starts behind the check's first frames (PLAN 2.2e round 3, critic B1).
 * A page that is hidden, or becomes hidden while it waits, has no frame to paint and gets none until it
 * is back: it resolves at once, so a ✓ just before leaving the app is written now, not on return. Waits
 * end in the order they began (listeners run in order), so sets checked in a row keep their order.
 */
export function idleAfterPaint(): Promise<void> {
  const doc = typeof document === 'undefined' ? undefined : document;
  if (doc?.visibilityState === 'hidden') return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      doc?.removeEventListener('visibilitychange', onHide);
      globalThis.removeEventListener?.('pagehide', done);
      resolve();
    };
    const onHide = () => {
      if (doc?.visibilityState === 'hidden') done();
    };
    doc?.addEventListener('visibilitychange', onHide);
    globalThis.addEventListener?.('pagehide', done);
    afterPaint(() => {
      const ric = (globalThis as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
      if (typeof ric === 'function') ric(done, { timeout: 120 });
      else setTimeout(done, 0);
    });
  });
}

/**
 * PLAN 7.3: runs `fn` after paint once the page has finished loading (its load event), so a
 * decoration fetched on the first screen never holds up the page's own load. The first download
 * is one file now and the first screen can paint before the load event; a fetch started then would
 * be waited for by it. Returns a cancel.
 */
export function afterLoad(fn: () => void): () => void {
  if (typeof document === 'undefined' || document.readyState === 'complete') return afterPaint(fn);
  let cancel = () => {};
  const go = () => {
    cancel = afterPaint(fn);
  };
  window.addEventListener('load', go, { once: true });
  return () => {
    window.removeEventListener('load', go);
    cancel();
  };
}

/** Runs `fn` now, or when the page is next visible (a message shown to a hidden page would time out unseen). Returns a cancel. */
export function whenVisible(fn: () => void): () => void {
  if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
    fn();
    return () => undefined;
  }
  const check = () => {
    if (document.visibilityState === 'hidden') return;
    stop();
    fn();
  };
  const stop = () => document.removeEventListener('visibilitychange', check);
  document.addEventListener('visibilitychange', check);
  return stop;
}
