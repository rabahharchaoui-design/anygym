// GOLDEN 9: the run journey. Start from Today, run, pause, resume, hold to end, keep it, find it in
// History, with a phone that moves (Playwright's position and the page's own clock, helpers/run.ts).
// Every number is worked out here from the positions the test reported, never with the app's own math.
import { expect, test, type Page } from '../fixtures';
import { simulateSafeAreas } from '../helpers/layout';
import { M_PER_DEG, PARK, SPEED, T0, firstFix, holdClock, holdOnClock, live, locationOff, move, pocketSeen, type Runner } from '../helpers/run';
import { dbAll } from '../workout-helpers';

test.describe.configure({ retries: 0 });
test.use({ serviceWorkers: 'block', locale: 'en-GB' }); // en-GB: kilometers

/** Meters along the reported latitudes: the route goes straight north, so only those count. */
const metersOf = (lats: number[]) => lats.slice(1).reduce((sum, lat, i) => sum + (lat - lats[i]!) * M_PER_DEG, 0);
/** The phone's clock, in seconds. */
const now = async (page: Page) => (await page.evaluate(() => Date.now())) / 1000;

/** "3:20" as 200. */
const toSec = (text: string) => text.split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
const read = async (page: Page, testId: string) => (await page.getByTestId(testId).textContent())!.trim();
const value = async (page: Page, field: string) => (await page.getByTestId(field).locator('[data-value]').textContent())!.trim();

/** A printed distance is cut to two decimals, and the app smooths the positions: within 1%, plus the cut. */
function expectKm(text: string, meters: number) {
  expect(text).toMatch(/^\d+\.\d\d$/);
  expect(Number(text), `${text} km for ${meters.toFixed(1)} m`).toBeGreaterThanOrEqual((meters * 0.99) / 1000 - 0.01);
  expect(Number(text), `${text} km for ${meters.toFixed(1)} m`).toBeLessThanOrEqual((meters * 1.01) / 1000);
}
/** A printed pace against the test's own seconds per km, within 2% (the smoothing above, and a whole second). */
function expectPace(text: string, perKm: number) {
  expect(text).toMatch(/^\d+:\d\d$/);
  expect(Math.abs(toSec(text) - perKm), `${text} per km, expected about ${perKm.toFixed(1)} s`).toBeLessThanOrEqual(perKm * 0.02);
}

/** From Today to the Run tab. */
async function runTab(page: Page) {
  await page.clock.install({ time: T0 });
  await page.goto('./');
  await page.getByRole('navigation').getByRole('link', { name: 'Run', exact: true }).tap();
  await expect(page.getByRole('heading', { level: 1, name: 'Run With Me' })).toBeVisible();
  await expect(page.getByTestId('run-start')).toBeVisible();
}
/**
 * Start, then the 3, 2, 1, GO in tenths of a second, so the live run is met as it begins. The clock is
 * held from the countdown on: only the test moves the time.
 */
async function start(page: Page) {
  await page.getByTestId('run-start').tap();
  await expect(page.getByTestId('run-countdown')).toBeVisible();
  await holdClock(page);
  for (let i = 0; i < 60 && (await live(page).count()) === 0; i++) await page.clock.runFor(100);
  await expect(live(page)).toBeVisible();
}
/** Runs `steps` positions, 5 s apart, and returns the latitudes the phone reported, the starting spot included. */
async function stretch(r: Runner, steps: number): Promise<number[]> {
  const lat = () => PARK.latitude + r.north / M_PER_DEG;
  const lats = [lat()];
  for (let i = 0; i < steps; i++) {
    await move(r, 1, 5, SPEED);
    lats.push(lat());
  }
  return lats;
}
/** The screen dims by itself after 10 s with no touch: one tap lights it, once the clock has moved a little. */
async function light(page: Page) {
  await expect(live(page)).toHaveAttribute('data-dim', 'dim');
  await page.getByTestId('live-dim').tap({ force: true });
  await expect(async () => {
    await page.clock.runFor(50);
    await expect(live(page)).toHaveAttribute('data-dim', 'lit', { timeout: 200 });
  }).toPass();
}
const history = async (page: Page) => {
  await page.getByRole('navigation').getByRole('link', { name: /History/ }).tap();
  await expect(page.getByTestId('history-run-row')).toHaveCount(1);
  return page.getByTestId('history-run-row');
};

