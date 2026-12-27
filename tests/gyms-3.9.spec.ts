// PLAN 3.9 (SPEC 19): gym switching everywhere. DONE (Vitest in src/db/__tests__/gyms-3.9.test.ts, 13 tests).
// this file covers Settings Gyms (add, rename, make active, delete), the pill on Today / day list / Run,
// the mid workout preview with Undo, and fit at SE, 320 and 130% text.
import { expect, test, type Page } from './fixtures';
import { checkLayout, fullyShown, simulateSafeAreas } from './helpers/layout';
import { dbAll, pastDoubleTap, shotOn, usePlan, watchErrors, watchTaps } from './workout-helpers';
import { typeRack } from './helpers/newGym';
import { DOUBLE_TAP_MS, GUARD_PX } from './helpers/touch';

type G = { id: string; name: string; city?: string; isActive: boolean; type: string };
type Sess = { id: string; gymId: string; exerciseIds: string[]; swaps?: unknown[]; endedAt?: number };

const gyms = (page: Page) => dbAll<G>(page, 'gyms');
const session = async (page: Page) => (await dbAll<Sess>(page, 'sessions')).find((s) => s.endedAt === undefined)!;

const text130 = (page: Page, scope: string) =>
  page.evaluate((root) => {
    const els = Array.from(document.querySelectorAll<HTMLElement>(`${root}, ${root} *`));
    const sizes = els.map((el) => {
      const s = getComputedStyle(el);
      return { el, size: parseFloat(s.fontSize), line: parseFloat(s.lineHeight) };
    });
    for (const { el, size, line } of sizes) {
      el.style.fontSize = `${size * 1.3}px`;
      if (Number.isFinite(line)) el.style.lineHeight = `${line * 1.3}px`;
    }
  }, scope);

/** Today → Settings → Gyms. */
const openGyms = async (page: Page) => {
  await page.goto('./');
  await page.getByTestId('tab-you').tap();
  await page.getByTestId('settings-gyms').tap();
  await expect(page.getByTestId('gyms-list')).toBeVisible();
};

/** + New gym in Settings: a hotel gym with a name and city. */
const addHotel = async (page: Page, name = 'Hotel in Tokyo', city = 'Tokyo') => {
  await page.getByTestId('settings-new-gym').tap();
  await page.getByTestId('preset-hotel').tap();
  await page.getByTestId('gym-name').fill(name);
  await page.getByTestId('gym-city').fill(city);
  await typeRack(page); // PLAN G1b: the rack is typed, never the kind's
  await page.getByTestId('add-gym').tap();
  await expect(page.getByTestId('gyms-list')).toContainText(name);
};

const rowOf = (page: Page, name: string) => page.getByTestId('gyms-list').locator('button', { hasText: name });

test('add a hotel gym in Settings, make it active, Today shows the pill, the day list swaps with the reason @matrix', async ({ page }) => {
  const errors = watchErrors(page);
  await openGyms(page);
  await expect.poll(async () => (await gyms(page)).length).toBe(1);
  await expect(page.getByTestId('gyms-list')).toContainText('Active');
  await addHotel(page);
  await expect(rowOf(page, 'Hotel in Tokyo')).toContainText('Tokyo');
  await expect(rowOf(page, 'Hotel in Tokyo')).toContainText('Dumbbells');
  await shotOn(page, '3.9', 'gyms-list');
  // Added, not active yet.
  expect((await gyms(page)).filter((g) => g.isActive)).toHaveLength(1);

  await rowOf(page, 'Hotel in Tokyo').tap();
  await page.getByTestId('make-active').tap();
  await expect(page.getByTestId('gym-is-active')).toBeVisible();
  await shotOn(page, '3.9', 'gym-detail');
  expect((await gyms(page)).find((g) => g.isActive)?.name).toBe('Hotel in Tokyo');

  await usePlan(page);
  await expect(page.getByTestId('gym-pill').first()).toContainText('Hotel in Tokyo');
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page.getByTestId('workout-title')).toBeVisible();
  await expect(page.getByTestId('swap-line-Dumbbell_Squat')).toContainText('Swapped: no barbell here');
  await expect(page.getByTestId('workout-meta')).toContainText('Hotel in Tokyo');
  expect(errors).toEqual([]);
});

