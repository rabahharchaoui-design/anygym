import { expect, test, type Page } from './fixtures';
import { fullyShown, simulateSafeAreas } from './helpers/layout';
import { runRow } from './helpers/run';
import { stubTiles } from './helpers/tiles';
import { dbAll, dbPut, watchErrors } from './workout-helpers';

// Grok honesty audit 1220-0522 (MAJOR): a run whose first 15 s waited for a trusted GPS fix shows a time
// that includes them and a pace that leaves them out. With nothing dashed on the map the route caption
// never showed, so Time, Distance and Pace disagreed without a word. Now one plain line says so, on the
// finish screen and on the run's detail in History (lib/run/runNote.ts). The finish screen opens on the
// dev route (#/dev/run-summary/<id>?dev, VITE_DEV_PREVIEW=1 builds only).
// RUN15 (the owner, Dec 20): gap time is not moving time, so new runs hold no seconds and never show
// this line; these seeded rows are runs saved before RUN15 (heldSec stored, never rewritten).

test.beforeEach(({ browserName }) => test.skip(browserName !== 'webkit', 'iPhone sizes only (WebKit)'));

const DAY = 86_400_000;
const NOTE = 'The first 15 s waited for a GPS fix: they are in your time, not in your pace.';

async function opened(page: Page) {
  await simulateSafeAreas(page);
  await page.goto('./');
  await expect(page.getByTestId('tab-you')).toBeVisible();
  await expect.poll(async () => (await dbAll<{ isActive: boolean }>(page, 'gyms')).some((g) => g.isActive)).toBe(true);
}

/** A 1 km run (no gap, nothing dashed) saved with `heldSec` held seconds in its time. */
async function seed(page: Page, id: string, heldSec?: number) {
  const row = runRow(id, 1_000, Date.now() - DAY);
  await dbPut(page, { runs: [{ ...row, autoPauses: [], ...(heldSec ? { heldSec, movingSec: row.movingSec + heldSec } : {}) }] });
}

test('held seconds and nothing dashed: the finish screen and the run detail say so under the numbers @matrix', async ({ page }) => {
  test.skip(test.info().project.name === '320 floor', 'phones only');
  const errs = watchErrors(page);
  await stubTiles(page);
  await opened(page);
  await seed(page, 'held-15', 15);
  await page.goto('./?dev#/dev/run-summary/held-15');
  await expect(page.getByTestId('run-summary')).toBeVisible();
  for (const k of ['distance', 'time', 'pace']) await expect(page.getByTestId(`summary-${k}`)).toBeVisible();
  const note = page.getByTestId('run-note');
  await expect(note).toHaveText(NOTE);
  await note.scrollIntoViewIfNeeded();
  expect(await fullyShown(note)).toBe(true);
  await expect(page.getByTestId('summary-done')).toBeInViewport();

  await page.goto('./#/history/run/held-15');
  await expect(page.getByTestId('run-detail')).toBeVisible();
  await expect(page.getByTestId('run-detail').getByTestId('run-note')).toHaveText(NOTE);
  // The share card's label names the held seconds with the three numbers.
  await page.getByTestId('run-share-card').tap();
  await expect(page.getByTestId('run-share-preview')).toHaveAttribute('aria-label', /15 s of the time waited for GPS, not in the pace/);
  expect(errs).toEqual([]);
});

test('no held seconds and nothing dashed: no note', async ({ page }) => {
  test.skip(test.info().project.name !== 'iPhone 15', 'one phone');
  await stubTiles(page);
  await opened(page);
  await seed(page, 'held-none');
  await page.goto('./?dev#/dev/run-summary/held-none');
  await expect(page.getByTestId('summary-time')).toBeVisible();
  await expect(page.getByTestId('run-note')).toHaveCount(0);
});
