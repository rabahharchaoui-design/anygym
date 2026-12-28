// "Keep the set you deleted?" with a second copy of the app open, and under a double tap. The question
// belongs to the workout it was asked about: an answer never touches another one, and it goes away
// when that workout does (never "You tapped Undo" when nobody did, never a button that does nothing).
import { expect, test, type Page } from './fixtures';
import { TAP_GUARD_MS } from '../src/hooks/useTapGuard';
import { asDoubleTap, doubleTap, pageDoubleTap, waitOutCloseGuard } from './helpers/touch';
import { dbAll, exerciseView, loggedRows, logSets, squat, watchErrors } from './workout-helpers';

test.use({ finishAsk: 'ask' });
type S = { id: string; endedAt?: number; exerciseIds?: string[] };
const active = async (page: Page) => (await dbAll<S>(page, 'sessions')).filter((s) => s.endedAt === undefined);
const question = (page: Page) => page.getByRole('dialog', { name: 'Keep it deleted?' });
const finish = (page: Page) => page.getByRole('button', { name: 'Finish', exact: true });
const card = (page: Page) => page.getByTestId('discard-empty');

/** One set logged and deleted, the app reopened inside the Undo window, on the workout. */
async function setup(page: Page) {
  const view = await squat(page);
  await logSets(page, view, 1);
  await loggedRows(view).last().getByRole('button', { name: /Edit$/ }).tap();
  await page.getByRole('dialog', { name: 'Edit set' }).getByRole('button', { name: 'Delete set' }).tap();
  await expect(loggedRows(view)).toHaveCount(0);
  await expect.poll(async () => (await dbAll(page, 'tombstones')).length).toBe(1);
  await page.reload();
  await expect(exerciseView(page, 'barbell-back-squat').getByTestId('set-todo').first()).toBeVisible();
}
async function today(page: Page) {
  await page.goto('about:blank');
  await page.goto('./');
  await expect(card(page)).toBeVisible();
}
/** Copy B, on Today: discards the workout, and starts another one when asked to. Its id, or ''. */
async function otherCopy(b: Page, starts: boolean): Promise<string> {
  await today(b);
  await card(b).tap();
  await expect(question(b)).toBeVisible();
  await waitOutCloseGuard(b);
  await question(b).getByRole('button', { name: 'Keep it deleted' }).tap();
  await expect(b.getByText('Empty workout discarded')).toBeVisible();
  if (!starts) return '';
  await b.getByTestId('quick-card').tap();
  await expect(b).toHaveURL(/#\/workout\//);
  await expect.poll(async () => (await active(b)).length).toBe(1);
  return (await active(b))[0]!.id;
}

for (const starts of [false, true]) {
  const what = starts ? 'discards the workout and starts another' : 'discards the workout';
  test(`Today: another copy ${what} while this one asks: the question goes, nothing else is touched`, async ({ page, context }) => {
    await setup(page);
    await today(page);
    await card(page).tap();
    await expect(question(page)).toContainText('Keep the set you deleted?');
    const second = await otherCopy(await context.newPage(), starts);
    await page.bringToFront();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(card(page)).toHaveCount(starts ? 1 : 0);
    expect((await active(page)).map((s) => s.id)).toEqual(starts ? [second] : []);
    await expect(page.getByText('You tapped Undo')).toHaveCount(0);
  });

  test(`Finish: another copy ${what} while this one asks: this one goes to Today, nothing else is touched`, async ({ page, context }) => {
    await setup(page);
    await finish(page).tap();
    await expect(question(page)).toBeVisible();
    const second = await otherCopy(await context.newPage(), starts);
    await page.bringToFront();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(/#\/$/);
    await expect(card(page)).toHaveCount(starts ? 1 : 0);
    expect((await active(page)).map((s) => s.id)).toEqual(starts ? [second] : []);
    await expect(page.getByText('It has sets now')).toHaveCount(0);
  });
}

test('Today: the answer is for the workout asked about, even when tapped before this copy knows it is gone', async ({ page, context }) => {
  await setup(page);
  await today(page);
  await card(page).tap();
  await expect(question(page)).toBeVisible();
  await waitOutCloseGuard(page);
  const b = await context.newPage();
  await b.goto('./');
  await expect(card(b)).toBeVisible();
  // In one go: the workout is replaced in the database behind the app's back (no change is announced), then the tap.
  const [old] = await active(page);
  await b.evaluate(
    ({ old }) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('anygym');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const tx = req.result.transaction(['sessions', 'tombstones', 'submissions'], 'readwrite');
          tx.objectStore('sessions').delete(old.id);
          tx.objectStore('sessions').put({ ...old, id: 'second' });
          tx.objectStore('tombstones').clear();
          tx.objectStore('submissions').clear();
          tx.oncomplete = () => (req.result.close(), resolve());
          tx.onerror = () => reject(tx.error);
        };
      }),
    { old: old! },
  );
  await page.bringToFront();
  await question(page).getByRole('button', { name: 'Keep it deleted' }).tap();
  await expect(page.getByText('That workout is already finished')).toBeVisible();
  expect((await active(page)).map((s) => s.id)).toEqual(['second']);
});

for (const where of ['Today', 'Finish'] as const) {
  test(`${where}: a double tap opens the question and leaves it open`, async ({ page }) => {
    const errors = watchErrors(page);
    await setup(page);
    if (where === 'Today') await today(page);
    const button = where === 'Today' ? card(page) : finish(page);
    const close = async () => {
      await waitOutCloseGuard(page);
      if (await question(page).count()) await page.keyboard.press('Escape');
      await expect(question(page)).toHaveCount(0);
      await waitOutCloseGuard(page);
    };
    // Keep the first one a real touch on each question (Playwright's touchscreen): it is the only one here where the
    // browser itself makes the clicks. Then slower ones, made by the page in WebKit, up to the edge of the guard on
    // the page's own clock.
    // Taps the page saw further apart than the guard are two taps, not a double tap: that try is done again.
    for (const [taps, gap] of [[doubleTap, 80], [pageDoubleTap, 200], [pageDoubleTap, TAP_GUARD_MS - 30]] as const) {
      await asDoubleTap(() => taps(page, button, gap), close);
      await expect(question(page)).toHaveAttribute('data-state', 'open');
      await waitOutCloseGuard(page);
      await expect(question(page), `gap ${gap}`).toHaveCount(1);
      await close();
    }
    expect(await active(page)).toHaveLength(1);
    expect(errors).toEqual([]);
  });
}
