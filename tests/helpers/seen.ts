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
