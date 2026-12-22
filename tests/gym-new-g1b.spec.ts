import { expect, test, type Locator, type Page } from './fixtures';
import { largestText } from './helpers/largeText';
import { simulateSafeAreas } from './helpers/layout';
import { shotIn } from './helpers/auditShot';
import { pickNoDumbbells, typeRack } from './helpers/newGym';
import { dbAll, dbPut, usePlan } from './workout-helpers';

// PLAN G1b (docs/gym-check-g1.md, G1b and G1c note 1): every new gym asks for its equipment. The New
// gym form never pre-fills the rack and saving it confirms; gyms made without asking (first start
// "My Gym", an intake that skipped equipment) ask once from a slim row on Today that opens the G1
// check (Looks right: gone for good; Not now: back the next day). "No dumbbells" beside the heaviest
// in the New gym form, the G1 check and Settings, in sync with the Dumbbells tile, with Undo.
type Gym = { id: string; name: string; type: string; isActive: boolean; equipment: string[]; dumbbellRange: { min: number; max: number; step: number } | null; equipmentCheckedAt?: number; createdAt: number; [k: string]: unknown };
const SHOTS = 'reports/monolith/g1b';
const PROFILE = { id: 'me', defaultUnit: 'lb', createdAt: 1, intakeDoneAt: 1, intake: { goal: 'muscle', experience: '1_2y', minutes: 45 } };
const LATER_KEY = 'anygym.gymCheckLater';

const gyms = (page: Page) => dbAll<Gym>(page, 'gyms');
const activeGym = async (page: Page) => (await gyms(page)).find((g) => g.isActive)!;
const row = (page: Page) => page.getByTestId('gym-check-row');
const check = (page: Page) => page.getByTestId('gym-check');
const sheet = (page: Page) => page.getByRole('dialog');

/** Past the intake at the first start "My Gym" (made without asking). `intake`: extra saved answers. */
async function firstStart(page: Page, intake: Record<string, unknown> = {}, gym: Partial<Gym> = {}) {
  await page.goto('./');
  await expect.poll(async () => (await gyms(page)).length).toBeGreaterThan(0);
  const base = await activeGym(page);
  const next: Gym = { ...base, ...gym };
  if (!('equipmentCheckedAt' in gym)) delete next.equipmentCheckedAt;
  await dbPut(page, { profile: [{ ...PROFILE, intake: { ...PROFILE.intake, ...intake } }], gyms: [next] });
  await page.reload();
  await expect(page.getByTestId('gym-pill').first()).toBeVisible();
  return next;
}

const minSide = async (l: Locator) => {
  const b = (await l.boundingBox())!;
  return Math.min(b.width, b.height);
};
/** Text cut by its own box or past the screen edge inside `scope`. */
const cut = (scope: Locator) =>
  scope.evaluate((root) => {
    const out: string[] = [];
    for (const el of [root, ...Array.from(root.querySelectorAll<HTMLElement>('*'))] as HTMLElement[]) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      // FIT2b, approved by the owner Dec 20: each kind's hint is read by a screen reader only (1 px, clipped), the picked one drawn under the grid.
      if (r.width <= 1 && r.height <= 1) continue;
      const s = getComputedStyle(el);
      if (s.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1) out.push(`"${el.textContent!.trim().slice(0, 30)}" cut`);
      if (r.left < -1 || r.right > innerWidth + 1) out.push(`"${el.textContent!.trim().slice(0, 30)}" off screen`);
    }
    return out;
  });

test('after an intake that skipped equipment, Today asks once: the row opens the G1 check; Not now hides it until the next day @matrix', async ({ page }) => {
  await simulateSafeAreas(page);
  const gym = await firstStart(page, { place: 'hotel', skipped: ['equipment'] }, { name: 'Hotel gym', type: 'hotel' });
  await expect(row(page)).toHaveText('Check what Hotel gym has');
  expect(await minSide(row(page)), 'a 44 pt tap').toBeGreaterThanOrEqual(44);
  expect(await cut(page.locator('body'))).toEqual([]);
  await shotIn(page, SHOTS, 'today-row');
  await row(page).tap();
  await expect(check(page).getByRole('heading', { name: 'What does Hotel gym have?' })).toBeVisible();
  const before = JSON.stringify(await activeGym(page));
  await page.getByTestId('gym-check-later').tap();
  await expect(sheet(page)).toHaveCount(0);
  await expect(row(page)).toHaveCount(0);
  // Not now wrote nothing: the gym is byte for byte as it was, still unconfirmed.
  expect(JSON.stringify(await activeGym(page))).toBe(before);
  await page.reload();
  await expect(page.getByTestId('gym-pill').first()).toBeVisible();
  await page.waitForTimeout(400);
  await expect(row(page), 'hidden for the rest of the day').toHaveCount(0);
  // The next day (the stored Not now is from yesterday): it asks again.
  await page.evaluate(([k, id]) => localStorage.setItem(k!, JSON.stringify({ gymId: id, day: '2000-01-01' })), [LATER_KEY, gym.id] as const);
  await page.reload();
  await expect(row(page)).toBeVisible();
});

