import { expect, test, type Page } from './fixtures';
import { largestTextExact } from './helpers/largeText';
import { checkCurrent, exerciseView, loggedRows, quickWith, seedFinished, watchErrors } from './workout-helpers';

// PLAN 7.5 (SPEC 13.4: text up to 130% with nothing overlapping or cut off): the first time tip never lies over
// the first line (it wrapped over it at 360 wide), and a record's line keeps its whole tick beside its chip (at
// 320 wide the tick was pushed off the screen). Normal text too.

const LOADS = [
  { name: '185', load: { kind: 'barbell' as const, unit: 'lb' as const, total: 185, barWeight: 45, perSide: [45, 25] } },
  { name: '102.5', load: { kind: 'barbell' as const, unit: 'lb' as const, total: 102.5, barWeight: 45, perSide: [25, 2.5, 1.25] } },
];

const plain = (page: Page) =>
  page.evaluate(() => document.querySelectorAll<HTMLElement>('body *').forEach((el) => {
    el.style.fontSize = '';
    el.style.lineHeight = '';
  }));

for (const large of [false, true])
  for (const { name, load } of LOADS)
    test(`set lines at ${large ? 'the largest' : 'normal'} text, ${name} lb: the tip stays above the first line, a record's tick is whole @matrix`, async ({ page }) => {
      const errors = watchErrors(page);
      await page.goto('./');
      await seedFinished(page, { 'barbell-back-squat': [10, 10, 10].map((reps) => ({ reps, load })) });
      await quickWith(page, [['back squat', 'Barbell Back Squat']]);
      const view = exerciseView(page, 'barbell-back-squat');
      const tip = page.locator('[data-hint="setCard"]');
      await expect(tip).toBeVisible();
      if (large) await largestTextExact(page);
      const first = view.getByTestId('set-todo').first();
      await expect.poll(async () => {
        const t = (await tip.boundingBox())!;
        return t.y + t.height - (await first.boundingBox())!.y;
      }, 'the tip ends above the first line').toBeLessThanOrEqual(0.5);
      // And the band is only as tall as the tip: nothing unseen pushes the lines down (6 pt at normal text).
      await expect.poll(async () => {
        const at = (await tip.boundingBox())!;
        return (await first.boundingBox())!.y - (at.y + at.height);
      }, 'no empty band under the tip').toBeLessThanOrEqual(large ? 9 : 7.5);
      const t = (await tip.boundingBox())!;
      expect(t.x).toBeGreaterThanOrEqual(0);
      expect(t.x + t.width).toBeLessThanOrEqual(page.viewportSize()!.width);

      if (large) await plain(page);
      await checkCurrent(view).tap();
      await expect(loggedRows(view)).toHaveCount(1);
      const row = loggedRows(view).first();
      await expect(row.getByTestId('pr-badge')).toBeVisible();
      if (large) await largestTextExact(page);
      const boxes = () => row.evaluate((el) => {
        const line = el.querySelector('[data-state="logged"]')!.getBoundingClientRect();
        // The tick as drawn: its path, not the empty edge of its picture.
        const ticks = el.querySelectorAll('svg path');
        const tick = ticks[ticks.length - 1]!.getBoundingClientRect();
        const badge = el.querySelector('[data-testid="pr-badge"]')!.getBoundingClientRect();
        const reps = el.querySelector('[data-testid="saved-amount"]')!;
        const words = document.createRange();
        words.selectNodeContents(reps);
        return { pastEdge: tick.right - line.right, onChip: badge.right - tick.left, chipOnReps: words.getBoundingClientRect().right - badge.left };
      });
      await expect.poll(async () => (await boxes()).pastEdge, 'the tick ends inside its line').toBeLessThanOrEqual(0);
      const b = await boxes();
      expect(b.onChip, 'the tick is clear of the chip').toBeLessThanOrEqual(0);
      expect(b.chipOnReps, 'the chip is clear of the reps').toBeLessThanOrEqual(0.5);
      expect(errors).toEqual([]);
    });