test('the pill opens recent gyms; + New gym switches in two taps; the Run tab has none (M19d) @matrix', async ({ page }) => {
  const errors = watchErrors(page);
  await openGyms(page);
  await addHotel(page, 'Home', '');
  await page.goto('./');
  await page.getByTestId('gym-pill').first().tap();
  const sheet = page.getByRole('dialog', { name: 'Gyms' });
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('[data-testid^="gym-"][aria-current="true"]')).toHaveCount(1);
  await shotOn(page, '3.9', 'sheet');
  const other = (await gyms(page)).find((g) => !g.isActive)!;
  await sheet.getByTestId(`gym-${other.id}`).tap();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByTestId('gym-pill').first()).toContainText('Home');
  await expect(page.getByTestId('toast-text')).toContainText('Now at');
  await page.getByRole('button', { name: 'Undo' }).tap();
  await expect.poll(async () => (await gyms(page)).find((g) => g.isActive)?.id).not.toBe(other.id);

  // PLAN M19d (over SPEC 19): the Run tab has no gym label; + New gym from Today's pill.
  await page.getByRole('link', { name: 'Run' }).tap();
  await expect(page.getByTestId('run-screen')).toBeVisible();
  await expect(page.getByTestId('gym-pill')).toHaveCount(0);
  await page.getByRole('link', { name: 'Today' }).tap();
  await page.getByTestId('gym-pill').first().tap();
  await page.getByTestId('new-gym-row').tap();
  await page.getByTestId('preset-outdoors').tap();
  await page.getByTestId('gym-name').fill('The park');
  await page.getByTestId('add-gym').tap();
  await expect(page.getByTestId('gym-pill').first()).toContainText('The park');
  const park = (await gyms(page)).find((g) => g.name === 'The park')!;
  expect(park.isActive).toBe(true);
  expect(errors).toEqual([]);
});

test('switching in the middle of a workout previews what swaps, keeps logged sets, and Undo restores @matrix', async ({ page }) => {
  const errors = watchErrors(page);
  await usePlan(page);
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page.getByTestId('workout-title')).toBeVisible();
  const before = await session(page);
  const fullGym = (await gyms(page)).find((g) => g.isActive)!;
  await expect(page.getByTestId('swap-line-Dumbbell_Squat')).toHaveCount(0);

  await page.getByTestId('gym-pill').tap();
  const sheet = page.getByRole('dialog', { name: 'Gyms' });
  // From a workout the sheet has no way out to Settings.
  await expect(sheet.getByTestId('edit-gyms')).toHaveCount(0);
  await sheet.getByTestId('new-gym-row').tap();
  await page.getByTestId('preset-hotel').tap();
  await typeRack(page); // PLAN G1b: the rack is typed, never the kind's
  await page.getByTestId('add-gym').tap();

  const preview = page.getByTestId('switch-preview');
  await expect(preview).toBeVisible();
  await expect(preview).toContainText('Switch to Hotel gym?');
  await expect(preview.getByTestId('switch-change-swap').first()).toContainText('Swapped: no barbell here');
  await shotOn(page, '3.9', 'switch-preview');
  // Nothing written before the confirm.
  expect((await session(page)).gymId).toBe(fullGym.id);
  await page.getByTestId('switch-confirm').tap();
  await expect(preview).toHaveCount(0);
  await expect(page.getByTestId('swap-line-Dumbbell_Squat')).toContainText('Swapped: no barbell here');
  await expect(page.getByTestId('workout-meta')).toContainText('Hotel gym');
  expect((await session(page)).gymId).not.toBe(fullGym.id);

  await page.getByRole('button', { name: 'Undo' }).tap();
  await expect(page.getByTestId('swap-line-Dumbbell_Squat')).toHaveCount(0);
  await expect.poll(async () => (await session(page)).gymId).toBe(fullGym.id);
  const after = await session(page);
  expect(after.exerciseIds).toEqual(before.exerciseIds);
  expect(after.swaps).toBeUndefined();
  expect((await gyms(page)).find((g) => g.isActive)?.id).toBe(fullGym.id);
  expect(errors).toEqual([]);
});

