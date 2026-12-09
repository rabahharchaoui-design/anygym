import { expect, test } from './fixtures';
import { holdClock, openRun } from './helpers/run';

// PLAN FL1: the countdown test (verify-4.4a) failed about 1 run in 17 because holding the page's
// clock took two round trips and a loaded machine let more than 50 ms pass between them. This
// replays that delay on purpose: the old two step hold fails, the shared holdClock still holds.
test('holdClock holds the clock even when the machine is slow between reading and pausing @matrix', async ({ page, context }) => {
  await openRun(page, context);
  await page.clock.install();
  // A slow machine: the first read of the page's time arrives 150 ms late.
  const evaluate = page.evaluate.bind(page);
  let late = 1;
  page.evaluate = (async (...a: Parameters<typeof evaluate>) => {
    const v = await evaluate(...a);
    if (late-- > 0) await new Promise((r) => setTimeout(r, 150));
    return v;
  }) as typeof page.evaluate;

  // The old way, for the record: Playwright refuses to pause in the past.
  const now = await page.evaluate(() => Date.now());
  await expect(page.clock.pauseAt(now + 50)).rejects.toThrow(/Cannot fast-forward to the past/);
  // Running in real time again, as after a test's own clock.resume().
  await page.clock.resume();

  late = 1;
  await holdClock(page);
  // Held: real time passing does not move the page's clock; only runFor does.
  const held = await evaluate(() => Date.now());
  await new Promise((r) => setTimeout(r, 300));
  expect(await evaluate(() => Date.now())).toBe(held);
  await page.clock.runFor(1000);
  expect(await evaluate(() => Date.now())).toBe(held + 1000);
});

test('holdClock still throws any other clock error', async ({ page }) => {
  await page.goto('./');
  const pauseAt = page.clock.pauseAt.bind(page.clock);
  page.clock.pauseAt = (() => Promise.reject(new Error('something else'))) as typeof pauseAt;
  await expect(holdClock(page)).rejects.toThrow('something else');
});
