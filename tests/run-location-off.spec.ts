// First-time user review, Dec 26 (items 1 and 2): location off, the start screen says "You can still
// start", and the run then stood at 0:00 for as long as it lasted and blamed the phone. A run with
// location off is timed: the clock runs from GO, only the time is shown and kept, in plain words.
import { expect, test, type Page } from './fixtures';
import { holdFor, live, pocketSeen, T0, wake } from './helpers/run';
import { checkLayout, simulateSafeAreas } from './helpers/layout';
import { largestTextExact } from './helpers/largeText';

/** Location refused: every watch answers "denied" at once, as an iPhone with location off does. */
async function locationOff(page: Page) {
  await page.addInitScript(() => {
    const geolocation = {
      watchPosition: (_ok: PositionCallback, fail: PositionErrorCallback) => (setTimeout(() => fail({ code: 1, message: 'denied', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 } as GeolocationPositionError), 0), 1),
      clearWatch: () => undefined,
      getCurrentPosition: () => undefined,
    };
    Object.defineProperty(Navigator.prototype, 'geolocation', { configurable: true, get: () => geolocation });
    const status = { state: 'denied', addEventListener: () => undefined, removeEventListener: () => undefined };
    Object.defineProperty(Navigator.prototype, 'permissions', { configurable: true, get: () => ({ query: () => Promise.resolve(status) }) });
  });
}

test('location off: the clock runs from GO, and the summary and History show the time alone and say why @matrix', async ({ page }) => {
  await simulateSafeAreas(page);
  await locationOff(page);
  await pocketSeen(page);
  await page.clock.install({ time: T0 });
  await page.goto('./#/run');
  await expect(page.getByTestId('run-location-off')).toContainText('You can still start.');
  await page.getByTestId('run-start').tap();
  await expect(live(page)).toBeVisible({ timeout: 8000 });

  await page.clock.runFor(65_000);
  await expect.poll(async () => Number(await live(page).getAttribute('data-moving-sec')), { message: 'the clock counts' }).toBeGreaterThanOrEqual(65);
  await wake(page);
  await expect(page.getByTestId('live-note')).toHaveText('Location is off for AnyGym');
  await expect(page.getByTestId('live-big'), 'no distance is known: the honest blank, not 0.00').toHaveText('--');
  await expect(page.getByTestId('live-small-time')).toContainText(/1:\d\d/);

  await holdFor(page, page.getByTestId('live-end'), 1250);
  const summary = page.getByTestId('run-summary');
  await expect(summary).toHaveAttribute('data-verdict', 'time-only');
  await expect(page.getByTestId('summary-plain')).toHaveText('Location was off');
  await expect(page.getByTestId('run-time-only')).toContainText(/1:\d\d/);
  await expect(summary).toContainText('only the time was kept: no distance, pace or route');
  await expect(summary).not.toContainText('never found a position');
  await expect(summary, 'nothing to try again on a finished run').not.toContainText('Try again');
  await expect(summary.getByRole('listitem').first()).toBeVisible();
  await checkLayout(page, { primary: page.getByTestId('summary-keep') });
  // The title is never pushed off the top, also at the largest text on a small phone (it scrolls then).
  await largestTextExact(page);
  await page.getByTestId('summary-plain').evaluate((el) => el.parentElement!.scrollTo(0, 0));
  await expect(page.getByTestId('summary-plain')).toBeInViewport({ ratio: 1 });

  await page.getByTestId('summary-keep').tap();
  await page.goto('./#/history');
  const row = page.getByTestId('history-run-row');
  await expect(row).toContainText(/1:\d\d/);
  await expect(row).toContainText('Time only');
  await row.tap();
  await expect(page.getByTestId('run-detail-plain')).toContainText('Location was off for AnyGym');
});
