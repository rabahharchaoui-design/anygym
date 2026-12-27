// Dumbbells ticked, but which ones never answered in this unit: a changed plan day and Quick say "not set
// yet" (never "no dumbbells here") and lead to where they are set.
import { expect, test, type Page } from './fixtures';
import { touchSwipe } from './helpers/touchSwipe';
import { dbAll, dbPut, navIdle, usePlan, watchErrors } from './workout-helpers';

type Gym = { id: string; isActive: boolean; dumbbellRange: unknown; equipment: string[]; unit: string };
const NOT_SET = /dumbbells not set in lb yet/i;

test.beforeEach(() => test.skip(!['iPhone 15', 'iPhone SE'].includes(test.info().project.name), 'iPhone 15 and iPhone SE'));

const activeGym = async (page: Page) => (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!;

async function gymWith(page: Page, equipment: string[]): Promise<Gym> {
  await page.goto('./');
  await expect(page.getByTestId('gym-pill').first()).toBeVisible();
  const gym = { ...(await activeGym(page)), equipment, dumbbellRange: null };
  await dbPut(page, { gyms: [gym] });
  await page.reload();
  return gym;
}

async function typeRack(page: Page) {
  await expect(page.getByTestId('range-min')).toBeFocused();
  for (const [field, value] of [['min', '5'], ['max', '50'], ['step', '5']] as const) await page.getByTestId(`range-${field}`).fill(value);
  await expect.poll(async () => (await activeGym(page)).dumbbellRange).toEqual({ min: 5, max: 50, step: 5 });
}

test('a plan day: Today and the workout say the dumbbells are not set; the row leads to them', async ({ page }) => {
  const errors = watchErrors(page);
  await gymWith(page, ['dumbbells']);
  await usePlan(page);
  await page.goto('./#/');
  await expect(page.getByTestId('next-up-swap').first()).toContainText(/not set in lb yet|no .+ here/);
  await expect(page.getByTestId('next-up-swaps')).not.toContainText('no dumbbells here');
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  const lines = page.locator('[data-testid^="swap-line-"]').filter({ hasText: NOT_SET });
  await expect(lines.first()).toBeVisible();
  await expect(page.getByText(/no dumbbells here/i)).toHaveCount(0);
  const list = page.url();
  // Restore is on the line: the plan's own dumbbell move is back, and its picker leads to the rack.
  const restore = lines.first().getByRole('button', { name: /^Restore / });
  const name = (await restore.getAttribute('aria-label'))!.replace('Restore ', '');
  await restore.tap();
  await page.getByRole('button', { name: new RegExp(`^${name}, `) }).tap();
  await page.getByTestId('weight-cell').first().tap();
  await page.getByRole('dialog', { name: 'Pick the weight' }).getByRole('link', { name: 'Set them in Settings' }).tap();
  await typeRack(page);
  // What changed at the start never goes on saying they are not set.
  await page.goto(list);
  await expect(page.locator('[data-testid^="row-"]').first()).toBeVisible();
  await expect(page.getByText(NOT_SET)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Quick: the row that only waits for the dumbbells opens them, and builds on return', async ({ page }) => {
  const errors = watchErrors(page);
  const gym = await gymWith(page, ['dumbbells']);
  await page.goto('./#/quick');
  const full = page.getByTestId('target-full');
  await expect(full.getByTestId('target-missing')).toContainText('Dumbbells not set in lb yet.');
  await expect(page.getByTestId('target-chest')).not.toContainText('not set');
  await full.tap();
  await expect(page).toHaveURL(new RegExp(`#/settings/gyms/${gym.id}/equipment$`));
  await typeRack(page);
  // The edge swipe back has Quick under the finger, as its Back button goes there.
  await navIdle(page);
  const swipe = touchSwipe(page, { x: 8, y: 300, dx: 260, dy: 0, steps: 40, stepMs: 25 });
  await expect(page.locator('[inert]').getByTestId('target-full')).toBeVisible();
  await swipe;
  await expect(page).toHaveURL(/#\/quick/);
  await expect(full).toHaveAttribute('data-available', 'true');
  expect(errors).toEqual([]);
});
