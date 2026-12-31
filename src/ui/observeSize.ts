// A size watcher that never changes a size inside the ResizeObserver's own callback (PLAN FL1
// part 2). Reading a size or style in that callback forces a layout; when the layout then differs
// from the size just delivered (seen on WebKit under load: the "Check this set" sheet delivered
// at 478 px, 562 px a moment later in the same callback), the browser cannot deliver it in the
// same frame and reports "ResizeObserver loop completed with undelivered notifications". So the
// callback only books the next animation frame, and `fn` measures and writes there, once per frame.

/**
 * Calls `fn` before each paint while the page's fonts load, and once with `done` when they have. A frame callback
 * runs before that frame is drawn, so text can be sized again before its new font is seen. Returns a stop.
 */
export function onFontsBeforePaint(fn: (done: boolean) => void): () => void {
  const fonts = document.fonts as FontFaceSet | undefined;
  if (!fonts) return () => {};
  let frame = 0;
  const watch = () => {
    if (!frame) frame = requestAnimationFrame(tick);
  };
  const tick = () => {
    frame = 0;
    const done = fonts.status === 'loaded';
    fn(done);
    if (!done) watch();
  };
  if (fonts.status === 'loading') watch();
  fonts.addEventListener('loading', watch);
  fonts.addEventListener('loadingdone', watch);
  return () => {
    fonts.removeEventListener('loading', watch);
    fonts.removeEventListener('loadingdone', watch);
    if (frame) cancelAnimationFrame(frame);
  };
}

/** Calls `fn` on the frame after `el` changes size. Returns a disconnect. No ResizeObserver: nothing. */
export function observeSizeNextFrame(el: Element, fn: () => void): () => void {
  if (typeof ResizeObserver !== 'function') return () => {};
  let frame = 0;
  const later = () => {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        fn();
      });
  };
  const ro = new ResizeObserver(later);
  ro.observe(el);
  return () => {
    ro.disconnect();
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  };
}
