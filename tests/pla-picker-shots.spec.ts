import { expect, test, type Page } from './fixtures';
import { shotIn } from './helpers/auditShot';
import { largestTextExact } from './helpers/largeText';
import { dbAll, dbPut } from './workout-helpers';

// PLAN PL-a round 2: the 7 Point & Lift machines in the gym's own equipment picker (Machines group,
// the generic drawing), whole names and 44 pt tiles at normal and largest text; and the G1 check's
// honest count for a full gym preset (29 of 36 on). Shots for review in reports/monolith/pl-a/.
const SHOTS = 'reports/monolith/pl-a';
const NEW = ['hack_squat', 'standing_calf_raise', 'ab_crunch_machine', 'preacher_curl_bench', 'rear_delt_fly_machine', 't_bar_row', 'chest_supported_row'];
const LABEL: Record<string, string> = {
  hack_squat: 'Hack squat',
  standing_calf_raise: 'Standing calf raise machine',
  ab_crunch_machine: 'Ab crunch machine',
  preacher_curl_bench: 'Preacher curl bench',
  rear_delt_fly_machine: 'Rear delt fly machine',
  t_bar_row: 'T bar row',
  chest_supported_row: 'Chest supported row',
};
type Gym = { id: string; name: string; type: string; isActive: boolean; equipment: string[]; createdAt: number; lastUsedAt?: number; equipmentCheckedAt?: number; [k: string]: unknown };

/** Each new tile: visible, at least 44 pt, its drawing in, its whole name shown (no clipping). */
async function checkTiles(page: Page) {
  for (const id of NEW) {
    const tile = page.getByTestId(`equip-${id}`);
    await tile.scrollIntoViewIfNeeded();
    await expect(tile).toBeVisible();
    const box = (await tile.boundingBox())!;
    expect(box.height, `${id} tall enough`).toBeGreaterThanOrEqual(44);
    expect(box.width, `${id} wide enough`).toBeGreaterThanOrEqual(44);
    await expect(tile.locator('svg[data-art]')).toHaveAttribute('data-art', id);
    await expect(tile).toContainText(LABEL[id]!);
    const clipped = await tile.evaluate((el) =>
      Array.from(el.querySelectorAll<HTMLElement>('*'))
        .filter((n) => n.childElementCount === 0 && (n.textContent ?? '').trim().length > 0)
        .some((n) => n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 1 || getComputedStyle(n).textOverflow === 'ellipsis'),
    );
    expect(clipped, `${id} name whole`).toBe(false);
  }
}

test('the gym picker shows the 7 machines with the generic drawing, whole names, 44 pt, normal and largest text @matrix', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByTestId('gym-pill').first()).toBeVisible();
  const gym = (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!;
  await page.goto(`./#/settings/gyms/${gym.id}/equipment`);
  await expect(page.getByTestId('equip-hack_squat')).toBeVisible();
  await expect(page.getByText('29 of 36 on')).toBeVisible();
  await checkTiles(page);
  await page.getByTestId('equip-hack_squat').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -60));
  await shotIn(page, SHOTS, 'picker-machines');
  await largestTextExact(page);
  await checkTiles(page);
  await page.getByTestId('equip-hack_squat').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -60));
  await shotIn(page, SHOTS, 'picker-machines-largest-text');
});

test('the G1 check header counts honestly for a full gym preset: 29 of 36 on @matrix', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByTestId('gym-pill').first()).toBeVisible();
  const base = (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!;
  expect(base.equipment).toHaveLength(29);
  const hotel: Gym = { ...base, id: 'pla-harbor', name: 'Harbor Hotel', type: 'full', isActive: false, createdAt: base.createdAt + 5 };
  delete hotel.lastUsedAt;
  delete hotel.equipmentCheckedAt;
  await dbPut(page, { gyms: [hotel] });
  await page.reload();
  await page.getByTestId('gym-pill').first().tap();
  await page.getByRole('dialog').getByTestId('gym-pla-harbor').tap();
  const check = page.getByTestId('gym-check');
  await expect(check.getByRole('heading', { name: 'What does Harbor Hotel have?' })).toBeVisible();
  await expect(check.getByText('29 of 36 on')).toBeVisible();
  await shotIn(page, SHOTS, 'g1-check-full-preset');
});
