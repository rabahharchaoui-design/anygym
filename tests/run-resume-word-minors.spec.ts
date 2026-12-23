// Weekly minors 2 (Dec 23): at 130% text on the paused run screen "Resume" broke inside the word
// ("Resum / e") at 375 to 440 wide. A button label never breaks inside a word: it stays whole on one
// line (shrinking within the type scale if it must), and the controls still clear the numbers.
import { expect, test, type Page } from './fixtures';
import { largestTextFor } from './helpers/fit';
import { move, startRun, wake } from './helpers/run';

test.skip(() => test.info().project.name !== 'iPhone SE', 'one WebKit phone; the viewports are set here');
test.use({ locale: 'en-US' });

/** The distinct line boxes the main control's words sit on, and whether they fit its width. */
async function mainWords(page: Page) {
  return page.getByTestId('live-resume').evaluate((btn) => {
    const label = btn.querySelector('span')!;
    const range = document.createRange();
    range.selectNodeContents(label);
    const tops = new Set(Array.from(range.getClientRects()).filter((r) => r.width > 0).map((r) => Math.round(r.top)));
    const b = btn.getBoundingClientRect();
    const t = range.getBoundingClientRect();
    return { text: label.textContent, lines: tops.size, inside: t.left >= b.left - 0.5 && t.right <= b.right + 0.5 };
  });
}

/** Labels, numbers and units of the live fields that end below the top of the controls. */
async function covered(page: Page) {
  return page.evaluate(() => {
    let foot = document.querySelector<HTMLElement>('[data-testid=live-resume]')!;
    while (foot.parentElement && foot.parentElement.getAttribute('data-testid') !== 'live-run') foot = foot.parentElement;
    const top = foot.getBoundingClientRect().top;
    const out: string[] = [];
    for (const f of Array.from(document.querySelectorAll<HTMLElement>('[data-testid=live-stats] [data-field]'))) {
      const line = f.lastElementChild!;
      for (const el of [line.previousElementSibling!, ...Array.from(line.children)]) {
        const r = el.getBoundingClientRect();
        if (r.width > 1 && r.bottom > top + 0.5) out.push(`${el.textContent} ends ${Math.round(r.bottom)}, the controls start ${Math.round(top)}`);
      }
    }
    return out;
  });
}

for (const [w, h] of [[375, 548], [375, 667], [393, 852], [440, 763]] as const) {
  test(`Resume stays one whole word on the paused run at 130% text, ${w} x ${h}`, async ({ page, context }) => {
    await page.setViewportSize({ width: w, height: h });
    const r = await startRun(page, context);
    await move(r, 6, 5);
    await wake(page);
    await page.getByTestId('live-pause').tap();
    await expect(page.getByTestId('live-resume')).toBeVisible();
    const undo = await largestTextFor(page);
    await expect.poll(() => mainWords(page)).toEqual({ text: 'Resume', lines: 1, inside: true });
    const under = await covered(page);
    await undo();
    expect(under, `${w} x ${h}, 130% text: nothing under the controls`).toEqual([]);
  });
}