test('rename, delete with Undo, and delete blocked when workouts were logged @matrix', async ({ page }) => {
  const errors = watchErrors(page);
  await usePlan(page);
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page.getByTestId('workout-title')).toBeVisible();
  const used = (await gyms(page)).find((g) => g.isActive)!;
  await openGyms(page);
  await addHotel(page, 'Hotel');

  // Rename.
  await rowOf(page, 'Hotel').tap();
  await page.getByTestId('detail-name').fill('Marriott');
  await page.getByTestId('detail-name').blur();
  await expect(page.getByRole('heading', { name: 'Marriott' })).toBeVisible();
  expect((await gyms(page)).some((g) => g.name === 'Marriott')).toBe(true);

  // Delete with Undo (no workouts there).
  await page.getByTestId('delete-gym').tap();
  await expect(page.getByTestId('gyms-list')).not.toContainText('Marriott');
  await expect(page.getByTestId('toast-text')).toContainText('Deleted');
  await page.getByRole('button', { name: 'Undo' }).tap();
  await expect(page.getByTestId('gyms-list')).toContainText('Marriott');

  // The gym with a workout cannot be deleted, and says why.
  await page.getByTestId(`gyms-row-${used.id}`).tap();
  await expect(page.getByTestId('delete-gym')).toBeDisabled();
  await expect(page.getByText('Workouts were logged here')).toBeVisible();
  expect((await gyms(page)).some((g) => g.id === used.id)).toBe(true);
  expect(errors).toEqual([]);
});

test('Settings, the sheet and the preview fit at 130% text; the equipment picker edits a gym @matrix', async ({ page }) => {
  const errors = watchErrors(page);
  await simulateSafeAreas(page);
  await usePlan(page);
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page.getByTestId('workout-title')).toBeVisible();
  await openGyms(page);
  await addHotel(page, 'A hotel gym with a rather long name here', 'Some city');
  for (const big of [false, true]) {
    if (big) await text130(page, 'main');
    await checkLayout(page);
    for (const t of await page.getByTestId('gyms-list').locator('span span').all()) expect(await fullyShown(t)).toBe(true);
  }
  await rowOf(page, 'A hotel gym').tap();
  await page.getByTestId('edit-equipment').tap();
  await expect(page).toHaveURL(/equipment$/);
  await checkLayout(page);
  await shotOn(page, '3.9', 'equipment', ['iPhone SE', 'iPhone 17 Pro Max']);
  // Every tap saves: turning the cable station off shows in the gym's summary.
  const before = (await gyms(page)).find((g) => g.name.startsWith('A hotel'))! as G & { equipment: string[] };
  expect(before.equipment).toContain('cable_station');
  await page.getByRole('button', { name: /Cable station/ }).first().tap();
  await expect.poll(async () => ((await gyms(page)).find((g) => g.id === before.id) as typeof before).equipment).not.toContain('cable_station');
  await page.getByLabel('Back to the gym').tap();
  await expect(page.getByTestId('detail-equipment')).toBeVisible();

  await page.goto('./');
  await page.getByTestId('gym-pill').first().tap();
  const sheet = page.getByRole('dialog', { name: 'Gyms' });
  await expect(sheet).toBeVisible();
  await text130(page, '[role="dialog"]');
  await checkLayout(page, { scope: '[role="dialog"]' });
  await shotOn(page, '3.9', 'sheet-130');
  expect(errors).toEqual([]);
});

