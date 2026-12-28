// What the second review of the "Keep the set you deleted?" fix left: Back right after a question opened.
import { expect, test, type Page } from './fixtures';
import { waitOutCloseGuard } from './helpers/touch';
import { dbAll, exerciseView, loggedRows, logSets, squat, watchErrors } from './workout-helpers';

test.use({ finishAsk: 'ask' });
type S = { id: string; endedAt?: number };
const active = async (page: Page) => (await dbAll<S>(page, 'sessions')).filter((s) => s.endedAt === undefined);
const question = (page: Page) => page.getByRole('dialog', { name: 'Keep it deleted?' });
const discardAsk = (page: Page) => page.getByRole('dialog', { name: 'Discard workout?' });
const finish = (page: Page) => page.getByRole('button', { name: 'Finish', exact: true });
const card = (page: Page) => page.getByTestId('discard-empty');

/** One set logged and deleted, still inside its Undo window. */
async function logAndDelete(page: Page) {
  const view = await squat(page);
  await logSets(page, view, 1);
  await loggedRows(view).last().getByRole('button', { name: /Edit$/ }).tap();
  await page.getByRole('dialog', { name: 'Edit set' }).getByRole('button', { name: 'Delete set' }).tap();
  await expect(loggedRows(view)).toHaveCount(0);
  await expect.poll(async () => (await dbAll(page, 'tombstones')).length).toBe(1);
}
/** The app is closed inside the window and opened again on the workout. */
async function reopened(page: Page) {
  await page.reload();
  await expect(exerciseView(page, 'barbell-back-squat').getByTestId('set-todo').first()).toBeVisible();
}
async function today(page: Page) {
  await page.goto('about:blank');
  await page.goto('./');
  await expect(card(page)).toBeVisible();
}

/** The next dialog that opens gets a Back in the same moment, well inside the opening guard. */
const backAsItOpens = (page: Page) =>
  page.evaluate(() => {
    const seen = new MutationObserver(() => {
      if (!document.querySelector('[role="dialog"]')) return;
      seen.disconnect();
      window.addEventListener('popstate', () => void ((window as unknown as { __backed?: boolean }).__backed = true), { once: true });
      history.back();
    });
    seen.observe(document.body, { childList: true, subtree: true });
  });

for (const where of ['Today', 'Finish', 'Discard workout?'] as const) {
  test(`${where}: Back right as the question opens closes it, and the next Back is the screen's own`, async ({ page }) => {
    const errors = watchErrors(page);
    if (where === 'Discard workout?') await squat(page);
    else {
      await logAndDelete(page);
      await reopened(page);
    }
    if (where === 'Today') await today(page);
    const sheet = where === 'Discard workout?' ? discardAsk(page) : question(page);
    const button = where === 'Today' ? card(page) : finish(page);
    const url = page.url();
    await backAsItOpens(page);
    await button.tap();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __backed?: boolean }).__backed)).toBe(true); // it opened, and Back landed
    await waitOutCloseGuard(page);
    await expect(sheet).toHaveCount(0);
    expect(page.url()).toBe(url);
    expect(await active(page)).toHaveLength(1);
    // Its history step was its own: the question opens again, and one Back closes it again.
    await button.tap();
    await expect(sheet).toBeVisible();
    await waitOutCloseGuard(page);
    await page.evaluate(() => history.back());
    await expect(sheet).toHaveCount(0);
    expect(page.url()).toBe(url);
    expect(errors).toEqual([]);
  });
}
