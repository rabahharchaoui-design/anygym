// GOLDEN 4: a hotel gym. Settings, + New gym, Hotel gym, Make active, then Quick workout fits that gym.
import { expect, test } from '../fixtures';
import { dbAll } from '../workout-helpers';
import { gearMissing, openTargets, pastIntake, pickTarget, waitForTargets } from '../helpers/quick';
import { typeRack } from '../helpers/newGym';

test.describe.configure({ retries: 0 });

type Gym = { id: string; name: string; isActive: boolean; equipment: string[] };
type Sess = { id: string; gymId: string; endedAt?: number; exerciseIds: string[] };

test('golden: switch to a hotel gym and Quick workout fits what is there', async ({ page }) => {
  await pastIntake(page);
  const home = (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!;
  await page.getByTestId('tab-you').tap();
  await page.getByTestId('settings-gyms').tap();
  await expect(page.getByTestId('gyms-list')).toBeVisible();
  await page.getByTestId('settings-new-gym').tap();
  await page.getByTestId('preset-hotel').tap();
  await expect(page.getByTestId('new-gym-equipment')).toBeVisible();
  await typeRack(page); // PLAN G1b: the rack is typed, never the kind's
  await page.getByTestId('add-gym').tap();
  await expect(page.getByTestId('gyms-list')).toContainText('Hotel gym');
  await page.getByRole('button', { name: 'Make active' }).tap();
  await expect.poll(async () => (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)?.name).toBe('Hotel gym');
  const hotel = (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!;
  expect(hotel.id).not.toBe(home.id);
  expect(hotel.equipment).not.toContain('barbell');

  await page.goto('./');
  await page.getByTestId('build-card').tap();
  await expect(page.getByRole('heading', { name: 'Quick workout' })).toBeVisible();
  await page.getByTestId('min-30').tap();
  await expect(page.getByTestId('min-30')).toHaveAttribute('aria-pressed', 'true');
  // PLAN Q3a1: the target rows (the idea cards before it); some open a workout here, and the ones that
  // cannot say so. Every move started uses only gear this hotel has (patterns.json), as the cards' gear icons did.
  await waitForTargets(page);
  expect(await openTargets(page).count()).toBeGreaterThan(0);
  await pickTarget(page);
  await page.getByTestId('quick-start').tap();
  await expect(page.getByTestId('check-current')).toBeVisible();
  const started = (await dbAll<Sess>(page, 'sessions')).find((s) => s.endedAt === undefined)!;
  expect(started.gymId).toBe(hotel.id);
  expect(started.exerciseIds.length).toBeGreaterThan(0);
  // Nothing that needs a barbell or a rack in a hotel room.
  for (const id of started.exerciseIds) expect(id, id).not.toMatch(/^barbell-/);
  expect(gearMissing(started.exerciseIds, hotel.equipment)).toEqual([]);
});
