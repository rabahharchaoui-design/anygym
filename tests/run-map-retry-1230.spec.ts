import { allowConsoleErrors, expect, test, type Page } from './fixtures';
import { live, startRun } from './helpers/run';
import { stubTiles } from './helpers/tiles';

// Review Dec 30: Wi-Fi up, internet down. The tile list fails while the phone says it is online, so no
// `online` event comes when the internet is back: the map asks again by itself, a few times.

test.use({ serviceWorkers: 'block' });

/** The tile host answers (true) or every request to it fails (false), as tests/fixtures.ts does by default. */
const internet = (page: Page, up: boolean) => page.evaluate((v) => void ((window as unknown as { __pwTiles?: string }).__pwTiles = v ? 'pass' : undefined), up);

async function runWithDeadMap(page: Page, context: Parameters<typeof startRun>[1]) {
  const tiles = await stubTiles(page);
  await page.addInitScript(() => void ((window as unknown as { __pwTiles?: string }).__pwTiles = undefined));
  await startRun(page, context);
  await page.getByTestId('live-dot-1').tap();
  await expect(live(page).getByTestId('map-offline')).toBeVisible();
  expect(tiles.asked).toEqual([]);
  return tiles;
}

test('the internet comes back with no online event: the map loads by itself @matrix', async ({ page, context }) => {
  const tiles = await runWithDeadMap(page, context);
  // Still down at the first try: the map stays offline, no flicker to say otherwise.
  await page.clock.runFor(21_000);
  await expect(live(page).getByTestId('map-offline')).toBeVisible();
  await internet(page, true);
  await page.clock.runFor(41_000);
  await expect.poll(() => tiles.asked.some((u) => u.endsWith('.pbf')), { message: 'tiles were asked for' }).toBe(true);
  await expect(live(page).getByTestId('map-offline')).toHaveCount(0);
});

const pbfs = (asked: string[]) => asked.filter((u) => u.endsWith('.pbf')).length;

test('the tile list comes back but its tiles fail: they are asked for again until they arrive, with no online event @matrix', async ({ page, context }) => {
  test.setTimeout(60_000);
  allowConsoleErrors(/status of 500.*\.pbf/);
  const tiles = await runWithDeadMap(page, context);
  tiles.failNext(Infinity);
  await internet(page, true);
  await page.clock.runFor(21_000);
  await expect.poll(() => pbfs(tiles.asked), { message: 'tiles were asked for' }).toBeGreaterThan(0);
  await expect(page.getByTestId('run-map-gl').last()).toHaveAttribute('data-map-error', /500/);
  // Still failing at the next try: the tiles themselves are asked for again, not only the list.
  const first = pbfs(tiles.asked);
  await expect(async () => {
    await page.clock.runFor(10_000);
    expect(pbfs(tiles.asked), 'the failed tiles were asked for again').toBeGreaterThan(first);
  }).toPass({ timeout: 15_000 });
  await expect(live(page).getByTestId('map-offline')).toBeVisible();
  expect(tiles.asked.filter((u) => u.endsWith('/planet'))).toHaveLength(1);
  tiles.failNext(0);
  await expect(async () => {
    await page.clock.runFor(10_000);
    await expect(live(page).getByTestId('map-offline')).toHaveCount(0, { timeout: 500 });
  }).toPass({ timeout: 20_000 });
  // Whole again: nothing more is asked for (a fourth try would come 160 s after the third).
  const done = tiles.asked.length;
  await page.clock.runFor(170_000);
  expect(tiles.asked.length).toBe(done);
});

test('an online event loads the map at once', async ({ page, context }) => {
  const tiles = await runWithDeadMap(page, context);
  await internet(page, true);
  await page.evaluate(() => void window.dispatchEvent(new Event('online')));
  await expect.poll(() => tiles.asked.some((u) => u.endsWith('.pbf')), { message: 'tiles were asked for' }).toBe(true);
  await expect(live(page).getByTestId('map-offline')).toHaveCount(0);
});
