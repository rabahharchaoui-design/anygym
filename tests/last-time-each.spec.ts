// Last time with a pair of dumbbells today's rack cannot make: the message names the weight in each hand, as the row does.
import { expect, test } from './fixtures';
import { dbAll, dbPut, exerciseView, quickWith, seedFinished } from './workout-helpers';

const EX = 'dumbbell-bench-press';

for (const { unit, each, words } of [
  { unit: 'lb', each: 30, words: '30 lb each' },
  { unit: 'kg', each: 12.5, words: '12.5 kg each' },
] as const) {
  test(`Last time ${words} on a rack without it says "${words}", never the pair's total`, async ({ page }) => {
    await page.goto('./');
    await seedFinished(page, { [EX]: [{ reps: 10, load: { kind: 'dumbbell_each', unit, total: each * 2 } }] });
    const gym = (await dbAll<{ isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!;
    await dbPut(page, { gyms: [{ ...gym, unit, dumbbellRange: { min: 40, max: 50, step: 5 } }] });
    await page.reload();
    await quickWith(page, [['dumbbell bench press', 'Dumbbell Bench Press']]);
    const view = exerciseView(page, EX);
    await view.getByRole('button', { name: `Last time ${each} × 10. Copy into set 1`, exact: true }).tap();
    const toast = page.getByText(/cannot be made exactly/);
    await expect(toast).toHaveText(`${words} cannot be made exactly with today's equipment. Reps copied.`);
    // Longer by a word: still whole on the screen.
    expect(await toast.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await expect(toast).toBeInViewport({ ratio: 0.99 });
    await expect(view.getByTestId('reps-cell').first()).toHaveText('10');
  });
}
