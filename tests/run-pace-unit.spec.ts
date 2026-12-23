// Grok feel audit Dec 23 (MAJOR, DataField.module.css:47): on an iPhone 17 Pro Max in Safari (440 x 763)
// at the largest text, the live run's pace unit ("/mi") sat on its own line under the solid Pause bar,
// on the numbers page, paused and on the end confirmation. The unit now moves beside its number by the
// room the fields have (field-room), not by the screen's height, and the numbers size from that room.
import { expect, test, type Page } from './fixtures';
import { largestTextFor } from './helpers/fit';
import { move, startRun, wake } from './helpers/run';

test.skip(() => test.info().project.name !== 'iPhone 17 Pro Max', 'one WebKit phone; the viewport is set here');
test.use({ locale: 'en-US', viewport: { width: 440, height: 763 } });

/** Where every label, number and unit of the live run's fields ends, against the top of the pinned controls. */
async function covered(page: Page) {
  return page.evaluate(() => {
    let foot = document.querySelector<HTMLElement>('[data-testid=live-pause],[data-testid=live-resume]')!;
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

async function paceUnitAbove(page: Page, state: string) {
  await expect(page.getByTestId('live-stats')).toContainText('/mi');
  const undo = await largestTextFor(page);
  const under = await covered(page);
  await undo();
  expect(under, `${state}, 440 x 763, largest text: nothing under the controls`).toEqual([]);
}

test('the pace unit stays above the Pause bar at the largest text on a 440 x 763 Safari screen', async ({ page, context }) => {
  const r = await startRun(page, context);
  await move(r, 12, 5);
  await wake(page);
  await paceUnitAbove(page, 'live run');
  await page.getByTestId('live-pause').tap();
  await expect(page.getByTestId('live-resume')).toBeVisible();
  await paceUnitAbove(page, 'paused');
  await page.getByTestId('live-end').dispatchEvent('click', { detail: 0 });
  await expect(page.getByTestId('hold-confirm')).toBeVisible();
  await paceUnitAbove(page, 'end confirmation');
});
