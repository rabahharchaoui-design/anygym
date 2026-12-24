// Grok run audit Dec 24: on the run start screen, indoors with location allowed, no position comes
// within the 20 s timeout and the chip says "No GPS signal". Try again must really try again: the
// chip goes back to "Finding GPS" at once on a fresh watch, and the first position makes it ready.
// The phone's location is stubbed here so the test decides when (and whether) a position comes.
import { expect, test, type Page } from './fixtures';
import { pocketSeen } from './helpers/run';

test.skip(() => test.info().project.name !== 'iPhone 15', 'one WebKit phone: GPS chip states, not layout');

type Win = { __geo: { ok: PositionCallback[]; fail: PositionErrorCallback[]; cleared: number[] } };

/** Location allowed, and a watch that answers only when the test says so. */
async function heldGps(page: Page) {
  await page.addInitScript(() => {
    const g: Win['__geo'] = { ok: [], fail: [], cleared: [] };
    (window as unknown as Win).__geo = g;
    const geolocation = {
      watchPosition: (ok: PositionCallback, fail: PositionErrorCallback) => (g.ok.push(ok), g.fail.push(fail), g.ok.length),
      clearWatch: (id: number) => void g.cleared.push(id),
      getCurrentPosition: () => undefined,
    };
    Object.defineProperty(Navigator.prototype, 'geolocation', { configurable: true, get: () => geolocation });
    const status = { state: 'granted', addEventListener: () => undefined, removeEventListener: () => undefined };
    Object.defineProperty(Navigator.prototype, 'permissions', { configurable: true, get: () => ({ query: () => Promise.resolve(status) }) });
  });
}
const watches = (page: Page) => page.evaluate(() => (window as unknown as Win).__geo.ok.length);
const timeOutAll = (page: Page) =>
  page.evaluate(() => (window as unknown as Win).__geo.fail.forEach((f) => f({ code: 3, message: 'timeout', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 } as GeolocationPositionError)));
const fixOnNewest = (page: Page) =>
  page.evaluate(() => {
    const g = (window as unknown as Win).__geo;
    g.ok[g.ok.length - 1]!({ coords: { latitude: 40.7812, longitude: -73.9665, accuracy: 8 }, timestamp: Date.now() } as GeolocationPosition);
  });

test('No GPS signal, then Try again: back on Finding GPS at once, on a fresh watch, and ready at the first position', async ({ page }) => {
  await heldGps(page);
  await pocketSeen(page);
  await page.goto('./#/run');
  const chip = page.getByTestId('gps-chip');
  await expect(chip).toHaveAttribute('data-status', 'searching');
  await expect.poll(() => watches(page)).toBe(1);

  await timeOutAll(page);
  await expect(chip).toHaveAttribute('data-status', 'no-signal');
  await expect(chip).toContainText('No GPS signal');

  await chip.tap();
  await page.getByTestId('gps-sheet').getByTestId('gps-retry').tap();
  await expect(page.getByTestId('gps-sheet')).toBeHidden();
  await expect(chip, 'Try again shows it is looking again').toHaveAttribute('data-status', 'searching');
  await expect(chip).toContainText('Finding GPS');
  expect(await watches(page), 'a fresh watch').toBe(2);

  await fixOnNewest(page);
  await expect(chip).toHaveAttribute('data-status', 'good');
  await expect(page.getByTestId('run-dot')).toBeVisible();
});