test('switch with the pill on Today, then Start without a reload: the workout is at the new gym', async ({ page }) => {
  const errors = watchErrors(page);
  await openGyms(page);
  await addHotel(page, 'Hotel in Tokyo', 'Tokyo');
  await usePlan(page);
  await page.getByTestId('gym-pill').first().tap();
  const sheet = page.getByRole('dialog', { name: 'Gyms' });
  const hotel = (await gyms(page)).find((g) => g.name === 'Hotel in Tokyo')!;
  await watchTaps(page);
  await sheet.getByTestId(`gym-${hotel.id}`).tap();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByTestId('gym-pill').first()).toContainText('Hotel in Tokyo');
  // Start lies under the gym's row (9 px on an iPhone 15, 25 px on an SE), so the close guard drops a tap
  // there within 350 ms of the row's (ui/swallowTap): this tap comes after it. The next test is the quick one.
  await pastDoubleTap(page);
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page.getByTestId('workout-title')).toBeVisible();
  await expect.poll(async () => (await session(page))?.gymId).toBe(hotel.id);
  await expect(page.getByTestId('workout-meta')).toContainText('Hotel in Tokyo');
  expect(errors).toEqual([]);
});

/** One tap on the middle of Start, on the first frame `ms` after the next finger down. Resolves (from the page) to its real gap and spot. */
const tapStartSoonAfter = (page: Page, ms: number) =>
  page.evaluate((wait) => {
    const w = window as unknown as { __soon?: Promise<{ gap: number; px: number }> };
    w.__soon = new Promise((resolve) => {
      window.addEventListener('pointerdown', (first) => {
        const tick = () => {
          const start = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Start');
          if (!start || performance.now() - first.timeStamp < wait) return void requestAnimationFrame(tick);
          const r = start.getBoundingClientRect();
          const at = { bubbles: true, cancelable: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, pointerType: 'touch', pointerId: 9, isPrimary: true, detail: 1 };
          const el = document.elementFromPoint(at.clientX, at.clientY);
          if (!el || !start.contains(el)) return void requestAnimationFrame(tick); // still under the sheet
          const down = new PointerEvent('pointerdown', at);
          el.dispatchEvent(down);
          el.dispatchEvent(new PointerEvent('pointerup', at));
          el.dispatchEvent(new MouseEvent('click', at));
          resolve({ gap: down.timeStamp - first.timeStamp, px: Math.hypot(at.clientX - first.clientX, at.clientY - first.clientY) });
        };
        requestAnimationFrame(tick);
      }, { capture: true, once: true });
    });
  }, ms);

// KNOWN DEFECT (Dec 26), pinned: Start is uncovered about 110 ms after the finger lands on the gym's row, but
// the close guard keeps it dead until 350 ms, with no sign of it: a quick person's Start is lost. When the app
// delivers that tap, this test says "expected to fail": take the test.fail() away.
test('switch with the pill on Today, then a quick Start (250 ms): the workout starts', async ({ page }) => {
  await openGyms(page);
  await addHotel(page, 'Hotel in Tokyo', 'Tokyo');
  await usePlan(page);
  await page.getByTestId('gym-pill').first().tap();
  const sheet = page.getByRole('dialog', { name: 'Gyms' });
  await expect(sheet).toHaveAttribute('data-state', 'open');
  const hotel = (await gyms(page)).find((g) => g.name === 'Hotel in Tokyo')!;
  await tapStartSoonAfter(page, 250);
  await sheet.getByTestId(`gym-${hotel.id}`).tap();
  const { gap, px } = await page.evaluate(() => (window as unknown as { __soon: Promise<{ gap: number; px: number }> }).__soon);
  test.skip(gap >= DOUBLE_TAP_MS, `the machine was too busy for a quick tap (${Math.round(gap)} ms)`);
  test.skip(px > GUARD_PX, `Start is ${Math.round(px)} px from the row here: outside the guard`);
  await expect(page.getByTestId('gym-pill').first()).toContainText('Hotel in Tokyo');
  test.fail();
  await expect(page.getByTestId('workout-title')).toBeVisible({ timeout: 3000 });
});
