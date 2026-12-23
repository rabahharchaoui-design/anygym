// TF1 (Codex bug hunt Dec 24, item 1): End stops GPS and captures the run, then writes it. While a
// slow phone is still writing, the live screen shows the stopped run with its controls out of use:
// no Resume that looks like tracking went on, no second End. Once the write lands the summary shows.
import { expect, test } from './fixtures';
import { blockStore, unblockStore } from './helpers/idb';
import { holdFor, live, move, startRun, wake } from './helpers/run';

test.skip(() => test.info().project.name !== 'iPhone 15', 'one WebKit phone: engine timing, not layout');

test('while End is being saved the run shows stopped and its controls do nothing', async ({ page, context }) => {
  const r = await startRun(page, context);
  await move(r, 6);
  await wake(page);

  await blockStore(page, 'runs');
  await holdFor(page, page.getByTestId('live-end'), 1250);

  // Still the live screen (the write waits), now showing the stopped run.
  await expect(live(page)).toBeVisible();
  await expect(live(page)).toHaveAttribute('data-status', 'paused');
  await expect(page.getByTestId('live-controls')).toHaveAttribute('data-ending', 'true');
  await expect(page.getByTestId('live-resume')).toBeDisabled();
  await expect(page.getByTestId('live-end')).toBeDisabled();
  await expect(page.getByTestId('live-lock')).toBeDisabled();
  const moving = await live(page).getAttribute('data-moving-sec');
  // Twenty seconds of a slow phone: the clock shown does not go on.
  await page.clock.runFor(20_000);
  await expect(live(page)).toHaveAttribute('data-moving-sec', moving!);
  await expect(page.getByTestId('run-summary')).toBeHidden();

  await unblockStore(page);
  await expect(page.getByTestId('run-summary')).toBeVisible();
  await expect(live(page)).toBeHidden();
});
