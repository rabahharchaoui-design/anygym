import { expect, test, type Locator } from './fixtures';
import { stillBox } from './helpers/touch';
import { exerciseView, quickWith } from './workout-helpers';

// PLAN R7 (8): a vertical touch scroll that starts on the body part chip row (exercise picker) or
// on the plate tray (weight sheet) scrolls the sheet: they scroll sideways themselves and leave
// vertical panning to the page (SPEC 13.4). Playwright cannot drive WebKit's native touch scroll,
// so the test reads what the browser uses to decide it: the touch-action of every box from the
// touched point up, which must all allow a vertical pan (and the sideways one the row needs).

test.use({ serviceWorkers: 'block' });

/** The touch-action of each box from the element under the middle of `target` up to the root. */
const actionsFrom = async (target: Locator) => {
  await stillBox(target);
  return target.evaluate((el) => {
    const r = el.getBoundingClientRect();
    let n: Element | null = document.elementFromPoint(r.left + Math.min(r.width / 2, 40), r.top + r.height / 2);
    const out: string[] = [];
    if (!n || !el.contains(n)) return ['covered'];
    for (; n; n = n.parentElement) out.push(getComputedStyle(n).touchAction);
    return out;
  });
};

const panY = (a: string) => a === 'auto' || a === 'manipulation' || a.includes('pan-y');
const panX = (a: string) => a === 'auto' || a === 'manipulation' || a.includes('pan-x');

test('R7 (8) a vertical scroll may start on the body part chips and on the plate tray @matrix', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: /Quick workout/ }).tap();
  const sheet = page.getByRole('dialog', { name: 'Add exercise' });
  await expect(sheet).toBeVisible();
  const chips = sheet.getByRole('group', { name: 'Body part' });
  await expect(chips).toBeVisible();
  const fromChips = await actionsFrom(chips);
  expect(fromChips.filter((a) => !panY(a))).toEqual([]);
  expect(fromChips.filter((a) => !panX(a))).toEqual([]);
  await sheet.getByRole('button', { name: 'Close' }).tap().catch(() => undefined);

  await quickWith(page, [['back squat', 'Barbell Back Squat']]);
  await exerciseView(page, 'barbell-back-squat').getByTestId('weight-cell').first().tap();
  const tray = page.getByRole('dialog', { name: 'Pick the weight' }).getByRole('group', { name: 'Plates' });
  await expect(tray).toBeVisible();
  const fromTray = await actionsFrom(tray);
  expect(fromTray.filter((a) => !panY(a))).toEqual([]);
  expect(fromTray.filter((a) => !panX(a))).toEqual([]);
});
