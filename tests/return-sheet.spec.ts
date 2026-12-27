// Critic review, Dec 26: after the last set of an exercise the app goes back to the list by itself about
// 2.5 s later. A sheet opened in that time was taken away under the finger. Opening one now calls the
// automatic return off for good: the person is in control, and Back is there.
import { expect, test, type Page } from './fixtures';
import { checkNext, exerciseView, loggedRows, pagePast, squat, watchErrors } from './workout-helpers';

const SQUAT = 'barbell-back-squat';
/** Well past the 2.5 s of the "Nice" chip. */
const PAST_RETURN = 3500;

/** Every set of the squat logged: the automatic return is running. */
async function allLogged(page: Page) {
  const view = await squat(page);
  for (const n of [1, 2, 3]) {
    await checkNext(page, view, n);
    await expect(loggedRows(view)).toHaveCount(n);
  }
  await expect(page.getByTestId('next-chip')).toContainText('Nice.');
  return view;
}

const OPEN = {
  'Set type': (page: Page) => loggedRows(exerciseView(page, SQUAT)).first().getByTestId('set-type').tap(),
  'Edit set': (page: Page) => loggedRows(exerciseView(page, SQUAT)).first().getByRole('button', { name: /Edit$/ }).tap(),
};

for (const [name, open] of Object.entries(OPEN)) {
  test(`the ${name} sheet opened after the last set stays, and so does the exercise once it is closed @matrix`, async ({ page }) => {
    const errors = watchErrors(page);
    const view = await allLogged(page);
    await open(page);
    const sheet = page.getByRole('dialog', { name });
    await expect(sheet).toBeVisible();
    await pagePast(page, PAST_RETURN);
    await expect(sheet).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
    await pagePast(page, PAST_RETURN);
    await expect(view).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/${SQUAT}$`));
    expect(errors).toEqual([]);
  });
}

test('a sheet opened and closed again before the return was due: no return either', async ({ page }) => {
  const view = await allLogged(page);
  await OPEN['Set type'](page);
  const sheet = page.getByRole('dialog', { name: 'Set type' });
  await expect(sheet).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  await pagePast(page, PAST_RETURN);
  await expect(view).toBeVisible();
});

test('nothing opened: the list still comes back by itself', async ({ page }) => {
  const view = await allLogged(page);
  await expect(view).toHaveCount(0, { timeout: 8000 });
  await expect(page.getByTestId(`row-${SQUAT}`)).toHaveAttribute('data-state', 'done');
});
