import { expect, test } from './fixtures';
import { bar185, checkCurrent, exerciseView, fillReps, loggedRows, pickSetType, quickWith, seedFinished, watchErrors } from './workout-helpers';

// PLAN 7.5 (the full device matrix): "Swipe a set left to delete it" keeps its own line over Log set and
// goes at the next tap. It gave that line back on the finger's down, so a view scrolled to its end moved
// 28 px under the finger and Chromium gave the click to what had moved there: on Android the first tap on
// "+ Add set" added nothing. The line now goes once the tap is over (hooks/useRoomThroughTap).
test('the tap that dismisses the swipe tip still presses "+ Add set": one set more, the page still under the finger @matrix', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await seedFinished(page, { 'barbell-back-squat': [10, 10, 10].map((reps) => ({ reps, load: bar185 })) });
  await quickWith(page, [['back squat', 'Barbell Back Squat']]);
  const view = exerciseView(page, 'barbell-back-squat');
  const rows = view.getByTestId('set-todo');
  // A logged warm up starts no rest, so the tip shows at once.
  await pickSetType(page, rows.first().getByTestId('set-type'), 'warmup');
  await rows.first().getByTestId('weight-cell').tap();
  const sheet = page.getByRole('dialog', { name: 'Pick the weight' });
  await sheet.getByRole('button', { name: 'Add 45 lb plate to each side' }).tap();
  await sheet.getByRole('button', { name: 'Done' }).tap();
  await expect(sheet).toHaveCount(0);
  await fillReps(view, rows.first(), 5);
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(1);
  const tip = page.locator('[data-hint="swipeSet"]');
  await expect(tip).toBeVisible();
  const before = await rows.count();
  // Scrolled to its end, where giving the line back moves the page.
  await view.evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
  await page.evaluate(() => {
    const at = () => document.querySelector('[data-testid="add-set"]')!.getBoundingClientRect().top;
    const w = window as unknown as { __at: number[] };
    w.__at = [];
    for (const type of ['pointerdown', 'click']) window.addEventListener(type, () => w.__at.push(at()), { capture: true });
  });
  await view.getByTestId('add-set').tap();
  await expect(rows).toHaveCount(before + 1);
  const [down, click] = await page.evaluate(() => (window as unknown as { __at: number[] }).__at);
  expect(Math.abs(click! - down!), 'the page holds still under the finger').toBeLessThanOrEqual(1);
  // The tip and its line are gone after the tap.
  await expect(tip).toHaveCount(0);
  await expect.poll(() => page.locator('[data-log-dock]').evaluate((d) => Array.from(d.children).filter((c) => !c.querySelector('button') && c.tagName !== 'BUTTON').reduce((h, c) => h + (c as HTMLElement).offsetHeight, 0))).toBe(0);
  expect(errors).toEqual([]);
});
