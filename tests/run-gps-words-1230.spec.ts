// Audit, Dec 30 (RUN15, SPEC 12.2): when a wait for GPS becomes a gap the clock goes back to the last
// position. The numbers page says "GPS lost · time on hold" at that moment; so must the map page's
// row of numbers and the card of a hidden run, and the words must fit on the small phone at large text.
import { mkdirSync } from 'node:fs';
import { expect, test, type Locator, type Page } from './fixtures';
import { largestTextExact } from './helpers/largeText';
import { failWatches, fix, fixOnNewest, heldGps, holdClock, live, move, pocketSeen, startRun, T0, wakeHeld, type Runner } from './helpers/run';
import { stubTiles } from './helpers/tiles';

const WORDS = 'GPS lost · time on hold';
const SHOTS = process.env.SHOTS_GPS_WORDS;

test.use({ serviceWorkers: 'block', locale: 'en-GB' });
test.skip(() => !test.info().project.name.startsWith('iPhone'), 'the three iPhones');

async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${name}-${test.info().project.name.replace(/ /g, '-')}.png` });
}

const seconds = (text: string) => text.match(/(\d+(?::\d\d)+)/)![1]!.split(':').reduce((sum, n) => sum * 60 + Number(n), 0);

/** Second by second through a lost signal: the clock steps back once, and at that moment the words are there. */
async function throughTheGap(page: Page, numbers: Locator, words: Locator, said = WORDS) {
  let seen = seconds(await numbers.innerText());
  let back = 0;
  for (let s = 0; s < 20; s++) {
    await page.clock.runFor(1000);
    const now = seconds(await numbers.innerText());
    if (now < seen) {
      back++;
      await expect(words, 'the step back is never without its words').toHaveText(said, { timeout: 1000 });
    } else if (!back) await expect(words, 'no words while the clock counts').toBeEmpty();
    seen = now;
  }
  expect(back, 'one step back').toBe(1);
}

const box = async (l: Locator) => (await l.boundingBox())!;

/** The words are whole, inside `card`, over the numbers, and the page does not scroll sideways. */
async function wordsFit(page: Page, words: Locator, card: Locator, numbers: Locator) {
  const [w, c, n] = [await box(words), await box(card), await box(numbers)];
  expect(w.x).toBeGreaterThanOrEqual(0);
  expect(w.x + w.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(w.y).toBeGreaterThanOrEqual(c.y);
  expect(w.y + w.height, 'over the numbers, not on them').toBeLessThanOrEqual(n.y + 0.5);
  expect(await words.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
}

test('map page: the words come with the step back, fit over the numbers, and go when GPS returns', async ({ page, context }) => {
  await stubTiles(page);
  const r: Runner = await startRun(page, context);
  await move(r, 4);
  await holdClock(page);
  await wakeHeld(page);
  await page.getByTestId('live-dot-1').tap();
  await expect(live(page)).toHaveAttribute('data-page', '1');
  const readout = page.getByTestId('live-map-readout');
  const stats = page.getByTestId('live-map-stats');
  const words = page.getByTestId('live-map-note');
  await expect.poll(async () => Math.abs((await box(readout)).x), { message: 'the page has settled' }).toBeLessThan(0.5);
  await wakeHeld(page);
  await shot(page, 'map-running');
  const quiet = await box(readout);
  await page.clock.runFor(20_000);
  await wakeHeld(page);
  if (SHOTS) await expect(page.getByTestId('live-dim')).toHaveCSS('opacity', '0');
  await shot(page, 'map-gps-lost');
  r.north += 60;
  await fix(r);
  await expect(words).toBeEmpty();
  const numbersAt = await box(stats);
  expect((await box(readout)).height, 'no room is kept for words that are not there').toBeCloseTo(quiet.height, 0);

  await throughTheGap(page, readout, words);
  expect(await box(stats), 'the numbers stay where they were').toEqual(numbersAt);

  for (const large of [false, true]) {
    if (large) await largestTextExact(page);
    await wakeHeld(page);
    await wordsFit(page, words, readout, stats);
    const r0 = await box(readout);
    expect(r0.y + r0.height, 'clear of Pause and End').toBeLessThanOrEqual((await box(page.getByTestId('live-controls'))).y + 0.5);
    const credit = await box(page.getByTestId('map-credit'));
    await expect.poll(async () => credit.y + credit.height - (await box(readout)).y, { message: 'the map credit is over the row' }).toBeLessThanOrEqual(0.5);
    await shot(page, large ? 'map-gps-lost-large-text' : 'map-gps-lost-again');
  }

  // Paused by hand: the same line as on the numbers page.
  await page.getByTestId('live-pause').tap();
  await expect(words).toHaveText('Paused');
});

test('hidden run: the card says the time is on hold when its clock steps back, and only then', async ({ page, context }) => {
  await stubTiles(page);
  const r: Runner = await startRun(page, context);
  await move(r, 4);
  await holdClock(page);
  await wakeHeld(page);
  await page.getByTestId('live-hide').tap();
  await expect(live(page)).toHaveCount(0);
  const card = page.getByTestId('run-going');
  const numbers = page.getByTestId('run-going-readout');
  const words = page.getByTestId('run-going-note');
  await shot(page, 'card-running');
  const [numbersAt, buttonAt] = [await box(numbers), await box(page.getByTestId('run-going-open'))];
  if (SHOTS) {
    await page.clock.runFor(20_000);
    await shot(page, 'card-gps-lost');
    r.north += 60;
    await context.setGeolocation({ latitude: 40.7812 + r.north / 111_195, longitude: -73.9665, accuracy: 5 });
  }

  await throughTheGap(page, numbers, words);
  expect((await box(numbers)).y, 'the numbers stay where they were').toBeCloseTo(numbersAt.y, 0);
  expect(await box(page.getByTestId('run-going-open'))).toEqual(buttonAt);
  await wordsFit(page, words, card, numbers);
  await largestTextExact(page);
  await wordsFit(page, words, card, numbers);
  await shot(page, 'card-gps-lost-large-text');
  await expect(page.getByTestId('run-going-open')).toBeInViewport({ ratio: 1 });

  // Paused by hand is said by the card's title already: no second line of it.
  await page.getByTestId('run-going-open').tap();
  await expect(live(page)).toBeVisible();
  await page.getByTestId('live-pause').tap();
  await page.getByTestId('live-hide').tap();
  await expect(card).toContainText('Run paused');
  await expect(words).toBeEmpty();
});

test('hidden run, location refused while it goes: the card says so when its clock steps back', async ({ page }) => {
  await stubTiles(page);
  await heldGps(page);
  await pocketSeen(page);
  await page.clock.install({ time: T0 });
  await page.goto('./#/run');
  await page.getByTestId('run-start').tap();
  await expect(live(page)).toBeVisible({ timeout: 8000 });
  await holdClock(page);
  for (let north = 0; north <= 120; north += 15) {
    await fixOnNewest(page, north);
    await page.clock.runFor(5000);
  }
  await wakeHeld(page);
  await page.getByTestId('live-hide').tap();
  const numbers = page.getByTestId('run-going-readout');
  const words = page.getByTestId('run-going-note');
  await expect(numbers).toBeVisible();
  await failWatches(page, 1);
  await throughTheGap(page, numbers, words, 'Location is off for AnyGym');
  await shot(page, 'card-location-off');
  // The narrowest phone too, at the largest text.
  await page.setViewportSize({ width: 320, height: 568 });
  await largestTextExact(page);
  await wordsFit(page, words, page.getByTestId('run-going'), numbers);
  await shot(page, 'card-location-off-320-large-text');
});
