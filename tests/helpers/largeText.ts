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
