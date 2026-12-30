import { expect, test, type Page } from './fixtures';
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

test('an online event loads the map at once', async ({ page, context }) => {
  const tiles = await runWithDeadMap(page, context);
  await internet(page, true);
  await page.evaluate(() => void window.dispatchEvent(new Event('online')));
  await expect.poll(() => tiles.asked.some((u) => u.endsWith('.pbf')), { message: 'tiles were asked for' }).toBe(true);
  await expect(live(page).getByTestId('map-offline')).toHaveCount(0);
});
