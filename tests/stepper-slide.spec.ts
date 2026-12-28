// A finger that holds + or − and slides off has let go of it: the repeat stops there. A touch stays captured by
// the button it went down on, so no pointerleave said so, and the reps ran on (8 to 17 in a second).
import { expect, test, type Page } from './fixtures';
import { stillBox } from './helpers/touch';
import { touchSwipe } from './helpers/touchSwipe';
import { checkNext, dbAll, exerciseView, loggedRows, quickWith } from './workout-helpers';

const LONG = 1000; // the repeat starts after 400 ms, then every 90 ms

/** The reps editor of the first set, at 8 reps. */
const openReps = async (page: Page) => {
  await quickWith(page, [['back squat', 'Barbell Back Squat']]);
  const view = exerciseView(page, 'barbell-back-squat');
  await view.getByTestId('weight-cell').first().tap();
  const weight = page.getByRole('dialog', { name: 'Pick the weight', exact: true });
  await weight.getByRole('button', { name: 'Add 45 lb plate to each side' }).tap();
  await weight.getByRole('button', { name: 'Done', exact: true }).tap();
  await expect(weight).toHaveCount(0);
  const cell = view.getByTestId('reps-cell').first();
  await cell.tap();
  await expect(cell).toContainText('8');
  const more = page.getByRole('button', { name: 'More reps' });
  const b = await stillBox(more);
  return { view, cell, more, b, x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
const reps = (cell: Awaited<ReturnType<typeof openReps>>['cell']) => cell.textContent().then((t) => Number(t!.match(/\d+/)![0]));

test('slide off + and rest there: the reps stay, on screen and in the saved set', async ({ page }) => {
  const { view, cell, b, x, y } = await openReps(page);
  for (const dx of [-b.width * 1.5, -b.width * 0.3]) {
    await touchSwipe(page, { x, y, dx, dy: 0, stepMs: 20, restMs: LONG, captured: true });
    expect(await reps(cell)).toBe(8);
  }
  await page.getByRole('button', { name: 'Done', exact: true }).tap();
  await checkNext(page, view, 1);
  await expect(loggedRows(view)).toHaveCount(1);
  expect((await dbAll<{ reps?: number }>(page, 'sets')).map((s) => s.reps)).toEqual([8]);
});

test('slide off after the repeat began: it stops where the finger left, and the click adds nothing', async ({ page }) => {
  const { cell, more, b, x, y } = await openReps(page);
  // The mouse, held to what it pressed as a touch is: the browser's own moves and its own click.
  await page.evaluate(() => window.addEventListener('pointerdown', (e) => (e.target as Element).setPointerCapture(e.pointerId), true));
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect.poll(() => reps(cell)).toBeGreaterThan(9);
  await page.mouse.move(x - b.width * 1.5, y, { steps: 3 });
  const left = await reps(cell);
  await page.waitForTimeout(LONG);
  expect(await reps(cell)).toBe(left);
  await page.mouse.up();
  await page.waitForTimeout(100);
  expect(await reps(cell)).toBe(left);
  // A quick drag brings a click of its own: nothing either.
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - b.width * 1.5, y, { steps: 3 });
  await page.mouse.up();
  await page.waitForTimeout(100);
  expect(await reps(cell)).toBe(left);
  // A keyboard (or VoiceOver) press right after is a new one.
  await more.focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => reps(cell)).toBe(left + 1);
});

test('a still finger: a tap steps once, a wobble too, a hold repeats until it lifts', async ({ page }) => {
  const { cell, more, b, x, y } = await openReps(page);
  await more.tap();
  await expect.poll(() => reps(cell)).toBe(9);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 4, y + 5);
  await page.mouse.up();
  await expect.poll(() => reps(cell)).toBe(10);
  await page.touchscreen.tap(x, b.y + b.height - 0.5); // WebKit may send this lift to the element beside it
  await page.waitForTimeout(LONG);
  expect(await reps(cell)).toBe(11);
  await touchSwipe(page, { x, y, dx: 3, dy: 3, steps: 2, restMs: LONG, captured: true });
  const held = await reps(cell);
  expect(held).toBeGreaterThan(13);
  await page.waitForTimeout(500);
  expect(await reps(cell)).toBe(held);
});