test('first start "My Gym": the row, Looks right saves and the row is gone for good, after a reload too @matrix', async ({ page }) => {
  await firstStart(page);
  await expect(row(page)).toHaveText('Check what My Gym has');
  await row(page).tap();
  await expect(check(page)).toBeVisible();
  await page.getByTestId('gym-check-ok').tap();
  await expect(sheet(page)).toHaveCount(0);
  await expect.poll(async () => (await activeGym(page)).equipmentCheckedAt).toEqual(expect.any(Number));
  await expect(row(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('gym-pill').first()).toBeVisible();
  await page.waitForTimeout(400);
  await expect(row(page)).toHaveCount(0);
});

test('a confirmed gym never sees the row, and none shows during a workout', async ({ page }) => {
  await firstStart(page, {}, { equipmentCheckedAt: Date.now() - 400 * 86_400_000 });
  await page.waitForTimeout(400);
  await expect(row(page), 'confirmed, even long ago').toHaveCount(0);
  // Unconfirmed, with a workout in progress: no row while it lasts.
  await usePlan(page);
  await dbPut(page, { gyms: [{ ...(await activeGym(page)), equipmentCheckedAt: undefined }] });
  await page.reload();
  await expect(row(page)).toBeVisible();
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page.getByTestId('workout-title')).toBeVisible();
  await page.goto('./');
  await expect(page.getByTestId('gym-pill').first()).toBeVisible();
  await page.waitForTimeout(400);
  await expect(row(page)).toHaveCount(0);
});

test('Start stays on the first screen at 393 x 852 with the row there @matrix', async ({ page }) => {
  await simulateSafeAreas(page);
  if (test.info().project.name === 'iPhone 15') await page.setViewportSize({ width: 393, height: 852 });
  await firstStart(page);
  await usePlan(page);
  await expect(row(page)).toBeVisible();
  const start = page.getByRole('button', { name: 'Start', exact: true });
  await expect(start).toBeVisible();
  if (test.info().project.name === 'iPhone 15') {
    const scrolled = await page.evaluate(() => document.scrollingElement?.scrollTop ?? 0);
    expect(scrolled).toBe(0);
    await expect(start).toBeInViewport({ ratio: 1 });
    const bar = await page.getByRole('navigation').last().boundingBox();
    const s = (await start.boundingBox())!;
    if (bar) expect(s.y + s.height, 'Start clears the tab bar').toBeLessThanOrEqual(bar.y + 1);
  }
  await shotIn(page, SHOTS, 'today-row-plan');
});

test('+ New gym: the rack starts empty for every kind, Add waits for it, a typed rack is saved and the gym never asks on its first switch @matrix', async ({ page }) => {
  await simulateSafeAreas(page);
  const base = await firstStart(page, {}, { equipmentCheckedAt: 1 });
  await page.goto('./#/settings/gyms');
  await page.getByTestId('settings-new-gym').tap();
  const form = page.getByTestId('new-gym');
  for (const kind of ['hotel', 'full', 'home']) {
    await form.getByTestId(`preset-${kind}`).tap();
    if (kind === 'home') await form.getByTestId('equip-dumbbells').tap();
    for (const k of ['min', 'max', 'step']) await expect(form.getByTestId(`range-${k}`), `${kind} ${k}`).toHaveValue('');
    // No example number either: an empty field never looks like an assumed rack.
    for (const k of ['min', 'max', 'step']) expect((await form.getByTestId(`range-${k}`).getAttribute('placeholder')) ?? '', `${kind} ${k} placeholder`).not.toMatch(/\d/);
    await expect(page.getByTestId('add-gym')).toBeDisabled();
    await expect(sheet(page)).toContainText('Type the dumbbells it has');
    await expect(form.getByTestId('range-cap')).toHaveText('Type the heaviest, or pick No dumbbells.');
  }
  await form.getByTestId('preset-hotel').tap();
  await expect(form.getByTestId('new-gym-started')).toHaveText("Started from a typical hotel gym. Tap anything it doesn't have.");
  await form.getByTestId('dumbbell-range').scrollIntoViewIfNeeded();
  await shotIn(page, SHOTS, 'new-gym-empty');
  await form.getByTestId('gym-name').fill('Harbor Hotel');
  await typeRack(page, { min: '5', max: '40', step: '5' });
  await expect(page.getByTestId('add-gym')).toBeEnabled();
  await form.getByTestId('dumbbell-range').scrollIntoViewIfNeeded();
  await shotIn(page, SHOTS, 'new-gym-filled');
  await page.getByTestId('add-gym').tap();
  await expect(page.getByTestId('gyms-list')).toContainText('Harbor Hotel');
  const made = (await gyms(page)).find((g) => g.name === 'Harbor Hotel')!;
  expect(made).toMatchObject({ dumbbellRange: { min: 5, max: 40, step: 5 }, isActive: false });
  expect(made.equipmentCheckedAt).toEqual(expect.any(Number));
  // Its first switch from Today is one tap: no check.
  await page.goto('./');
  await page.getByTestId('gym-pill').first().tap();
  await sheet(page).getByTestId(`gym-${made.id}`).tap();
  await expect.poll(async () => (await activeGym(page)).id).toBe(made.id);
  await expect(check(page)).toHaveCount(0);
  await expect(row(page)).toHaveCount(0);
  expect(base.id).not.toBe(made.id);
});

