import { expect, test } from './fixtures';
import { bar185, dbAll, seedFinished, usePlan } from './workout-helpers';
import { doubleTap, DOUBLE_TAP_MS } from './helpers/touch';

// PLAN M17 round 8: a double tap on the weight sheet's Done never logs a set behind it, also on a
// slow phone. Once seen in a loaded full run (edge.spec.ts:226, 320 floor, Dec 4) and not reproduced
// since in 30 runs per phone under 4x and 6x CPU throttle (Chromium) and three parallel copies
// (WebKit): kept as a stress check. Six double taps a run, judged only when the page saw the two
// touches within DOUBLE_TAP_MS (a slower harness delivers two taps, which the app rightly logs).
// THROTTLE=<rate> slows the Android phones' CPU (default 4).

const RATE = Number(process.env.THROTTLE ?? 4);

test('a double tap on the weight sheet Done never logs a set, six times, CPU throttled @matrix', async ({ page }) => {
  test.setTimeout(240_000);
  await usePlan(page);
  await seedFinished(page, { 'barbell-back-squat': Array.from({ length: 4 }, () => ({ reps: 10, load: bar185 })) });
  await page.reload();
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page).toHaveURL(/#\/workout\//);
  await page.waitForTimeout(500);
  await page.getByTestId('row-barbell-back-squat').tap();
  const view = page.getByTestId('exercise-barbell-back-squat');
  await expect(view).toBeVisible();
  if (RATE > 1 && page.context().browser()?.browserType().name() === 'chromium') {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
  }
  // What the page saw, for the failure message: each event's time, point and target.
  await page.evaluate(() => {
    const w = window as unknown as { __ev: string[] };
    w.__ev = [];
    for (const t of ['pointerdown', 'pointerup', 'click'] as const)
      window.addEventListener(t, (e) => w.__ev.push(`${t} ${Math.round(e.timeStamp)} ${Math.round(e.clientX)},${Math.round(e.clientY)} ${(e.target as Element).closest('[data-testid]')?.getAttribute('data-testid') ?? (e.target as Element).tagName} prevented=${e.defaultPrevented}`), true);
  });
  const mine = async () => (await dbAll(page, 'sets')).filter((s) => !String((s as { id: string }).id).startsWith('seed-')).length;
  const picker = page.getByRole('dialog', { name: 'Pick the weight' });
  let real = 0;
  for (let i = 0; i < 6; i++) {
    // Every earlier write has landed: the count is the rows shown.
    await expect.poll(async () => (await mine()) === (await view.getByTestId('set-row').count())).toBe(true);
    const before = await mine();
    await page.evaluate(() => ((window as unknown as { __ev: string[] }).__ev = []));
    await view.getByTestId('weight-cell').first().tap();
    await picker.getByRole('button', { name: 'Add 5 lb plate to each side' }).tap();
    const gap = await doubleTap(page, picker.getByRole('button', { name: 'Done' }));
    await expect(picker).toHaveCount(0);
    await page.waitForTimeout(700);
    if (gap <= DOUBLE_TAP_MS) {
      real++;
      const events = await page.evaluate(() => (window as unknown as { __ev: string[] }).__ev);
      expect(await mine(), `a set logged behind Done (touches ${Math.round(gap)} ms apart):\n  ${events.join('\n  ')}`).toBe(before);
      await expect(view.getByTestId('set-row')).toHaveCount(before);
    } else {
      const skip = page.getByRole('button', { name: 'Skip', exact: true });
      if (await skip.count()) await skip.tap();
    }
    if (!(await view.getByTestId('check-current').count())) await view.getByTestId('add-set').tap();
  }
  expect(real, 'at least one real double tap').toBeGreaterThan(0);
});
