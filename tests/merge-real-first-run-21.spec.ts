// Issue #21, still open: Restore, Merge on a new phone leaves two gyms named "My Gym". This walks the REAL
// first run: a new phone is sent to /welcome (no tabs, no Restore there), the place question cannot be
// skipped, and finishing the questions writes the place and equipment to the gym first start made. So by
// the time Restore can be reached that gym is never untouched. A first fix looked for an untouched gym and
// was taken out again: its spec used the fixtures' "intake done" flag, which skips all of this.
import { expect, test, type Page } from './fixtures';
import { bar185, dbAll, navIdle, seedFinished } from './workout-helpers';

test.use({ intake: 'fresh' });

type G = { id: string; name: string; isActive: boolean; place?: string };
const gyms = (page: Page) => dbAll<G>(page, 'gyms');

/** The questions answered on screen, from the first launch to You. */
async function firstRunToYou(page: Page) {
  await page.goto('./');
  await expect(page).toHaveURL(/#\/welcome$/);
  await expect(page.getByTestId('tab-you')).toHaveCount(0);
  const at = (step: string) => expect(page.getByTestId('intake')).toHaveAttribute('data-step', step);
  const next = page.getByTestId('intake-cta').locator('button[data-variant="primary"]');
  const steps: Array<[step: string, pick: string | null, then: 'next' | 'skip' | null]> = [
    ['goal', 'muscle', 'next'],
    ['units', null, 'next'],
    ['focus', 'balance', 'next'],
    ['experience', '3y', null],
    ['days', '5', null],
    ['weekdays', null, 'skip'],
    ['minutes', '60', null],
    ['place', 'full', null],
    ['equipment', null, 'next'],
    ['style', 'mix', null],
    ['cardio', 'little', 'next'],
    ['easyOn', null, 'skip'],
    ['exercises', null, 'skip'],
    ['about', null, 'skip'],
  ];
  for (const [step, pick, then] of steps) {
    await at(step);
    if (pick) await page.getByTestId(`q-${step}-${pick}`).tap();
    if (then === 'next') await next.tap();
    if (then === 'skip') await page.getByTestId('skip').tap();
  }
  await at('reveal');
  await navIdle(page);
  await page.getByTestId('reveal-cta').getByRole('button', { name: 'Looks good' }).tap();
  await expect(page).toHaveURL(/#\/$/);
  await page.getByTestId('welcome-tour').getByRole('button', { name: 'Skip' }).tap();
  await page.getByTestId('tab-you').tap();
  await expect(page.getByTestId('backup')).toBeVisible();
}

/** A new phone: nothing of the app left on it. */
async function newPhone(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        localStorage.clear();
        const req = indexedDB.deleteDatabase('anygym');
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      }),
  );
  await page.goto('about:blank');
}

test('issue 21: the real first run, then Restore and Merge of a one gym backup, leaves one My Gym', async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    for (const k of ['share', 'canShare']) Object.defineProperty(Navigator.prototype, k, { value: undefined, configurable: true });
  });
  // The old phone: one gym, one workout, backed up to a file.
  await firstRunToYou(page);
  await seedFinished(page, { 'barbell-incline-bench-press': [{ reps: 10, load: bar185 }] });
  expect(await gyms(page)).toMatchObject([{ name: 'My Gym', isActive: true, place: 'full' }]);
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup').tap()]);
  const file = await download.path();

  await newPhone(page);
  await firstRunToYou(page);
  expect(await gyms(page)).toHaveLength(1);
  expect(await dbAll(page, 'sessions')).toHaveLength(0);
  await page.getByTestId('restore-file').setInputFiles(file);
  await page.getByTestId('restore-merge').tap();
  await expect(page.getByText('Restored 1 workout')).toBeVisible();
  expect(await dbAll(page, 'sessions')).toHaveLength(1);
  const after = await gyms(page);
  expect(after.filter((g) => g.isActive)).toHaveLength(1);

  // Issue 21, not fixed: today there are two, and the restored one is not the active one. Only what follows
  // may fail (everything above is a real check). When the real path is fixed this test goes red as "expected
  // to fail, but passed": then remove this line.
  test.fail(true, 'issue 21: finishing the intake writes to the first gym, so Merge keeps it beside the restored one');
  expect(after.map((g) => g.name)).toEqual(['My Gym']);
});
