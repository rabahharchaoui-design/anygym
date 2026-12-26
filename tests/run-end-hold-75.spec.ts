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

// Full suite, Dec 26: near the right edge of the button WebKit sent a tap's lift to the row around it and the
// button only lost the pointer, so the hold ran on by itself and one tap ended the run (src/hooks/useHold.ts).
for (const inset of [1, 3]) {
  test(`one tap ${inset} px inside the right edge of a paused run's Hold to end does not end it`, async ({ page, context }) => {
    await startRun(page, context);
    await page.getByTestId('live-pause').tap();
    await expect(page.getByTestId('live-resume')).toBeVisible();
    const end = (await page.getByTestId('live-end').boundingBox())!;
    await page.touchscreen.tap(end.x + end.width - inset, end.y + end.height / 2);
    // Twice the hold's one second: the live run must not leave the screen in that time.
    const ended = await live(page).waitFor({ state: 'hidden', timeout: 2000 }).then(() => true, () => false);
    expect(ended, 'one tap ended the run').toBe(false);
    await expect(page.getByTestId('live-end')).toHaveAttribute('data-fraction', '0.00');
    expect((await dbAll<{ endedAt?: number }>(page, 'runs')).filter((r) => r.endedAt !== undefined)).toHaveLength(0);
  });
}