test('No dumbbells in the New gym form: dumbbells off (their tile too), Add without a number, Undo brings back what was typed @matrix', async ({ page }) => {
  await simulateSafeAreas(page);
  await firstStart(page, {}, { equipmentCheckedAt: 1 });
  await page.goto('./#/settings/gyms');
  await page.getByTestId('settings-new-gym').tap();
  const form = page.getByTestId('new-gym');
  await form.getByTestId('preset-hotel').tap();
  expect(await minSide(form.getByTestId('range-none')), 'a 44 pt tap').toBeGreaterThanOrEqual(44);
  await form.getByTestId('range-min').fill('5');
  await form.getByTestId('range-max').fill('30');
  await form.getByTestId('range-step').fill('5');
  await pickNoDumbbells(page);
  await expect(form.getByTestId('equip-dumbbells')).toHaveAttribute('aria-pressed', 'false');
  await expect(form.getByTestId('dumbbell-range')).toHaveCount(0);
  expect(await minSide(form.getByTestId('range-none-undo')), 'a 44 pt tap').toBeGreaterThanOrEqual(44);
  await form.getByTestId('range-none-done').scrollIntoViewIfNeeded();
  await shotIn(page, SHOTS, 'new-gym-no-dumbbells');
  // Undo: dumbbells on again, with the rack as typed.
  await form.getByTestId('range-none-undo').tap();
  await expect(form.getByTestId('equip-dumbbells')).toHaveAttribute('aria-pressed', 'true');
  await expect(form.getByTestId('range-max')).toHaveValue('30');
  // The tile is the same state: off by the tile, the rack goes; No dumbbells again, then Add.
  await pickNoDumbbells(page);
  await form.getByTestId('gym-name').fill('Tiny Inn');
  await expect(page.getByTestId('add-gym')).toBeEnabled();
  await page.getByTestId('add-gym').tap();
  await expect(page.getByTestId('gyms-list')).toContainText('Tiny Inn');
  const made = (await gyms(page)).find((g) => g.name === 'Tiny Inn')!;
  expect(made.equipment).not.toContain('dumbbells');
  expect(made.dumbbellRange).toBeNull();
  expect(made.equipmentCheckedAt).toEqual(expect.any(Number));
});

test('No dumbbells in the G1 check and in Settings: saved at once as dumbbells off, Undo puts the rack back @matrix', async ({ page }) => {
  await firstStart(page);
  const gym = await activeGym(page);
  const rack = gym.dumbbellRange;
  expect(rack, 'My Gym starts with a rack').not.toBeNull();
  // The G1 check, from Today's row.
  await row(page).tap();
  await expect(check(page)).toBeVisible();
  await check(page).getByTestId('range-none').scrollIntoViewIfNeeded();
  await check(page).getByTestId('range-none').tap();
  await expect.poll(async () => (await activeGym(page)).equipment).not.toContain('dumbbells');
  expect((await activeGym(page)).dumbbellRange).toBeNull();
  await expect(check(page).getByTestId('equip-dumbbells')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('gym-check-ok')).toBeEnabled();
  await shotIn(page, SHOTS, 'check-no-dumbbells');
  await check(page).getByTestId('range-none-undo').tap();
  await expect.poll(async () => (await activeGym(page)).dumbbellRange).toEqual(rack);
  expect((await activeGym(page)).equipment).toContain('dumbbells');
  expect((await activeGym(page)).equipmentCheckedAt, 'an edit alone never confirms').toBeUndefined();
  await page.getByTestId('gym-check-later').tap();
  await expect(sheet(page)).toHaveCount(0);

  // Settings' gym equipment.
  await page.goto(`./#/settings/gyms/${gym.id}/equipment`);
  const picker = page.getByTestId('gym-equipment');
  await picker.getByTestId('range-none').scrollIntoViewIfNeeded();
  await picker.getByTestId('range-none').tap();
  await expect.poll(async () => (await activeGym(page)).equipment).not.toContain('dumbbells');
  await expect(picker.getByTestId('equip-dumbbells')).toHaveAttribute('aria-pressed', 'false');
  await shotIn(page, SHOTS, 'settings-no-dumbbells');
  await picker.getByTestId('range-none-undo').tap();
  await expect.poll(async () => (await activeGym(page)).dumbbellRange).toEqual(rack);
  await expect(picker.getByTestId('range-max')).toHaveValue(String(rack!.max));
});

