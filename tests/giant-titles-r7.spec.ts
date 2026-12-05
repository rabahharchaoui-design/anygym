import { expect, test, type Page } from './fixtures';
import { pastIntake } from './helpers/quick';

// PLAN R7 (5): the giant tab titles at the largest text size (every font 130%, as the tester did
// it in R1) shrink to fit their line and never break inside a word, at the 320 floor, iPhone SE
// and iPhone 15.

test.use({ serviceWorkers: 'block' });

test.beforeEach(() => {
  test.skip(test.info().project.use.browserName !== 'webkit', 'WebKit iPhones and the 320 floor');
});

const TABS = [
  ['Today', '#/'],
  ['Plan', '#/plans'],
  ['Run With Me', '#/run'],
  ['History', '#/history'],
  ['You', '#/settings'],
] as const;

async function largestText(page: Page) {
  await page.evaluate(() => {
    for (const el of document.querySelectorAll<HTMLElement>('body *')) {
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size) el.style.fontSize = `${size * 1.3}px`;
    }
  });
}

/** Words of the page's h1 drawn on more than one line, and whether it spills past the screen. */
const titleTrouble = (page: Page) =>
  page.locator('h1').first().evaluate((el) => {
    const broken: string[] = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      for (const m of (n.textContent ?? '').matchAll(/\S+/g)) {
        const r = document.createRange();
        r.setStart(n, m.index!);
        r.setEnd(n, m.index! + m[0].length);
        const tops = new Set([...r.getClientRects()].filter((b) => b.width > 0).map((b) => Math.round(b.top)));
        if (tops.size > 1) broken.push(m[0]);
        if (r.getBoundingClientRect().right > window.innerWidth + 0.5) broken.push(`${m[0]} past the edge`);
      }
    }
    return broken;
  });

for (const [word, hash] of TABS) {
  test(`R7 (5) ${word}: the giant title never breaks a word at the largest text @matrix`, async ({ page }) => {
    await pastIntake(page);
    await page.goto(`./${hash}`);
    const title = page.locator('h1').first();
    await expect(title).toHaveText(word);
    await largestText(page);
    expect(await titleTrouble(page)).toEqual([]);
    expect(await title.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThan(20);
  });
}
