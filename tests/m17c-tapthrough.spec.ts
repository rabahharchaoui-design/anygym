import { expect, test, type Locator, type Page } from './fixtures';
import { bar185, checkCurrent, dbAll, exerciseView, loggedRows, navIdle, seedFinished, usePlan, watchErrors } from './workout-helpers';
import { doubleTap } from './helpers/touch';

// PLAN M17c (SPEC 13.3): the first tap of a double tap closes a sheet or dialog over the exercise
// screen; the second lands where the control was, now over the pinned "Log set" or a set line's
// square. It must never log a set. A real tap after the guard window still logs.

const SQUAT = 'barbell-back-squat';

async function openSquat(page: Page) {
  await usePlan(page);
  await seedFinished(page, { [SQUAT]: [1, 2, 3].map(() => ({ reps: 8, load: bar185 })) }, 3);
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await page.getByTestId(`row-${SQUAT}`).tap();
  const view = exerciseView(page, SQUAT);
  await expect(view).toBeVisible();
  await page.waitForTimeout(400);
  await navIdle(page);
  return view;
}

const logged = async (page: Page) => (await dbAll(page, 'sets')).filter((s) => !String((s as { id: string }).id).startsWith('seed-')).length;

/** Double taps the control that closes the sheet, then nothing was logged (a moment later too). */
async function closesClean(page: Page, view: Locator, close: Locator) {
  const before = await logged(page);
  const rows = await loggedRows(view).count();
  await doubleTap(page, close);
  await page.waitForTimeout(700);
  expect(await logged(page), 'no set logged by the second tap').toBe(before);
  await expect(loggedRows(view)).toHaveCount(rows);
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

test.beforeEach(() => {
  test.skip(!['iPhone 15', 'iPhone SE', '320 floor', 'Pixel 7', 'Small Android'].includes(test.info().project.name), 'the phones of the bug');
});

test('a double tap that closes a sheet or dialog never logs a set; a later real tap does @matrix', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  const view = await openSquat(page);

  // The weight picker's Done (opened from the giant weight).
  await view.getByTestId('weight-hero').tap();
  await closesClean(page, view, page.getByRole('dialog', { name: 'Pick the weight' }).getByRole('button', { name: 'Done' }));

  // The set type sheet: a choice closes it.
  await view.getByTestId('set-todo').first().getByTestId('set-type').tap();
  await closesClean(page, view, page.getByRole('dialog', { name: 'Set type' }).getByRole('radio', { name: /^Normal/ }));

  // The ⋯ menu's rest page: Save closes it.
  await view.getByRole('button', { name: 'More for Barbell Back Squat' }).tap();
  await page.getByRole('dialog').getByRole('button', { name: /Rest after each set/ }).tap();
  await closesClean(page, view, page.getByRole('dialog', { name: 'Rest after each set' }).getByRole('button', { name: 'Save' }));

  // The ⋯ menu itself: its grabber (Close).
  await view.getByRole('button', { name: 'More for Barbell Back Squat' }).tap();
  await closesClean(page, view, page.getByRole('dialog').getByRole('button', { name: 'Close' }).first());

  // Exercise info: "Back to workout" sits right over Log set.
  await view.getByRole('button', { name: 'How to do Barbell Back Squat' }).tap();
  await closesClean(page, view, page.getByTestId('exercise-info').getByRole('button', { name: 'Back to workout' }));

  // A real tap after the window logs one set.
  await page.waitForTimeout(400);
  await view.getByTestId('log-set').tap();
  await expect(loggedRows(view)).toHaveCount(1);
  await page.getByRole('button', { name: 'Skip', exact: true }).tap();
  await expect(page.getByTestId('rest-timer')).toHaveCount(0);

  // Edit set over a logged line: Save closes it.
  await loggedRows(view).first().tap();
  await closesClean(page, view, page.getByRole('dialog', { name: 'Edit set' }).getByRole('button', { name: 'Save', exact: true }));

  // And the square of the next line still logs on a real tap.
  await page.waitForTimeout(400);
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(2);
  expect(errors).toEqual([]);
});