test('heaviest alone clears the hint and turns Add on; the saved rack is that one dumbbell (issue 22)', async ({ page }) => {
  await firstStart(page, {}, { equipmentCheckedAt: 1 });
  await page.goto('./#/settings/gyms');
  await page.getByTestId('settings-new-gym').tap();
  const form = page.getByTestId('new-gym');
  await form.getByTestId('preset-hotel').tap();
  await form.getByTestId('gym-name').fill('Harbor Hotel');
  await form.getByTestId('dumbbell-range').scrollIntoViewIfNeeded();
  await form.getByTestId('range-max').fill('50');
  await expect(form.getByTestId('range-cap')).toHaveText('Heaviest here: 50 lb, about 22.7 kg');
  await expect(form.getByTestId('range-min')).toHaveValue('');
  await expect(form.getByTestId('range-step')).toHaveValue('');
  await expect(page.getByTestId('add-gym')).toBeEnabled();
  // Lightest without the step is not a rack yet: Add waits, and the hint names the step.
  await form.getByTestId('range-min').fill('5');
  await expect(page.getByTestId('add-gym')).toBeDisabled();
  await expect(form.getByTestId('range-cap')).toHaveText('Type the step too.');
  await form.getByTestId('range-min').fill('');
  await expect(form.getByTestId('range-cap')).toHaveText('Heaviest here: 50 lb, about 22.7 kg');
  await expect(page.getByTestId('add-gym')).toBeEnabled();
  await page.getByTestId('add-gym').tap();
  await expect(page.getByTestId('gyms-list')).toContainText('Harbor Hotel');
  const made = (await gyms(page)).find((g) => g.name === 'Harbor Hotel')!;
  expect(made.dumbbellRange).toEqual({ min: 50, max: 50, step: 0.25, heaviestOnly: true });
  expect(made.equipment).toContain('dumbbells');
  expect(made.equipmentCheckedAt).toEqual(expect.any(Number));
});

test('gym check: heaviest alone turns Looks right on (issue 22)', async ({ page }) => {
  await firstStart(page, {}, { equipment: ['dumbbells'], dumbbellRange: null });
  await expect(row(page)).toHaveText('Check what My Gym has');
  await row(page).tap();
  await expect(check(page)).toBeVisible();
  await expect(page.getByTestId('gym-check-ok')).toBeDisabled();
  const range = check(page).getByTestId('dumbbell-range');
  await range.scrollIntoViewIfNeeded();
  await range.getByTestId('range-max').fill('80');
  await expect(range.getByTestId('range-cap')).toHaveText('Heaviest here: 80 lb, about 36.3 kg');
  await expect.poll(async () => (await activeGym(page)).dumbbellRange).toEqual({ min: 80, max: 80, step: 0.25, heaviestOnly: true });
  await expect(page.getByTestId('gym-check-ok')).toBeEnabled();
  await page.getByTestId('gym-check-ok').tap();
  await expect(sheet(page)).toHaveCount(0);
  await expect.poll(async () => (await activeGym(page)).equipmentCheckedAt).toEqual(expect.any(Number));
  expect((await activeGym(page)).dumbbellRange).toEqual({ min: 80, max: 80, step: 0.25, heaviestOnly: true });
});

test('largest text: the row and the New gym form are whole, nothing clipped @matrix', async ({ page }) => {
  await simulateSafeAreas(page);
  await firstStart(page);
  await expect(row(page)).toBeVisible();
  await largestText(page);
  expect(await cut(page.locator('body'))).toEqual([]);
  expect(await minSide(row(page))).toBeGreaterThanOrEqual(44);
  await shotIn(page, SHOTS, 'today-row-large');
  await page.goto('./#/settings/gyms');
  await page.getByTestId('settings-new-gym').tap();
  const form = page.getByTestId('new-gym');
  await form.getByTestId('preset-hotel').tap();
  await expect(form.getByTestId('dumbbell-range')).toBeVisible();
  await largestText(page);
  await form.getByTestId('range-none').scrollIntoViewIfNeeded();
  expect(await cut(form)).toEqual([]);
  expect(await minSide(form.getByTestId('range-none'))).toBeGreaterThanOrEqual(44);
  await shotIn(page, SHOTS, 'new-gym-large');
});