test('golden: a run from Today, paused and resumed, is in History with the numbers of its summary', async ({ page, context }) => {
  test.setTimeout(120_000); // about 90 reported positions, each waited for
  await simulateSafeAreas(page);
  await pocketSeen(page);
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ ...PARK, accuracy: 5 });
  await runTab(page);
  await start(page);
  await firstFix(page, context);
  const r: Runner = { page, context, north: 0 };
  const from = await now(page);
  // Nothing is claimed before the run has moved.
  await expect(page.getByTestId('live-big')).toHaveText('0.00');
  expect(await value(page, 'live-small-pace')).toBe('--');

  const first = metersOf(await stretch(r, 40));
  await light(page);
  await expect(live(page)).toHaveAttribute('data-status', 'running');
  expectKm(await read(page, 'live-big'), first);
  const firstSec = (await now(page)) - from;
  expect(toSec(await value(page, 'live-small-time'))).toBe(Math.floor(firstSec));
  expectPace(await value(page, 'live-small-pace'), 1000 / SPEED);

  // Paused: moving on adds neither distance nor time.
  await page.getByTestId('live-pause').tap();
  await expect(live(page)).toHaveAttribute('data-status', 'paused');
  const pausedKm = await read(page, 'live-big');
  await stretch(r, 6);
  expect(await read(page, 'live-big')).toBe(pausedKm);
  expect(toSec(await value(page, 'live-small-time'))).toBe(Math.floor(firstSec));

  await page.getByTestId('live-resume').tap();
  await expect(live(page)).toHaveAttribute('data-status', 'running');
  // The first position after a pause is where the run goes on from: it adds nothing itself.
  await stretch(r, 1);
  const again = await now(page);
  const meters = first + metersOf(await stretch(r, 40));
  await light(page);
  expectKm(await read(page, 'live-big'), meters);

  await holdOnClock(page, page.getByTestId('live-end'), 1250);
  await expect(page.getByTestId('run-summary')).toHaveAttribute('data-verdict', 'ok');
  // The run went on while End was held, and ended when the hold was full: somewhere in those 1.25 s.
  const most = firstSec + ((await now(page)) - again);
  await page.clock.resume();
  await expect(page.getByTestId('summary-saved')).toHaveText('Run saved');
  const distance = await read(page, 'summary-distance');
  const time = await read(page, 'summary-time');
  const pace = await read(page, 'summary-pace');
  expectKm(distance, meters);
  expect(toSec(time)).toBeGreaterThanOrEqual(Math.floor(most - 1.25));
  expect(toSec(time)).toBeLessThanOrEqual(Math.floor(most));
  expectPace(pace, most / (meters / 1000));
  await page.getByTestId('summary-done').tap();
  await expect(page.getByTestId('run-summary')).toBeHidden();

  const check = async () => {
    const row = page.getByTestId('history-run-row');
    await expect(row).toHaveCount(1);
    await expect(row).toContainText(`${distance} km`);
    await expect(row).toContainText(time);
    await row.tap();
    await expect(page.getByTestId('run-detail')).toBeVisible();
    expect(await value(page, 'detail-distance')).toBe(distance);
    expect(await value(page, 'detail-time')).toBe(time);
    expect(await value(page, 'detail-pace')).toBe(pace);
  };
  await history(page);
  await check();
  const saved = await dbAll<{ id: string; endedAt?: number }>(page, 'runs');
  expect(saved).toHaveLength(1);
  expect(saved[0]!.endedAt).toBeDefined();

  // Closed and opened again: the same run, the same numbers, nothing written over it.
  await page.goto('./#/history');
  await page.reload();
  await check();
  expect(await dbAll(page, 'runs')).toEqual(saved);
});

test('golden: a run with location refused is a timed run, and says so in the summary and in History', async ({ page }) => {
  await simulateSafeAreas(page);
  await pocketSeen(page);
  await locationOff(page);
  await runTab(page);
  await start(page);

  const from = await now(page); // within a tenth of a second of the run's own start
  await page.clock.runFor(75_000);
  await light(page);
  await expect(page.getByTestId('live-big')).toHaveText('--');
  expect(await value(page, 'live-small-pace')).toBe('--');
  const ran = (await now(page)) - from;
  const shown = toSec(await value(page, 'live-small-time'));
  expect(shown).toBeGreaterThanOrEqual(Math.floor(ran));
  expect(shown).toBeLessThanOrEqual(Math.floor(ran + 0.1));

  await holdOnClock(page, page.getByTestId('live-end'), 1250);
  await expect(page.getByTestId('summary-plain')).toHaveText('Location was off');
  const most = (await now(page)) - from + 0.1;
  await page.clock.resume();
  const time = await value(page, 'run-time-only');
  expect(toSec(time)).toBeGreaterThanOrEqual(Math.floor(most - 1.35));
  expect(toSec(time)).toBeLessThanOrEqual(Math.floor(most));
  await page.getByTestId('summary-keep').tap();
  await expect(page.getByTestId('run-summary')).toBeHidden();

  const row = await history(page);
  await expect(row).toContainText(time);
  await expect(row).toContainText('Time only');
  await page.reload();
  await expect(row).toContainText(time);
  await expect(row).toContainText('Time only');
});
