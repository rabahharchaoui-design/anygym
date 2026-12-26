// PLAN 7.5, found by the monkey (tests/monkey.spec.ts, Run, seed 18): the finger that holds End is still
// down when the summary arrives, on the spot of the summary's own button.
import { expect, test } from './fixtures';
import { live, startRun } from './helpers/run';
import { touchSwipe } from './helpers/touchSwipe';
import { dbAll } from './workout-helpers';

test('hold to end, lifting the finger a moment late: the summary stays until a button is pressed @matrix', async ({ page, context }) => {
  // Android Chrome's engine: the lift arrived as a click on "Keep", now under the finger, so the summary
  // flashed and was gone (src/ui/swallowTap.ts stops it: the press began on a control that has gone).
  // WebKit: touchSwipe.ts makes an iPhone's touches without the click a lift may bring, so a pass there
  // proves less; a real phone has the last word.
  await startRun(page, context);
  const end = (await page.getByTestId('live-end').boundingBox())!;
  await touchSwipe(page, { x: end.x + end.width / 2, y: end.y + end.height / 2, dx: 0, dy: 0, steps: 0, holdMs: 1250 });
  // The run ended and was saved, whatever the screen shows.
  await expect.poll(async () => (await dbAll<{ endedAt?: number }>(page, 'runs')).filter((r) => r.endedAt !== undefined).length).toBe(1);
  await expect(live(page)).toHaveCount(0);
  // The lift's click takes a moment to act, so a first look would still see the summary: what must not
  // happen is the start screen coming back.
  const gone = await page.getByTestId('run-start').waitFor({ timeout: 2500 }).then(() => true, () => false);
  expect(gone, 'the summary closed by itself').toBe(false);
  await expect(page.getByTestId('run-summary')).toBeVisible();
  // A press of its own on that button still counts.
  await page.getByTestId('run-summary').getByRole('button', { name: 'Keep it anyway' }).tap();
  await expect(page.getByTestId('run-start')).toBeVisible();
});
