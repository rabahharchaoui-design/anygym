import { expect, test, type Locator, type Page } from './fixtures';
import { bar185, checkCurrent, exerciseView, loggedRows, navIdle, seedFinished, usePlan, watchErrors } from './workout-helpers';

// PLAN M17d: nothing in the exercise view's scrolling part ever rests under the pinned Log set block
// with no way to scroll it clear, and the swipe tip never lies over anything. After 0, 1 and 4 logged
// sets, at iPhone 15, its Home Screen size, iPhone SE, the 320 floor, Pixel 7 and Small Android.

const SQUAT = 'barbell-back-squat';
const PHONES = ['iPhone 15', 'iPhone SE', '320 floor', 'Pixel 7', 'Small Android'];

async function openSquat(page: Page) {
  await usePlan(page);
  await seedFinished(page, { [SQUAT]: [1, 2, 3].map(() => ({ reps: 8, load: bar185 })) }, 3);
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await page.getByTestId(`row-${SQUAT}`).tap();
  const view = exerciseView(page, SQUAT);
  await expect(view).toBeVisible();
  await expect(page.getByTestId('arrival-guard')).toHaveCount(0);
  await navIdle(page);
  return view;
}

/** Every control in the page is above the pinned block, or scrolls fully clear of it. */
async function nothingStuckUnder(view: Locator) {
  await expect(view.locator('[data-log-dock]')).toBeVisible();
  const stuck = await view.evaluate(async (main) => {
    const dock = main.querySelector<HTMLElement>('[data-log-dock]');
    if (!dock) throw new Error('Log set dock is missing');
    const out: string[] = [];
    const controls = Array.from(main.querySelectorAll<HTMLElement>('button, [role="button"], input')).filter((el) => !dock.contains(el) && el.getClientRects().length > 0);
    for (const el of controls) {
      const name = el.getAttribute('aria-label') ?? (el.textContent ?? '').trim().slice(0, 24);
      let r = el.getBoundingClientRect();
      if (r.bottom <= dock.getBoundingClientRect().top + 0.5) continue;
      // Under the block: the page must scroll it fully clear.
      main.scrollTop += r.bottom - dock.getBoundingClientRect().top + 1;
      await new Promise((ok) => requestAnimationFrame(() => ok(null)));
      r = el.getBoundingClientRect();
      if (r.bottom > dock.getBoundingClientRect().top + 0.5) out.push(`${name} stays under Log set (${Math.round(r.bottom)} > ${Math.round(dock.getBoundingClientRect().top)})`);
    }
    main.scrollTop = 0;
    // The swipe tip never lies over anything else.
    const hint = document.querySelector<HTMLElement>('[data-testid="hint"]');
    if (hint) {
      const h = hint.getBoundingClientRect();
      for (const el of Array.from(main.querySelectorAll<HTMLElement>('*'))) {
        if (el.children.length || hint.contains(el) || el.contains(hint) || !(el.textContent ?? '').trim()) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) continue;
        const shown = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (shown && (shown === el || el.contains(shown)) && r.left < h.right && h.left < r.right && r.top < h.bottom && h.top < r.bottom) out.push(`the tip lies over "${(el.textContent ?? '').trim().slice(0, 20)}"`);
      }
    }
    return out;
  });
  expect(stuck).toEqual([]);
}

for (const home of [false, true]) {
  test(`M17d nothing rests under the pinned Log set after 0, 1 and 4 sets${home ? ' (Home Screen size)' : ''} @matrix`, async ({ page }) => {
    test.skip(!PHONES.includes(test.info().project.name) || (home && test.info().project.name !== 'iPhone 15'), 'the judged sizes');
    test.setTimeout(90_000);
    const errors = watchErrors(page);
    if (home) await page.setViewportSize({ width: 393, height: 852 });
    const view = await openSquat(page);
    await nothingStuckUnder(view);
    for (let n = 1; n <= 4; n++) {
      if (n === 4) {
        await view.getByTestId('add-set').scrollIntoViewIfNeeded();
        await view.getByTestId('add-set').tap();
      }
      await page.waitForTimeout(400); // the double tap guard
      await checkCurrent(view).tap();
      await expect(loggedRows(view)).toHaveCount(n);
      const skip = page.getByRole('button', { name: 'Skip', exact: true });
      if (n === 1 || n === 4) {
        await page.waitForTimeout(600);
        await nothingStuckUnder(view); // with the rest bar up
        if (await skip.isVisible()) await skip.tap();
        await expect(page.getByTestId('rest-timer')).toHaveCount(0);
        await page.waitForTimeout(1900); // the swipe tip comes
        await nothingStuckUnder(view);
      } else if (await skip.isVisible()) await skip.tap();
    }
    expect(errors).toEqual([]);
  });
}
