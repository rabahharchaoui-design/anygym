import { expect, test } from './fixtures';
import { fix, live, move, startRun } from './helpers/run';
import { stubTiles } from './helpers/tiles';

// R3/R5: a manually paused run must stop claiming a stale GPS fix is the runner's location.
// The fixture also fails the test on console errors and unhandled exceptions.
test.use({ serviceWorkers: 'block', locale: 'en-GB' });

test('paused run map shows fresh location, drops stale location, and recovers on a new fix @matrix', async ({ page, context }) => {
  await stubTiles(page);
  const runner = await startRun(page, context);
  await move(runner, 3, 2);
  await page.getByTestId('live-dot-1').tap();
  await expect(live(page)).toHaveAttribute('data-page', '1');
  await expect(page.getByTestId('run-map')).toHaveAttribute('data-ready', 'true');
  const dot = page.getByTestId('run-dot');
  const map = page.getByTestId('live-map');
  await expect(dot).toBeVisible();
  await expect(map).toHaveAttribute('data-solid', '1');

  await page.getByTestId('live-pause').tap();
  await expect(live(page)).toHaveAttribute('data-status', 'paused');
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 50);
  runner.north += 1;
  await fix(runner);
  const pausedSeconds = await live(page).getAttribute('data-moving-sec');
  await page.clock.runFor(10_000);
  await expect(dot).toBeVisible();
  // A fix received during the pause moves the expiry to the new fix, without resuming the run.
  runner.north += 1;
  await fix(runner);
  await page.clock.runFor(10_000);
  await expect(dot).toBeVisible();
  await page.clock.runFor(6_000);
  await expect(dot).toHaveCount(0);
  await expect(map).toHaveAttribute('data-solid', '1');
  await expect(live(page)).toHaveAttribute('data-moving-sec', pausedSeconds!);
  await expect(live(page)).toHaveAttribute('data-status', 'paused');

  runner.north += 1;
  await fix(runner);
  await expect(dot).toBeVisible();
  await expect(live(page)).toHaveAttribute('data-status', 'paused');
});
