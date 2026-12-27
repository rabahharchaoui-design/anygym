// Issue 20: a focus area's sheet never closes on Done with nothing picked and nothing said. Done waits
// for a part, with the reason under it (as "Which days this week?" does); one tap on Close still leaves.
import { test, expect, type Page } from './fixtures';
import { dbAll, dbPut, watchErrors } from './workout-helpers';
import { largestText } from './helpers/largeText';

const REASON = 'Pick at least one part';
const sheetOf = (page: Page) => page.getByRole('dialog', { name: 'Arms focus' });
const done = (page: Page) => sheetOf(page).getByRole('button', { name: 'Done', exact: true });
const tile = (page: Page) => page.getByTestId('q-focus-arms');

async function openArms(page: Page) {
  await tile(page).tap();
  await expect(sheetOf(page)).toHaveAttribute('data-state', 'open');
}

/** A brand new phone, to the focus question. */
async function toFocus(page: Page) {
  await page.goto('./');
  await page.getByTestId('q-goal-muscle').tap();
  await page.getByTestId('intake-cta').getByRole('button', { name: 'Continue', exact: true }).tap();
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'units');
  await page.getByTestId('intake-cta').getByRole('button', { name: 'Continue', exact: true }).tap();
  await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'focus');
}

/** Nothing picked: Done waits and says why; a part wakes it without moving a row; Close leaves in one tap. */
async function waitsForAPart(page: Page) {
  await openArms(page);
  await expect(done(page)).toBeDisabled();
  await expect(sheetOf(page).getByRole('note')).toHaveText(REASON);
  await sheetOf(page).getByRole('button', { name: 'Close' }).tap();
  await expect(sheetOf(page)).toHaveCount(0);
  await expect(tile(page)).toHaveAttribute('aria-pressed', 'false');

  await openArms(page);
  const row = sheetOf(page).getByTestId('focus-part-biceps');
  const before = await row.boundingBox();
  await row.tap();
  await expect(done(page)).toBeEnabled();
  await expect(sheetOf(page).getByRole('note')).toHaveCount(0);
  // Polled: the row is still springing back from its own press (0.98 scale, ui/ChoiceCard.module.css).
  await expect.poll(async () => (await row.boundingBox())!.y).toBeCloseTo(before!.y, 0);
  // Unpicked again: back to waiting.
  await row.tap();
  await expect(done(page)).toBeDisabled();
  await row.tap();
  await done(page).tap();
  await expect(sheetOf(page)).toHaveCount(0);
  await expect(tile(page)).toHaveAttribute('aria-pressed', 'true');
}

test.describe('a brand new phone', () => {
  test.use({ intake: 'fresh' });

  test('intake: Done waits for a part and says so; a saved part can still be taken off @matrix', async ({ page }) => {
    const errors = watchErrors(page);
    await toFocus(page);
    await waitsForAPart(page);
    // Something was saved, so taking it off is a real change: Done keeps it.
    await openArms(page);
    await sheetOf(page).getByTestId('focus-part-biceps').tap();
    await expect(done(page)).toBeEnabled();
    await done(page).tap();
    await expect(sheetOf(page)).toHaveCount(0);
    await expect(tile(page)).toHaveAttribute('aria-pressed', 'false');
    expect(errors).toEqual([]);
  });

  test('largest text: the button, its reason and Close all fit @matrix', async ({ page }) => {
    await toFocus(page);
    await largestText(page);
    await openArms(page);
    const note = sheetOf(page).getByRole('note');
    await expect(note).toBeInViewport({ ratio: 1 });
    await expect(done(page)).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(await note.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await sheetOf(page).getByRole('button', { name: 'Close' }).tap();
    await expect(sheetOf(page)).toHaveCount(0);
  });
});

test('from Settings, Focus areas: the same sheet, the same rule @matrix', async ({ page }) => {
  await page.goto('./');
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const profile = (await dbAll<Record<string, unknown>>(page, 'profile'))[0] ?? { id: 'me' };
  await dbPut(page, { profile: [{ ...profile, intake: { goal: 'muscle', days: 3, place: 'full', experience: '1_2y' }, intakeDoneAt: Date.now() }] });
  await page.goto('./#/settings');
  await page.reload();
  await page.getByTestId('redo-focus').tap();
  await expect(tile(page)).toBeVisible();
  await waitsForAPart(page);
});
