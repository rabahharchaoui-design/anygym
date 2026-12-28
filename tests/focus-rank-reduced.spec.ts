// Your priorities (intake) with Reduce Motion on (SPEC 13.2, 23.3): a drag gives the same order as the same
// drag with Reduce Motion off, along any path, but the other rows change place at once and the dropped row
// is in its place at once: nothing slides. The held row stays under the finger (it is the finger's move).
import { expect, test, type Page } from './fixtures';
import { dragHandleAlong, type DragLog } from './helpers/reviewDrag';

test.use({ intake: 'fresh' });

const PICKS = ['lats', 'side_delts', 'biceps', 'quads', 'abs'];
const DRAFT = { step: 'focus', answers: { goal: 'muscle', goals: ['muscle'], units: { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' }, focusPicks: PICKS } };
const rows = (page: Page) => page.getByTestId('focus-rank').locator('li');
const order = (page: Page) => rows(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!.replace('rank-', '')));

// Every load starts from PICKS again, whatever draft the page before it kept.
test.beforeEach(({ page }) => page.addInitScript((d) => localStorage.setItem('anygym.intakeDraft', d), JSON.stringify(DRAFT)));

/** The sheet, opened afresh on the five picks in their first order. */
async function openRank(page: Page, reducedMotion: 'reduce' | 'no-preference') {
  await page.emulateMedia({ reducedMotion });
  await page.goto('./');
  await page.reload();
  await page.getByTestId('focus-rank-open').tap();
  await expect(rows(page)).toHaveCount(PICKS.length);
  expect(await order(page)).toEqual(PICKS);
}

async function drag(page: Page, id: string, path: number[], reducedMotion: 'reduce' | 'no-preference') {
  await openRank(page, reducedMotion);
  return dragHandleAlong(page.getByTestId(`rank-${id}`).getByRole('button', { name: /^Drag / }), path);
}

/** Where the finger was at each change of the order. */
const swaps = (log: DragLog) => log.steps.filter((s, i) => i > 0 && s.order.join() !== log.steps[i - 1]!.order.join()).map((s) => s.y);

const CASES: Array<{ what: string; id: string; path: number[]; changes: number; ends: number }> = [
  { what: '1 row up', id: 'abs', path: [-1], changes: 1, ends: 3 },
  { what: '2 rows up', id: 'abs', path: [-2], changes: 2, ends: 2 },
  { what: '3 rows up', id: 'abs', path: [-3], changes: 3, ends: 1 },
  { what: '1 row down', id: 'lats', path: [1], changes: 1, ends: 1 },
  { what: '2 rows down', id: 'lats', path: [2], changes: 2, ends: 2 },
  { what: '3 rows down', id: 'lats', path: [3], changes: 3, ends: 3 },
  { what: 'a tremble of 4 px after a swap', id: 'abs', path: [-0.75, -0.68, -0.75, -0.68, -0.75, -0.68, -0.75], changes: 1, ends: 3 },
  { what: 'up 2 rows and back', id: 'abs', path: [-2, 0], changes: 4, ends: 4 },
  { what: 'down 2 rows and back', id: 'lats', path: [2, 0], changes: 4, ends: 0 },
];

for (const c of CASES) {
  test(`${c.what}: the same order and the same swaps as with Reduce Motion off, and nothing slides @matrix`, async ({ page }) => {
    const plain = await drag(page, c.id, c.path, 'no-preference');
    const reduced = await drag(page, c.id, c.path, 'reduce');
    expect(plain.end.indexOf(`rank-${c.id}`)).toBe(c.ends);
    expect(reduced.end).toEqual(plain.end);
    expect(await order(page)).toEqual(plain.end.map((t) => t.replace('rank-', '')));
    expect(swaps(plain)).toHaveLength(c.changes);
    expect(swaps(reduced)).toHaveLength(c.changes);
    // Within one 3 px step of the finger.
    swaps(reduced).forEach((y, i) => expect(Math.abs(y - swaps(plain)[i]!), `swap ${i + 1} at ${y}, ${swaps(plain)[i]} with motion`).toBeLessThanOrEqual(3));
    // The other rows are only ever drawn in a resting place; with motion on they are seen on the way.
    expect(reduced.between).toBeLessThanOrEqual(1);
    expect(plain.between).toBeGreaterThan(3);
    // Let go: from under the finger to its place, nothing in between.
    expect(reduced.dropTops.length).toBeLessThanOrEqual(2);
  });
}

test('Reduce Motion on: the arrows still reorder', async ({ page }) => {
  await openRank(page, 'reduce');
  await page.getByRole('button', { name: 'Move Abs up', exact: true }).tap();
  await expect.poll(() => order(page)).toEqual(['lats', 'side_delts', 'biceps', 'abs', 'quads']);
  await page.getByRole('button', { name: /^Move Lats.* down$/ }).tap();
  await expect.poll(() => order(page)).toEqual(['side_delts', 'lats', 'biceps', 'abs', 'quads']);
});
