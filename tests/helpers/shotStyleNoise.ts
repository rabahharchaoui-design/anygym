import type { ConsoleMessage, Page } from '@playwright/test';

// PLAN 2.2f, narrowed Dec 27: in WebKit, Playwright's own screenshots inject one inline <style> per
// frame (caret and animation handling) that the app's CSP refuses, which logs one console error. Only
// that line is harness noise. WebKit gives it no source (the same address and line 0 as an app style),
// so it is told apart by when and how many: while a screenshot is being taken, one line per frame.
// Any other refused inline style, before, after or beyond that count, is the app's and fails the test.
// Chromium's screenshots inject nothing its CSP refuses, so its wording is never exempt.
const STYLE_REFUSED = /^Refused to apply a stylesheet because its hash, its nonce, or 'unsafe-inline' does not appear in the style-src/;

/** The refused styles the screenshots now running on one page may still cause. Pure, for the tests. */
export class ShotAllowance {
  private running = 0;
  private left = 0;
  begin(lines: number) {
    this.running += 1;
    this.left += lines;
  }
  /** What a finished screenshot did not use is never kept for a later error. */
  end() {
    this.running -= 1;
    if (this.running === 0) this.left = 0;
  }
  /** True when this line is a running screenshot's own; uses up one. */
  take(text: string): boolean {
    if (this.left <= 0 || !STYLE_REFUSED.test(text)) return false;
    this.left -= 1;
    return true;
  }
}

type AnyFn = (...a: unknown[]) => Promise<unknown>;
const pages = new WeakMap<Page, ShotAllowance>();
const decided = new WeakMap<ConsoleMessage, boolean>();
const patched = new WeakSet<object>();

/** Runs `fn` on `owner[name]` as a screenshot of `pageOf(this)`; `lines` it may cause per frame. */
function duringShot(owner: object, name: string, pageOf: (self: unknown) => Page, lines: number) {
  const o = owner as Record<string, AnyFn>;
  const real = o[name];
  if (typeof real !== 'function') throw new Error(`Playwright has no ${name}: tests/helpers/shotStyleNoise.ts needs a look`);
  o[name] = async function (this: unknown, ...a: unknown[]) {
    const page = pageOf(this);
    const allowance = pages.get(page);
    allowance?.begin(lines * page.frames().length);
    try {
      return await real.apply(this, a);
    } finally {
      allowance?.end();
    }
  };
}

/** Watches the page's screenshots: page.screenshot(), locator.screenshot() and toHaveScreenshot(). */
export function trackShots(page: Page) {
  if (pages.has(page)) return;
  pages.set(page, new ShotAllowance());
  duringShot(page, 'screenshot', () => page, 1);
  // toHaveScreenshot() goes through this one, and shoots until two shots in a row are equal.
  duringShot(page, '_expectScreenshot', () => page, Infinity);
  const locators = Object.getPrototypeOf(page.locator('html')) as object;
  if (patched.has(locators)) return;
  patched.add(locators);
  duringShot(locators, 'screenshot', (self) => (self as { page(): Page }).page(), 1);
}

/** True for the console line a running screenshot caused itself; every listener gets the same answer. */
export function isShotStyleNoise(page: Page, m: ConsoleMessage): boolean {
  const known = decided.get(m);
  if (known !== undefined) return known;
  const noise = pages.get(page)?.take(m.text()) ?? false;
  decided.set(m, noise);
  return noise;
}
