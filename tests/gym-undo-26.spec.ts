// Issue #26: two tabs. Home deleted in tab A, Hotel (active) deleted in tab B, then Undo in tab A: Home
// is back, and Full, which took over, is still the one active gym in both tabs after a reload.
import { expect, test, type Page } from './fixtures';
import { dbAll, dbPut, watchErrors } from './workout-helpers';

type G = { id: string; name: string; isActive: boolean; createdAt: number };
const activeNames = async (page: Page) => (await dbAll<G>(page, 'gyms')).filter((g) => g.isActive).map((g) => g.name);

test('Undo of a gym deleted before the other tab deleted the active one leaves the new active gym active', async ({ page, context }) => {
  const errors = watchErrors(page);
  await page.goto('./#/settings/gyms');
  await expect(page.getByTestId('gyms-list')).toBeVisible();
  const first = (await dbAll<G>(page, 'gyms'))[0]!;
  await dbPut(page, {
    gyms: [
      { ...first, name: 'Full', isActive: false },
      { ...first, id: 'home', name: 'Home', isActive: false, createdAt: first.createdAt + 1 },
      { ...first, id: 'hotel', name: 'Hotel', isActive: true, createdAt: first.createdAt + 2 },
    ],
  });
  const other = await context.newPage();
  await other.goto('./#/settings/gyms/hotel');
  await expect(other.getByTestId('delete-gym')).toBeEnabled();
  await page.goto('./#/settings/gyms/home');
  await expect(page.getByTestId('delete-gym')).toBeEnabled();

  await page.getByTestId('delete-gym').tap();
  await expect(page.getByTestId('toast-text')).toContainText('Deleted');
  await other.getByTestId('delete-gym').tap();
  await expect.poll(() => activeNames(other)).toEqual(['Full']);
  await page.getByRole('button', { name: 'Undo' }).tap();
  await expect(page.getByTestId('gyms-row-home')).toBeVisible();

  expect((await dbAll<G>(page, 'gyms')).map((g) => g.name).sort()).toEqual(['Full', 'Home']);
  expect(await activeNames(page)).toEqual(['Full']);
  for (const p of [page, other]) {
    await p.goto('./#/settings/gyms');
    await p.reload();
    await expect(p.getByTestId(`gyms-row-${first.id}`)).toHaveAttribute('aria-current', 'true');
    await expect(p.getByTestId('gyms-row-home')).not.toHaveAttribute('aria-current', 'true');
  }
  await page.goto('./#/');
  await expect(page.getByTestId('gym-pill')).toContainText('Full');
  expect(errors).toEqual([]);
});
