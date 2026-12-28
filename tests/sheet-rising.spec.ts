// A sheet cannot be dragged until it has risen into place (src/ui/Sheet.tsx). Before, a finger down on a
// sheet still rising stopped it part way up: the second half of a double tap on a button whose sheet was
// replaced by the next one. Once it is in place, a pull works exactly as before.
import { expect, test, type Page } from './fixtures';
import { doubleTap, waitOutCloseGuard } from './helpers/touch';
import { exerciseView, loggedRows, logSets, squat } from './workout-helpers';

test.use({ finishAsk: 'ask' });
const finish = (page: Page) => page.getByRole('button', { name: 'Finish', exact: true });
const discardAsk = (page: Page) => page.getByRole('dialog', { name: 'Discard workout?' });
/** How far the open sheet is from its place, in px. */
const off = (page: Page) => discardAsk(page).evaluate((el) => Math.round(new DOMMatrix(getComputedStyle(el).transform).m42));

test('a second tap while the next sheet rises: it still rises all the way, and its button works', async ({ page }) => {
  const view = await squat(page);
  await logSets(page, view, 1);
  await loggedRows(view).last().getByRole('button', { name: /Edit$/ }).tap();
  await page.getByRole('dialog', { name: 'Edit set' }).getByRole('button', { name: 'Delete set' }).tap();
  await expect(loggedRows(view)).toHaveCount(0);
  await page.reload();
  await expect(exerciseView(page, 'barbell-back-squat').getByTestId('set-todo').first()).toBeVisible();
  await finish(page).tap();
  const keep = page.getByRole('dialog', { name: 'Keep it deleted?' }).getByRole('button', { name: 'Keep it deleted' });
  await expect(keep).toBeVisible();
  await waitOutCloseGuard(page);
  await doubleTap(page, keep);
  await expect(discardAsk(page)).toHaveAttribute('data-state', 'open');
  await expect.poll(() => off(page)).toBe(0);
  await discardAsk(page).getByRole('button', { name: 'Discard', exact: true }).tap();
  await expect(page.getByText('Empty workout discarded')).toBeVisible();
});

test('in place: a short pull springs back, a long pull on its words closes it', async ({ page }) => {
  await squat(page);
  await finish(page).tap();
  await expect(discardAsk(page)).toHaveAttribute('data-state', 'open');
  const words = (await discardAsk(page).getByRole('heading').boundingBox())!;
  const h = (await discardAsk(page).boundingBox())!.height;
  const x = words.x + words.width / 2;
  const y = words.y + words.height / 2;
  const pull = async (dy: number, steps: number) => {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + dy, { steps });
    // It follows the finger.
    await expect.poll(() => off(page)).toBeGreaterThan(dy / 2);
    // The finger rests, so the release is a pull and not a flick.
    await page.evaluate(() => new Promise((r) => setTimeout(r, 200)));
    await page.mouse.up();
  };
  await pull(h * 0.2, 12);
  await expect.poll(() => off(page)).toBe(0);
  await expect(discardAsk(page)).toBeVisible();
  await pull(h * 0.5, 12);
  await expect(discardAsk(page)).toHaveCount(0);
  await expect(finish(page)).toBeVisible();
});
