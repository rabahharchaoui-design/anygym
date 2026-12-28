// A finger that holds + or − and slides off has let go of it: the repeat stops there. A touch stays captured by
// the button it went down on, so no pointerleave said so, and the reps ran on (8 to 17 in a second).
import { expect, test, type Page } from './fixtures';
import { captureMouse, mouseDrag, otherFinger, wobbleTap } from './helpers/pressHold';
import { stillBox } from './helpers/touch';
import { touchSwipe } from './helpers/touchSwipe';
import { checkNext, dbAll, exerciseView, loggedRows, pagePast, quickWith } from './workout-helpers';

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
/** The reps once the finger is gone: a step made just before that shows a frame or two later (the next step would come after 90 ms). */
const repsAfter = async (page: Page, cell: Parameters<typeof reps>[0]) => {
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done)))));
  return reps(cell);
};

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
  await captureMouse(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect.poll(() => reps(cell)).toBeGreaterThan(9);
  await page.mouse.move(x - b.width * 1.5, y, { steps: 3 });
  const left = await repsAfter(page, cell);
  await pagePast(page, LONG);
  expect(await reps(cell)).toBe(left);
  await page.mouse.up();
  await pagePast(page, 100);
  expect(await reps(cell)).toBe(left);
  // A quick drag brings a click of its own: nothing either.
  await mouseDrag(page, x, y, [-b.width * 1.5, 0]);
  await pagePast(page, 100);
  expect(await reps(cell)).toBe(left);
  // A keyboard (or VoiceOver) press right after is a new one.
  await more.focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => reps(cell)).toBe(left + 1);
});

test('a still finger: a tap steps once, a wobble too, a hold repeats until it lifts @matrix', async ({ page }) => {
  const { cell, more, b, x, y } = await openReps(page);
  await more.tap();
  await expect.poll(() => reps(cell)).toBe(9);
  await wobbleTap(page, x, y, 4, 5);
  await expect.poll(() => reps(cell)).toBe(10);
  await page.touchscreen.tap(x, b.y + b.height - 0.5); // WebKit may send this lift to the element beside it
  await pagePast(page, LONG);
  expect(await reps(cell)).toBe(11);
  await touchSwipe(page, { x, y, dx: 3, dy: 3, steps: 2, restMs: LONG, captured: true });
  const held = await repsAfter(page, cell);
  expect(held).toBeGreaterThan(13);
  await pagePast(page, 500);
  expect(await reps(cell)).toBe(held);
});

test('a tap that wobbles 11 or 13 px inside + counts once each @matrix', async ({ page }) => {
  const { cell, x, y } = await openReps(page);
  await captureMouse(page);
  for (const [dx, want] of [[11, 9], [-13, 10]] as const) {
    await wobbleTap(page, x, y, dx);
    await expect.poll(() => reps(cell)).toBe(want);
    await pagePast(page, LONG);
    expect(await reps(cell)).toBe(want);
  }
});

test('a slow tap that wobbles 11 px, any way, on + is not taken for a scroll: it counts once @matrix', async ({ page }) => {
  const { cell, x, y } = await openReps(page);
  await captureMouse(page);
  for (const [i, [dx, dy]] of ([[11, 0], [0, 11], [0, -11]] as const).entries()) {
    await wobbleTap(page, x, y, dx, dy, 60);
    await expect.poll(() => reps(cell)).toBe(9 + i);
  }
});

test('a finger that leaves + and comes back counts once; a repeat that already stepped adds nothing on release @matrix', async ({ page }) => {
  const { cell, b, x, y } = await openReps(page);
  await captureMouse(page);
  await mouseDrag(page, x, y, [-b.width * 1.5, 0], [0, 0]);
  await expect.poll(() => reps(cell)).toBe(9);
  await page.mouse.down();
  await expect.poll(() => reps(cell)).toBeGreaterThan(10);
  await page.mouse.move(x + 13, y, { steps: 3 });
  const left = await repsAfter(page, cell);
  await page.mouse.up();
  await pagePast(page, LONG);
  expect(await reps(cell)).toBe(left);
});

test('a finger resting on − never spoils a tap or a hold on + @matrix', async ({ page }) => {
  const { cell, x, y } = await openReps(page);
  await captureMouse(page);
  const less = page.getByRole('button', { name: 'Fewer reps' });
  await otherFinger(less, 'pointerdown');
  await otherFinger(less, 'pointermove', 15); // its own hold is over: − never repeats here
  await page.mouse.move(x, y);
  await page.mouse.down();
  await otherFinger(less, 'pointermove', 30);
  await page.mouse.up();
  await expect.poll(() => reps(cell)).toBe(9);
  await page.mouse.down();
  await expect.poll(() => reps(cell)).toBeGreaterThan(10);
  await otherFinger(less, 'pointermove', 60);
  await otherFinger(less, 'pointerup', 60);
  const then = await reps(cell);
  await expect.poll(() => reps(cell)).toBeGreaterThan(then + 1);
  await page.mouse.up();
});
