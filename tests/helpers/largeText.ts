import type { Page } from '../fixtures';

/** The phone's largest text size, as the 130% specs do it: every size and line height x1.3. */
export async function largestText(page: Page) {
  await page.evaluate(() => {
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('body *'))) {
      const s = getComputedStyle(el);
      const size = parseFloat(s.fontSize);
      const line = parseFloat(s.lineHeight);
      el.style.fontSize = `${size * 1.3}px`;
      if (Number.isFinite(line)) el.style.lineHeight = `${line * 1.3}px`;
    }
  });
  await page.waitForTimeout(250);
}

/**
 * The same 130% as largestText, but every element's size is read BEFORE any is changed. largestText
 * reads and writes in one pass, so an element that inherits its size from a parent is scaled again
 * (1.3 per level of nesting) and a plain inherited label ends up many times too big. Use this one
 * when the screen's text inherits (the Badges page, M18c).
 */
export async function largestTextExact(page: Page) {
  await page.evaluate(() => {
    const all = Array.from(document.querySelectorAll<HTMLElement>('body *')).map((el) => {
      const s = getComputedStyle(el);
      return { el, size: parseFloat(s.fontSize), line: parseFloat(s.lineHeight) };
    });
    for (const { el, size, line } of all) {
      el.style.fontSize = `${size * 1.3}px`;
      if (Number.isFinite(line)) el.style.lineHeight = `${line * 1.3}px`;
    }
  });
  await page.waitForTimeout(250);
}
