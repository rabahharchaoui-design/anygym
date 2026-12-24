import { expect, test } from './fixtures';
import { watchErrors } from './workout-helpers';
import { card, pastIntake, pickTarget } from './helpers/quick';

// Honesty Dec 25 (Grok audit 1225-0127): at a gym with no equipment every Quick move is bodyweight, so
// no coach line on the deck (face or info sheet) may claim a weight: not "your heaviest sets count most",
// not "a little lighter". The first card is the legs day's big lift, a bodyweight squat.
const LOAD_WORDS = /\b(weights?|heavy|heavier|heaviest|light|lighter|lift the most|lift a little less|plates?)\b/i;

test('a Quick workout at a no-equipment gym: no coach line mentions weight, first card included', async ({ page }) => {
  const errors = watchErrors(page);
  await pastIntake(page, []);
  await page.getByTestId('build-card').tap();
  await page.getByTestId('min-45').tap();
  await pickTarget(page, 'legs');
  await expect.poll(() => card(page).evaluate((el) => el.getAnimations().length)).toBe(0);
  const why = page.getByTestId('deck-why');
  await expect(why).toBeVisible();
  expect((await why.textContent())!.trim()).not.toMatch(LOAD_WORDS);
  await page.getByTestId('deck-info').tap();
  const sheet = page.getByTestId('fact-sheet');
  await expect(sheet).toBeVisible();
  expect((await sheet.getByTestId('fact-more').textContent())!.trim()).not.toMatch(LOAD_WORDS);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  const total = Number((await page.getByTestId('deck-count').textContent())!.split(' of ')[1]);
  for (let i = 0; i < total; i++) {
    expect((await page.getByTestId('deck-why').textContent())!.trim(), `card ${i + 1}`).not.toMatch(LOAD_WORDS);
    await page.getByTestId('deck-keep').tap();
    await page.waitForTimeout(420);
  }
  expect(errors).toEqual([]);
});
