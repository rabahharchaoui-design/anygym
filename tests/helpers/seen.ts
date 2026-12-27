// Parts of a page that live for a fraction of a second (a crossfade's copy): polling from the test can miss
// one on a busy machine, so the page writes each down as it arrives.
import type { Page } from '../fixtures';

/** Starts noting every element matching `selector` added to the page from now on; the result reads how many so far. */
export async function watchAdded(page: Page, selector: string): Promise<() => Promise<number>> {
  const seen = await page.evaluateHandle((sel) => {
    const log = { count: 0 };
    new MutationObserver((changes) => {
      for (const c of changes) c.addedNodes.forEach((n) => { if (n instanceof Element && n.matches(sel)) log.count++; });
    }).observe(document, { childList: true, subtree: true });
    return log;
  }, selector);
  return () => seen.evaluate((log) => log.count);
}

export type Drawn = { what: string; on: boolean; ms: number | null };

/**
 * Like watchAdded, for parts that arrive inside a bigger one (a sheet drawn whole): every element matching
 * `selector`, nested ones too, in the order drawn. `on`: a switch drawn on; `ms`: how long it stayed (null: still there).
 */
export async function watchDrawn(page: Page, selector: string): Promise<() => Promise<Drawn[]>> {
  const seen = await page.evaluateHandle((sel) => {
    const log: Array<{ el: Element; what: string; on: boolean; at: number; gone: number | null }> = [];
    // Already there (a sheet still sliding away): not drawn from now on.
    const known = new Set<Element>(document.querySelectorAll(sel));
    new MutationObserver(() => {
      const now = performance.now();
      for (const d of log) if (d.gone === null && !d.el.isConnected) d.gone = now;
      for (const el of document.querySelectorAll(sel)) {
        if (known.has(el)) continue;
        known.add(el);
        const what = el.hasAttribute('data-skeleton') ? 'skeleton' : (el.getAttribute('data-testid') ?? el.getAttribute('role') ?? el.tagName);
        log.push({ el, what, on: el.getAttribute('aria-checked') === 'true', at: now, gone: null });
      }
    }).observe(document, { childList: true, subtree: true });
    return log;
  }, selector);
  return () => seen.evaluate((log) => log.map(({ what, on, at, gone }) => ({ what, on, ms: gone === null ? null : gone - at })));
}
