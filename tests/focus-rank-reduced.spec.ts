// Your priorities (intake) with Reduce Motion on (SPEC 13.2, 23.3): dragging a row by its handle still
// reorders, but every row is always drawn in its place: nothing follows the finger, nothing slides.
// With Reduce Motion off the drag moves the row as before.
import { expect, test, type Page } from './fixtures';
import { dragHandleUp } from './helpers/reviewDrag';

test.use({ intake: 'fresh' });

const PICKS = ['lats', 'side_delts', 'biceps', 'quads', 'abs'];
const DRAFT = { step: 'focus', answers: { goal: 'muscle', goals: ['muscle'], units: { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' }, focusPicks: PICKS } };
const rows = (page: Page) => page.getByTestId('focus-rank').locator('li');
const order = (page: Page) => rows(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!.replace('rank-', '')));

async function openRank(page: Page) {
  await page.addInitScript((d) => localStorage.setItem('anygym.intakeDraft', d), JSON.stringify(DRAFT));
  await page.goto('./');
  await page.getByTestId('focus-rank-open').tap();
  await expect(rows(page)).toHaveCount(PICKS.length);
  expect(await order(page)).toEqual(PICKS);
}

/** From now on, the furthest any row was ever drawn from its own place in the list (px), every frame. */
const watchRows = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __offPlace: number };
    w.__offPlace = 0;
    const list = document.querySelector<HTMLElement>('[data-testid="focus-rank"] li')!.parentElement!;
    const look = () => {
      const top = list.getBoundingClientRect().top;
      const first = Math.min(...[...list.children].map((li) => (li as HTMLElement).offsetTop));
      const border = list.clientTop;
      // offsetTop knows nothing of transforms: it is where the row belongs.
      for (const li of list.children) w.__offPlace = Math.max(w.__offPlace, Math.abs(li.getBoundingClientRect().top - top - border - ((li as HTMLElement).offsetTop - first)));
      requestAnimationFrame(look);
    };
    look();
  });
const offPlace = (page: Page) => page.evaluate(() => (window as unknown as { __offPlace: number }).__offPlace);
const handle = (page: Page, name: string) => page.getByRole('button', { name: `Drag ${name}`, exact: true });

test.describe('Reduce Motion on', () => {
  test.use({ reducedMotion: 'reduce' });
  test('a drag and the arrows reorder at once: no row is ever drawn out of its place @matrix', async ({ page }) => {
    await openRank(page);
    await watchRows(page);
    await dragHandleUp(handle(page, 'Abs'), 2);
    expect(await order(page)).toEqual(['lats', 'side_delts', 'abs', 'biceps', 'quads']);
    await page.getByRole('button', { name: 'Move Abs up', exact: true }).tap();
    await expect.poll(() => order(page)).toEqual(['lats', 'abs', 'side_delts', 'biceps', 'quads']);
    await page.getByRole('button', { name: /^Move Lats.* down$/ }).tap();
    await expect.poll(() => order(page)).toEqual(['abs', 'lats', 'side_delts', 'biceps', 'quads']);
    expect(await offPlace(page)).toBeLessThanOrEqual(1);
  });
});

test('Reduce Motion off: the dragged row follows the finger as before', async ({ page }) => {
  await openRank(page);
  await watchRows(page);
  await dragHandleUp(handle(page, 'Abs'), 2);
  expect(await order(page)).toEqual(['lats', 'side_delts', 'abs', 'biceps', 'quads']);
  expect(await offPlace(page)).toBeGreaterThan(20);
});
