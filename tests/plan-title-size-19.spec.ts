// The plan page's heading by the length of its name: 28 characters or fewer exactly as they always were, longer
// ones step down to two lines and never go under 18 px (src/ui/titleFit.ts).
import { expect, test } from './fixtures';
import { dbPut } from './workout-helpers';

const NAMES = ['6 Day Push Pull Legs', 'No Equipment 3 Day, easy now', 'No Equipment 3 Day, easy legs', 'No Equipment 3 Day, easy on neck', 'No Equipment 3 Day, easy on knees and wrists 2'];
const day = { n: 1, name: 'Full body', blocks: [{ type: 'single', sets: 3, restSec: 60, exercise: 'Pushups', id: 'Pushups', reps: [8, 12] }] };

test('a plan name of any length: no jump in size, two lines when long, never under 18 px @matrix', async ({ page }) => {
  await page.goto('./');
  const plans = NAMES.map((name, i) => ({ id: `mine-size-${i}`, name, source: 'generated', createdAt: i, definition: { id: `mine-size-${i}`, name, summary: 'Test.', gymType: 'none', goal: 'muscle', level: 'beginner', daysPerWeek: 1, progressionMode: 'double', days: [day] } }));
  await dbPut(page, { plans });
  await page.reload();
  const got: Array<{ size: number; lines: number }> = [];
  for (const p of plans) {
    await page.goto(`./#/plans/${p.id}`);
    const title = page.getByRole('heading', { level: 1 });
    await expect(title).toHaveText(p.name);
    got.push(await title.evaluate((el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      return { size: parseFloat(getComputedStyle(el).fontSize), lines: new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size };
    }));
  }
  const [short, last, first, two, longest] = got;
  // --text-mono-title, as ever: 22.3vw between 64 and 96 px.
  expect(short!.size).toBeCloseTo(Math.min(96, Math.max(64, page.viewportSize()!.width * 0.223)), 0);
  expect(first!.size).toBeLessThanOrEqual(last!.size);
  expect(first!.size / last!.size, '28 to 29 characters').toBeGreaterThan(0.75);
  expect(two!.lines).toBeLessThanOrEqual(2);
  expect(longest!.lines).toBeLessThanOrEqual(2);
  for (const g of got) expect(g.size).toBeGreaterThanOrEqual(18);
});
