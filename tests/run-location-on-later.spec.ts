// Location is off when a run starts and comes on while it goes (Run tab audit, Dec 28). The seconds
// before the first recorded position are in the clock and in no split; one rough position that leads
// nowhere takes nothing from a run that keeps only its time.
import { expect, test, type Page } from './fixtures';
import { failWatches, fixOnNewest, heldGps, holdClock, holdFor, live, pocketSeen, wake } from './helpers/run';
import { playedIds, stubVoice } from './helpers/voice';

test.use({ serviceWorkers: 'block', locale: 'en-GB' });
test.skip(() => test.info().project.name !== 'iPhone 15', 'one WebKit phone: numbers and words, not layout');

/** A day after location-off timing went live: before it the run's note never says location was off (runNote.ts). */
const DAY = new Date('2027-01-05T08:00:00Z');

/** A run that starts with location off, its clock moved only by the test. */
async function startOff(page: Page) {
  await heldGps(page);
  await pocketSeen(page);
  await page.clock.install({ time: DAY });
  await page.goto('./#/run');
  await page.getByTestId('run-start').tap();
  await expect(live(page)).toBeVisible({ timeout: 8000 });
  await holdClock(page);
  await failWatches(page, 1);
  await expect(page.getByTestId('live-note')).toHaveText('Location is off · only your time is kept');
}
/** The page's clock runs by itself again (waking the screen needs it), and the run is ended. */
async function endRun(page: Page) {
  await page.clock.resume();
  await wake(page);
  await holdFor(page, page.getByTestId('live-end'), 1250);
}
const movingSec = async (page: Page) => Number(await live(page).getAttribute('data-moving-sec'));

test('location on after 30 s: kilometre 1 shows its own time, not "GPS gap"; the voice says the clock and no pace', async ({ page }) => {
  await stubVoice(page);
  await startOff(page);
  await page.clock.runFor(30_000);
  await fixOnNewest(page);
  // 5:33 a kilometre, a position every 5 s, for a little over two kilometres.
  for (let north = 15; north <= 2010; north += 15) {
    await page.clock.runFor(5000);
    await fixOnNewest(page, north);
  }
  await endRun(page);
  await expect(page.getByTestId('run-summary')).toHaveAttribute('data-verdict', 'ok');
  // The coach's clips: each kilometre and the end with the clock's time, and no pace the 30 s are missing from.
  await expect.poll(async () => (await playedIds(page)).slice(-6)).toContain('run_finished');
  await expect.poll(async () => (await playedIds(page)).at(-1), { message: 'the end is said in full' }).toMatch(/^sec/);
  const ids = await playedIds(page);
  expect(ids.join(' ')).toMatch(/n1 kilometer min6 sec\d+ n2 kilometers min11 sec\d+ run_finished n2 kilometers min1[12] sec\d+$/);
  expect(ids).not.toContain('pace');
  const splits = page.getByTestId('summary-splits').locator('li');
  await expect(splits).toHaveCount(2);
  await expect(splits.first()).toContainText(/Km 1.*5:3[2-4]/);
  await expect(page.getByTestId('run-summary')).not.toContainText('GPS gap');
  await expect(page.getByTestId('summary-splits')).toContainText('Best');
  const words = 'Location was off at the start: the first 30 s is in your time, not in your pace.';
  await expect(page.getByTestId('run-note')).toHaveText(words);
  await page.getByTestId('summary-done').tap();
  await page.goto('./#/history');
  await page.getByTestId('history-run-row').tap();
  await expect(page.getByTestId('run-detail').getByTestId('run-note')).toHaveText(words);
});

test('one rough position at 8:00 and nothing after it: the clock goes on and the time is kept', async ({ page }) => {
  await startOff(page);
  await page.clock.runFor(480_000);
  await fixOnNewest(page, 0, 40);
  const before = await movingSec(page);
  expect(before).toBeGreaterThanOrEqual(480);
  await page.clock.runFor(60_000);
  expect(await movingSec(page), 'the clock goes on').toBeGreaterThanOrEqual(before + 59);
  await endRun(page);
  await expect(page.getByTestId('run-summary')).toHaveAttribute('data-verdict', 'time-only');
  await expect(page.getByTestId('run-time-only')).toContainText(/9:0\d/);
  await page.getByTestId('summary-keep').tap();
  await page.goto('./#/history');
  await expect(page.getByTestId('history-run-row')).toContainText('Time only');
});
