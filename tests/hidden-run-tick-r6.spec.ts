import { expect, test, type Page } from './fixtures';
import { live, move, startRun, wake } from './helpers/run';

// PLAN R6 (8): a run left going behind the start screen. Its card ("Run in progress", distance and
// time) counts on with the same face tick as the live screen, also when no position comes (a GPS
// outage), so it never stands still and then jumps on "Back to the run".

test.use({ serviceWorkers: 'block', locale: 'en-GB' });

test.beforeEach(() => {
  test.skip(test.info().project.use.browserName !== 'webkit', 'WebKit iPhones');
});

/** The card's time in seconds ("0.05 km · 0:42"). */
const cardSec = async (page: Page) => {
  const text = (await page.getByTestId('run-going-readout').textContent()) ?? '';
  const clock = text.split('·')[1]!.trim().split(':').map(Number);
  return clock.reduce((sum, n) => sum * 60 + n, 0);
};

test('the hidden run card counts through a GPS outage, the same as the live screen', async ({ page, context }) => {
  const r = await startRun(page, context);
  await move(r, 4);
  await wake(page);
  await page.getByTestId('live-hide').tap();
  await expect(live(page)).toHaveCount(0);
  const at = await cardSec(page);
  // No position for a few seconds: the card still counts, second by second.
  await page.clock.runFor(4000);
  await expect.poll(() => cardSec(page)).toBeGreaterThanOrEqual(at + 3);
  // A long outage: it holds where the live screen holds (the counted time and 15 s), never more.
  await page.clock.runFor(60_000);
  await expect.poll(() => cardSec(page)).toBeGreaterThanOrEqual(at + 14);
  const held = await cardSec(page);
  expect(held).toBeLessThanOrEqual(at + 15);
  await page.clock.runFor(10_000);
  expect(await cardSec(page)).toBe(held);
  await page.getByTestId('run-going-open').tap();
  await expect(live(page)).toBeVisible();
  await page.getByTestId('live-hide').tap();
  expect(await cardSec(page)).toBe(held);
});
