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
/** The live screen's own time in whole seconds (the face the card must match). */
const faceSec = async (page: Page) => Math.floor(Number(await live(page).getAttribute('data-moving-sec')));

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
  // A long outage: it holds where the live screen holds, never more.
  // RUN15 (the owner, Dec 20): gap time is not moving time: once the wait is a gap (15 s) the face goes
  // back to the last position's time, so the card shows what it showed when the run was hidden.
  await page.clock.runFor(60_000);
  // The card was read at most a second after the last position (the clock runs while the screen hides).
  await expect.poll(() => cardSec(page)).toBeLessThanOrEqual(at); // RUN15 (the owner, Dec 20): gap time is not moving time
  const held = await cardSec(page);
  expect(held).toBeGreaterThanOrEqual(at - 1);
  await page.clock.runFor(10_000);
  expect(await cardSec(page)).toBe(held);
  // The card and the live screen agree to the second through the outage and after it.
  await page.getByTestId('run-going-open').tap();
  await expect(live(page)).toBeVisible();
  expect(await faceSec(page)).toBe(held);
  await page.getByTestId('live-hide').tap();
  expect(await cardSec(page)).toBe(held);
  // Positions come back: both count on from there, and still agree.
  await page.getByTestId('run-going-open').tap();
  await expect(live(page)).toBeVisible();
  await move(r, 2);
  const back = await faceSec(page);
  expect(back).toBeGreaterThan(held);
  await wake(page);
  await page.getByTestId('live-hide').tap();
  // The clock runs on while the screens switch: the card reads the live face, at most the second it took.
  const card = await cardSec(page);
  expect(card).toBeGreaterThanOrEqual(back);
  expect(card).toBeLessThanOrEqual(back + 1);
});
