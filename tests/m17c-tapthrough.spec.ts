import { expect, test, type Locator, type Page } from './fixtures';
import { bar185, checkCurrent, dbAll, exerciseView, loggedRows, navIdle, seedFinished, usePlan, watchErrors } from './workout-helpers';
import { doubleTap } from './helpers/touch';

// PLAN M17c (SPEC 13.3): the first tap of a double tap closes a sheet or dialog over the exercise
// screen; the second lands where the control was, now over the pinned "Log set" or a set line's
// square. It must never log a set. A real tap after the guard window still logs. Since M17 round 5
// only controls that commit or destroy data are held back (data-commit); others get the tap.

const SQUAT = 'barbell-back-squat';

async function openSquat(page: Page) {
  await usePlan(page);
  await seedFinished(page, { [SQUAT]: [1, 2, 3].map(() => ({ reps: 8, load: bar185 })) }, 3);
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await page.getByTestId(`row-${SQUAT}`).tap();
  const view = exerciseView(page, SQUAT);
  await expect(view).toBeVisible();
  await page.waitForTimeout(400);
  await navIdle(page);
  return view;
}

const logged = async (page: Page) => (await dbAll(page, 'sets')).filter((s) => !String((s as { id: string }).id).startsWith('seed-')).length;

/** Double taps the control that closes the sheet, then nothing was logged (a moment later too). */
async function closesClean(page: Page, view: Locator, close: Locator) {
  const before = await logged(page);
  const rows = await loggedRows(view).count();
  await doubleTap(page, close);
  await page.waitForTimeout(700);
  expect(await logged(page), 'no set logged by the second tap').toBe(before);
  await expect(loggedRows(view)).toHaveCount(rows);
  // M17 round 5: the second tap reaches a control that commits nothing (the exercise's name opens its
  // page, a set's type opens its sheet). That is allowed: close what it opened, then go on.
  for (let i = 0; i < 3 && (await page.getByRole('dialog').count()) > 0; i++) {
    await page.waitForTimeout(400);
    await page.getByRole('dialog').last().getByRole('button', { name: /^(Close|Back to workout|Done|Cancel)$/ }).first().tap();
    await page.waitForTimeout(500);
  }
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await logged(page), 'nothing logged closing it either').toBe(before);
}

test.beforeEach(() => {
  test.skip(!['iPhone 15', 'iPhone SE', '320 floor', 'Pixel 7', 'Small Android'].includes(test.info().project.name), 'the phones of the bug');
});

test('a double tap that closes a sheet or dialog never logs a set; a later real tap does @matrix', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  const view = await openSquat(page);

  // The weight picker's Done (opened from the giant weight).
  await view.getByTestId('weight-hero').tap();
  await closesClean(page, view, page.getByRole('dialog', { name: 'Pick the weight' }).getByRole('button', { name: 'Done' }));

  // The set type sheet: a choice closes it.
  await view.getByTestId('set-todo').first().getByTestId('set-type').tap();
  await closesClean(page, view, page.getByRole('dialog', { name: 'Set type' }).getByRole('radio', { name: /^Normal/ }));

  // The ⋯ menu's rest page: Save closes it.
  await view.getByRole('button', { name: 'More for Barbell Back Squat' }).tap();
  await page.getByRole('dialog').getByRole('button', { name: /Rest after each set/ }).tap();
  await closesClean(page, view, page.getByRole('dialog', { name: 'Rest after each set' }).getByRole('button', { name: 'Save' }));

  // The ⋯ menu itself: its grabber (Close).
  await view.getByRole('button', { name: 'More for Barbell Back Squat' }).tap();
  await closesClean(page, view, page.getByRole('dialog').getByRole('button', { name: 'Close' }).first());

  // Exercise info: "Back to workout" sits right over Log set.
  await view.getByRole('button', { name: 'How to do Barbell Back Squat' }).tap();
  await closesClean(page, view, page.getByTestId('exercise-info').getByRole('button', { name: 'Back to workout' }));

  // A real tap after the window logs one set.
  await page.waitForTimeout(400);
  await view.getByTestId('log-set').tap();
  await expect(loggedRows(view)).toHaveCount(1);
  await page.getByRole('button', { name: 'Skip', exact: true }).tap();
  await expect(page.getByTestId('rest-timer')).toHaveCount(0);

  // Edit set over a logged line: Save closes it.
  await loggedRows(view).first().tap();
  await closesClean(page, view, page.getByRole('dialog', { name: 'Edit set' }).getByRole('button', { name: 'Save', exact: true }));

  // And the square of the next line still logs on a real tap.
  await page.waitForTimeout(400);
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(2);
  expect(errors).toEqual([]);
});

// M17 round 5: the guard only holds back controls that commit or destroy data (data-commit). The
// weight picker's Done tapped twice on the Android phones and the 320 floor: five times, no set.
test('the weight picker Done tapped twice never logs a set (five times)', async ({ page }) => {
  test.skip(!['Pixel 7', 'Small Android', '320 floor'].includes(test.info().project.name), 'the phones of round 5');
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  const view = await openSquat(page);
  for (let i = 0; i < 5; i++) {
    await view.getByTestId('weight-hero').tap();
    await closesClean(page, view, page.getByRole('dialog', { name: 'Pick the weight' }).getByRole('button', { name: 'Done' }));
  }
  expect(errors).toEqual([]);
});

test.describe('the intake', () => {
  test.use({ intake: 'fresh' });

  // Done in the focus sheet sits over the pinned Continue. Continue only moves to the next question
  // (it saves nothing for good), so a quick tap there right after Done is delivered.
  test('Done then Continue within 200 ms moves on', async ({ page }) => {
    await page.goto('./');
    const cta = page.getByTestId('intake-cta').locator('button[data-variant="primary"]');
    await page.getByTestId('q-goal-tone').tap();
    await cta.tap();
    await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'units');
    await cta.tap();
    await expect(page.getByTestId('intake')).toHaveAttribute('data-step', 'focus');
    await page.getByTestId('q-focus-legs').tap();
    const sheet = page.getByRole('dialog', { name: / focus$/ });
    await expect(sheet).toBeVisible();
    await page.waitForTimeout(400);
    await sheet.getByTestId('focus-part-legs').tap();
    const done = sheet.getByRole('button', { name: 'Done', exact: true });
    await done.tap({ trial: true });
    const box = (await done.boundingBox())!;
    // Both taps inside the page, on its own clock: the harness's touch round trips take longer than
    // 200 ms on a busy machine. Each tap is the full down, up, click on whatever lies under the finger.
    const gap = await page.evaluate(async (a) => {
      const tap = (x: number, y: number) => {
        const el = document.elementFromPoint(x, y)!;
        const o = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerType: 'touch', isPrimary: true, pointerId: 9 };
        const down = new PointerEvent('pointerdown', o);
        el.dispatchEvent(down);
        el.dispatchEvent(new PointerEvent('pointerup', o));
        el.dispatchEvent(new MouseEvent('click', o));
        return down.timeStamp;
      };
      const t0 = tap(a.x, a.y);
      await new Promise((r) => setTimeout(r, 40)); // a finger lifts and lands again
      // Where Continue is now (a pick can move the bar under the sheet by a line).
      const next = document.querySelector('[data-testid="intake-cta"] button[data-variant="primary"]')!.getBoundingClientRect();
      return tap(next.left + next.width / 2, next.top + next.height / 2) - t0;
    }, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
    expect(gap, 'both taps inside 200 ms').toBeLessThan(200);
    await expect(page.getByTestId('intake')).not.toHaveAttribute('data-step', 'focus');
  });
});
