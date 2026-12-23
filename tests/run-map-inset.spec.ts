import { collectedErrors, expect, test } from './fixtures';
import { endAndDiscard, holdClock, live, openRun } from './helpers/run';

// The run map's padding (fix-run-map-inset). The start screen measures the room its title and
// controls take over the map. At 320 wide with 130% text the controls do not fit, the floating layer
// scrolls to reach Start and the title row ends above the screen: that room was measured as -8 px and
// MapLibre threw "Invalid value for edge-insets" during the 3, 2, 1, GO countdown (2 runs in 3 of
// verify-4.4a's countdown test). lib/mapInset makes every inset 0 or more; this pins the moment.

test('320 wide, 130% text, title scrolled off: the countdown and the first seconds of the run raise no error @matrix', async ({ page, context }) => {
  test.skip(test.info().project.name !== '320 floor', 'the controls only overflow on the 320 floor');
  await openRun(page, context);
  // Safari's 130% text: the same phone with 1.3 times fewer CSS pixels (as verify-4.4a does).
  const vp = page.viewportSize()!;
  await page.setViewportSize({ width: Math.round(vp.width / 1.3), height: Math.round(vp.height / 1.3) });
  await expect(page.getByTestId('run-map')).toHaveAttribute('data-ready', 'true');
  await holdClock(page);

  // Scroll the floating layer to its foot, as a tap on Start does: the title row ends above the screen.
  const float = page.getByTestId('run-float');
  await float.evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
  const titleBottom = await page.getByRole('heading', { level: 1, name: 'Run With Me' }).evaluate((el) => el.getBoundingClientRect().bottom);
  expect(titleBottom, 'the case under test: the title is above the screen').toBeLessThan(0);
  // One pixel narrower: the title's box changes size, so the screen measures its room again, scrolled.
  await page.setViewportSize({ width: Math.round(vp.width / 1.3) - 1, height: Math.round(vp.height / 1.3) });
  await page.clock.runFor(100);

  await page.getByTestId('run-start').tap();
  for (const beat of ['3', '2', '1']) {
    await expect(page.getByTestId('run-countdown')).toHaveAttribute('data-beat', beat);
    await page.clock.runFor(1000);
  }
  await expect(page.getByTestId('run-countdown')).toHaveAttribute('data-beat', 'go');
  await page.clock.runFor(700);
  await expect(live(page)).toBeVisible();
  // The first seconds of the run.
  await page.clock.runFor(3000);
  expect(collectedErrors()).toEqual([]);
  await page.clock.resume();
  await endAndDiscard(page);
  expect(collectedErrors()).toEqual([]);
});
