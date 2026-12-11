// GOLDEN 10 (PLAN Q7): Today, Quick, a target, Start is the first set in exactly 3 taps, with history
// and without. Runs on every commit (deploy.yml's golden run): customizing Quick must never slow it.
import { expect, test } from '../fixtures';
import { pastIntake, threeTaps } from '../helpers/quick';
import { bar185, seedFinished, watchErrors } from '../workout-helpers';

test.describe.configure({ retries: 0 });

test('golden: Quick in 3 taps to the first set, no history', async ({ page }) => {
  const errors = watchErrors(page);
  await pastIntake(page);
  await threeTaps(page);
  expect(errors).toEqual([]);
});

test('golden: Quick in 3 taps to the first set, with history', async ({ page }) => {
  const errors = watchErrors(page);
  await pastIntake(page);
  await seedFinished(page, { 'barbell-back-squat': [1, 2, 3].map(() => ({ reps: 8, load: bar185 })) }, 1);
  await page.reload();
  await threeTaps(page);
  expect(errors).toEqual([]);
});
