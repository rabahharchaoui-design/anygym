// Reduce Motion (SPEC 13.2, 23.3: "swaps movement for crossfades") while a finger is still down: a set row
// swiped left stays put and shows Delete in place; the same swipes open it and delete.
import { expect, test, type Locator, type Page } from './fixtures';
import { stillBox } from './helpers/touch';
import { checkNext, dbAll, exerciseView, loggedRows, quickWith, watchErrors } from './workout-helpers';

const transformOf = (l: Locator) => l.evaluate((el) => getComputedStyle(el).transform);
const HOME = /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/;

/** Barbell Back Squat at 135 lb with one set logged: its row, face, Delete and label. */
async function loggedRow(page: Page) {
  await quickWith(page, [['back squat', 'Barbell Back Squat']]);
  const view = exerciseView(page, 'barbell-back-squat');
  await view.getByTestId('weight-cell').first().tap();
  const weight = page.getByRole('dialog', { name: 'Pick the weight' });
  await weight.getByRole('button', { name: 'Add 45 lb plate to each side' }).tap();
  await weight.getByRole('button', { name: 'Done' }).tap();
  await expect(weight).toHaveCount(0);
  await checkNext(page, view, 1);
  const row = loggedRows(view).first();
  const del = row.getByTestId('swipe-delete');
  return { view, row, face: row.locator('[data-state="logged"]'), del, label: del.locator('span') };
}

/** Presses the row near its right end; the finger then goes to `share` of the row's width to the left. */
async function pressRow(page: Page, row: Locator) {
  const b = await stillBox(row);
  const from = { x: b.x + b.width - 24, y: b.y + b.height / 2 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  return { width: b.width, to: (share: number) => page.mouse.move(from.x - b.width * share, from.y, { steps: 6 }) };
}

test.describe('Reduce Motion on', () => {
  test.use({ reducedMotion: 'reduce' });

  test('a set row swiped left stays put, shows Delete in place, and still deletes', async ({ page }) => {
    const errors = watchErrors(page);
    const { view, row, face, del, label } = await loggedRow(page);
    const still = async (when: string) => {
      expect(await transformOf(face), `the row, ${when}`).toMatch(HOME);
      expect(await transformOf(label), `the Delete label, ${when}`).toMatch(HOME);
    };

    // A short swipe: Delete shows at the right end, over the row; let go, it stays to be tapped.
    let finger = await pressRow(page, row);
    await finger.to(0.35);
    await still('under a short swipe');
    await expect(del).toBeVisible();
    const part = (await del.boundingBox())!;
    expect(part.width).toBeGreaterThanOrEqual(80);
    expect(part.width).toBeLessThan(finger.width / 2);
    expect(await label.evaluate((el) => { const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }), 'the label is on top').toBe(true);
    // Past the point where letting go deletes, the red covers the row; back again, it does not.
    await finger.to(0.7);
    await still('under a full swipe');
    expect((await del.boundingBox())!.width).toBeCloseTo(finger.width, 0);
    await finger.to(0.35);
    expect((await del.boundingBox())!.width).toBeCloseTo(part.width, 0);
    await page.mouse.up();
    await still('open');
    await expect(row.getByRole('button', { name: 'Delete set 1' })).toBeVisible();
    expect(await dbAll(page, 'sets')).toHaveLength(1);

    // A tap on the open row closes it.
    const b = await stillBox(row);
    await page.mouse.click(b.x + 12, b.y + b.height / 2);
    await expect(del).toBeHidden();

    // Open, then Delete tapped: the set goes. Undo brings it back.
    finger = await pressRow(page, row);
    await finger.to(0.35);
    await page.mouse.up();
    await del.tap();
    await expect(loggedRows(view)).toHaveCount(0);
    await page.getByRole('button', { name: 'Undo' }).tap();
    await expect(loggedRows(view)).toHaveCount(1);
    await expect(del).toBeHidden();

    // A full swipe deletes on release.
    finger = await pressRow(page, row);
    await finger.to(0.7);
    await still('before the full swipe lets go');
    await page.mouse.up();
    await expect(loggedRows(view)).toHaveCount(0);
    await expect.poll(async () => (await dbAll(page, 'sets')).length).toBe(0);
    expect(errors).toEqual([]);
  });
});

test('Reduce Motion off: the set row and its Delete label follow the finger', async ({ page }) => {
  const { row, face, del, label } = await loggedRow(page);
  const x = (l: Locator) => l.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);
  const finger = await pressRow(page, row);
  await finger.to(0.5);
  expect(Math.abs((await x(face)) + finger.width * 0.5), 'the row is under the finger').toBeLessThanOrEqual(1);
  expect(await x(label)).toBeLessThan(-20);
  expect((await del.boundingBox())!.width).toBeCloseTo(finger.width, 0);
  await finger.to(0);
  await page.mouse.up();
  await expect(del).toBeHidden();
});
