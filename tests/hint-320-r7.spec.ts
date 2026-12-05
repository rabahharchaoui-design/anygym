import { expect, test, type Page } from './fixtures';
import { largestText } from './helpers/largeText';
import { exerciseView, quickWith } from './workout-helpers';

const weightSheet = (page: Page) => page.getByRole('dialog', { name: 'Pick the weight' });

// PLAN R7 (7): a first time hint is never cut off: at the 320 pt floor with the largest text it
// wraps inside the screen (the shared Hint, SPEC 13.1 and 13.4).

test.use({ serviceWorkers: 'block' });

test.beforeEach(() => {
  test.skip(test.info().project.use.browserName !== 'webkit', 'WebKit iPhones and the 320 floor');
});

/** The shown hint's words: past either screen edge, or clipped by its own box. */
const trouble = (page: Page) =>
  page.getByTestId('hint').evaluate((el) => {
    const out: string[] = [];
    const r = document.createRange();
    r.selectNodeContents(el);
    for (const b of r.getClientRects()) {
      if (b.left < -0.5 || b.right > window.innerWidth + 0.5) out.push(`line ${Math.round(b.left)} to ${Math.round(b.right)} of ${window.innerWidth}`);
    }
    if (el.scrollWidth > el.clientWidth + 1) out.push('clipped');
    return out;
  });

test('R7 (7) the first time hints wrap inside the screen at the largest text @matrix', async ({ page }) => {
  await quickWith(page, [['back squat', 'Barbell Back Squat']]);
  const view = exerciseView(page, 'barbell-back-squat');
  const hint = page.getByTestId('hint');
  // The plates hint (a bubble) in the weight sheet.
  await view.getByTestId('weight-cell').first().tap();
  await expect(hint).toHaveAttribute('data-hint', 'plates');
  await largestText(page);
  expect(await trouble(page)).toEqual([]);
  await page.reload();
  // The check hint (one plain line over the sets).
  await view.getByTestId('weight-cell').first().tap();
  await weightSheet(page).getByRole('button', { name: 'Done' }).tap();
  await expect(hint).toHaveAttribute('data-hint', 'setCard');
  await largestText(page);
  expect(await trouble(page)).toEqual([]);
});
