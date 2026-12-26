// First-time user review, Dec 26 (items 4, 6 and 7): the main workout button names the whole exercise,
// "Type the dumbbells it has" takes you to the boxes, and a treadmill is never told to "hold".
import { expect, test, type Page } from './fixtures';
import { checkLayout, simulateSafeAreas } from './helpers/layout';
import { largestTextExact } from './helpers/largeText';
import { dbAll, dbPut, usePlan, watchErrors } from './workout-helpers';

const startNext = (page: Page) => page.getByTestId('start-next');

/** Nothing of the name is cut: its box holds all its text, with no ellipsis, inside the screen. */
const whole = (page: Page) =>
  startNext(page).evaluate((el) => {
    const name = el.lastElementChild as HTMLElement;
    const b = name.getBoundingClientRect();
    return { cut: name.scrollWidth > name.clientWidth + 1 || name.scrollHeight > name.clientHeight + 1, dots: getComputedStyle(name).textOverflow, inside: b.left >= 0 && b.right <= innerWidth, text: name.textContent };
  });

/** The day list with a long name up next (the plan's own day, its first lift swapped for it). */
async function dayWithLongName(page: Page) {
  await page.goto('./');
  await usePlan(page);
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(startNext(page)).toBeVisible();
}

test('the Start button shows the whole exercise name at every size, and stays on screen @matrix', async ({ page }) => {
  const errors = watchErrors(page);
  await simulateSafeAreas(page);
  await dayWithLongName(page);
  const name = (await page.locator('[data-state="next"]').getAttribute('aria-label'))!.split(',')[0]!;
  await expect(startNext(page)).toHaveText(`Start ${name}`);
  expect(await whole(page)).toEqual({ cut: false, dots: 'clip', inside: true, text: name });
  await checkLayout(page, { primary: startNext(page) });

  // The longest name the plans hold, at the largest text: it wraps, and the button is still all there.
  await startNext(page).evaluate((el) => {
    el.lastElementChild!.firstChild!.textContent = 'Barbell Straight Leg Romanian Deadlift · set 2 of 4';
  });
  await largestTextExact(page);
  expect(await whole(page)).toMatchObject({ cut: false, inside: true });
  await expect(startNext(page)).toBeInViewport({ ratio: 1 });
  await startNext(page).tap();
  await expect(page).toHaveURL(/#\/workout\/[\w-]+\/[\w-]+$/);
  expect(errors).toEqual([]);
});

for (const how of ['the reason', 'the grey button'] as const) {
  test(`New gym: a tap on ${how} brings the empty dumbbell boxes into view, ready to type @matrix`, async ({ page }) => {
    await simulateSafeAreas(page);
    await page.goto('./#/settings/gyms');
    await page.getByTestId('settings-new-gym').tap();
    const form = page.getByTestId('new-gym');
    await form.getByTestId('preset-hotel').tap();
    const add = page.getByTestId('add-gym');
    await expect(add).toBeDisabled();
    const min = form.getByTestId('range-min');
    await expect(min, 'the boxes start below the fold').not.toBeInViewport();
    if (how === 'the reason') await page.getByRole('button', { name: 'Type the dumbbells it has' }).tap();
    else {
      const b = (await add.boundingBox())!;
      await page.touchscreen.tap(b.x + b.width / 3, b.y + b.height / 3);
    }
    await expect(min).toBeFocused();
    await expect(min).toBeInViewport({ ratio: 1 });
    await expect.poll(async () => (await min.boundingBox())!.y + (await min.boundingBox())!.height, { message: 'above the pinned button' }).toBeLessThan((await add.boundingBox())!.y);
    await expect(min, 'nothing is filled in for them').toHaveValue('');
    await expect(add).toBeDisabled();
  });
}

test('a treadmill finisher says to keep a pace, never to hold', async ({ page }) => {
  await page.goto('./');
  await usePlan(page);
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page.getByTestId('workout-title')).toBeVisible();
  const [session] = (await dbAll<Record<string, unknown> & { endedAt?: number }>(page, 'sessions')).filter((s) => s.endedAt === undefined);
  expect(session).toBeTruthy();
  // Treadmill, approved on this phone, added to the workout: the catalog says it is cardio.
  await dbPut(page, {
    candidateReviews: [{ id: 'Running_Treadmill', decision: 'approve', at: 1 }],
    sessions: [{ ...session!, exerciseIds: ['Running_Treadmill', ...(session!.exerciseIds as string[])] }],
  });
  await page.goto(`./#/workout/${session!.id as string}/Running_Treadmill`);
  await page.reload();
  await expect(page.getByTestId('exercise-Running_Treadmill')).toBeVisible();
  await expect(page.getByTestId('set-guide')).toHaveText('First time: go at a pace you can keep to the end');
});
