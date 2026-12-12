import { expect, test, type Page } from './fixtures';
import { checkLayout, insetsOf, simulateSafeAreas } from './helpers/layout';
import { largestText } from './helpers/largeText';
import { shotIn } from './helpers/auditShot';
import { dbAll, dbPut, usePlan } from './workout-helpers';
import { typeRack } from './helpers/newGym';

// PLAN G1 (docs/gym-check-g1.md): switching from Today to a gym whose equipment was never confirmed
// first asks "What does <gym> have?"; Looks right confirms and switches, Not now switches and asks
// again next time. Confirmed and new gyms switch in one tap. In a workout the check comes first.
type Gym = { id: string; name: string; type: string; city?: string; isActive: boolean; equipment: string[]; dumbbellRange: unknown; equipmentCheckedAt?: number; lastUsedAt?: number; createdAt: number; [k: string]: unknown };
type Sess = { id: string; gymId: string; endedAt?: number; exerciseIds?: string[]; [k: string]: unknown };
const SHOTS = 'reports/monolith/g1';
const HOTEL = 'g1-harbor';
const gyms = (page: Page) => dbAll<Gym>(page, 'gyms');
const gymOf = async (page: Page, id: string) => (await gyms(page)).find((g) => g.id === id)!;
const activeId = async (page: Page) => (await gyms(page)).find((g) => g.isActive)?.id;
const sheet = (page: Page) => page.getByRole('dialog');
const check = (page: Page) => page.getByTestId('gym-check');

/** The phone's gym plus "Harbor Hotel" in Port Vale with everything (the gym's full list and rack), unconfirmed unless told. */
async function seed(page: Page, extra: Partial<Gym> = {}) {
  await page.goto('./');
  await expect(page.getByTestId('gym-pill').first()).toBeVisible();
  const base = (await gyms(page)).find((g) => g.isActive)!;
  expect(base.equipment.length, 'the starting gym has the full list').toBeGreaterThan(25);
  const hotel: Gym = { ...base, id: HOTEL, name: 'Harbor Hotel', city: 'Port Vale', type: 'hotel', isActive: false, createdAt: base.createdAt + 5, ...extra };
  delete hotel.lastUsedAt;
  if (!('equipmentCheckedAt' in extra)) delete hotel.equipmentCheckedAt;
  await dbPut(page, { gyms: [hotel] });
  await page.reload();
  await expect(page.getByTestId('gym-pill').first()).toBeVisible();
  return { base, hotel };
}

/** The sheet's body scrolled back to the top (the layout check reads the screen as it opens). */
const sheetScrollTop = (page: Page) => check(page).evaluate((el) => { for (let p = el.parentElement; p; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 1) p.scrollTop = 0; });

async function pick(page: Page, id: string) {
  await page.getByTestId('gym-pill').first().tap();
  await expect(sheet(page).getByTestId(`gym-${id}`)).toBeVisible();
  await sheet(page).getByTestId(`gym-${id}`).tap();
}

test('an unconfirmed gym asks first; an edit saves at once; Looks right confirms and switches; the next switch is one tap @matrix', async ({ page }) => {
  await simulateSafeAreas(page);
  const { base } = await seed(page);
  await pick(page, HOTEL);
  await expect(check(page).getByRole('heading', { name: 'What does Harbor Hotel have?' })).toBeVisible();
  await expect(check(page).getByText('Port Vale', { exact: true })).toBeVisible();
  expect(await activeId(page), 'nothing switched yet').toBe(base.id);
  // Everything the record holds, on: the whole list, nothing more.
  await expect(check(page).getByTestId('equipment')).toHaveAttribute('data-whole', 'true');
  const shown = await check(page).locator('[data-testid^="equip-"][aria-pressed="true"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!).filter((t) => !t.startsWith('equip-all')));
  expect(shown.sort()).toEqual(base.equipment.map((id) => `equip-${id}`).sort());
  await shotIn(page, SHOTS, 'check');

  // One tap saves: the cable station is off in the saved gym, proven after a reload.
  await check(page).getByTestId('equip-cable_station').tap();
  await expect.poll(async () => (await gymOf(page, HOTEL)).equipment).not.toContain('cable_station');
  await page.reload();
  await expect(page.getByTestId('gym-pill').first()).toBeVisible();
  const saved = await gymOf(page, HOTEL);
  expect(saved.equipment).not.toContain('cable_station');
  expect(saved.equipmentCheckedAt, 'an edit alone never confirms').toBeUndefined();
  expect(await activeId(page)).toBe(base.id);

  // Still unconfirmed: it asks again, showing the edit; Looks right confirms and switches.
  await pick(page, HOTEL);
  await expect(check(page)).toBeVisible();
  await expect(check(page).getByTestId('equip-cable_station')).toHaveAttribute('aria-pressed', 'false');
  const ok = page.getByTestId('gym-check-ok');
  await expect(ok).toHaveAttribute('data-commit', 'true');
  await expect(page.getByTestId('gym-check-later')).not.toHaveAttribute('data-commit', /.*/);
  await ok.tap();
  await expect(sheet(page)).toHaveCount(0);
  await expect.poll(() => activeId(page)).toBe(HOTEL);
  await expect(page.getByTestId('gym-pill').first()).toContainText('Harbor Hotel');
  const confirmed = await gymOf(page, HOTEL);
  expect(confirmed.equipmentCheckedAt).toEqual(expect.any(Number));
  expect(confirmed.equipment).toEqual(saved.equipment);

  // Back to the first gym (never confirmed either: Not now), then the hotel again in one tap.
  await pick(page, base.id);
  await expect(check(page)).toBeVisible();
  await page.getByTestId('gym-check-later').tap();
  await expect.poll(() => activeId(page)).toBe(base.id);
  await pick(page, HOTEL);
  await expect(sheet(page)).toHaveCount(0);
  await expect.poll(() => activeId(page)).toBe(HOTEL);
  await expect(check(page)).toHaveCount(0);
});

test('Not now switches without confirming and asks again next time; Back goes to the list without switching @matrix', async ({ page }) => {
  const { base } = await seed(page);
  const before = await gymOf(page, HOTEL);
  await pick(page, HOTEL);
  await expect(check(page)).toBeVisible();
  await sheet(page).getByRole('button', { name: 'Back to gyms' }).tap();
  await expect(sheet(page).getByTestId(`gym-${HOTEL}`)).toBeVisible();
  expect(await activeId(page)).toBe(base.id);

  await sheet(page).getByTestId(`gym-${HOTEL}`).tap();
  await page.getByTestId('gym-check-later').tap();
  await expect(sheet(page)).toHaveCount(0);
  await expect.poll(() => activeId(page)).toBe(HOTEL);
  const after = await gymOf(page, HOTEL);
  const { isActive: _a, lastUsedAt: _b, ...was } = before;
  const { isActive: _c, lastUsedAt: _d, ...now } = after;
  expect(now, 'Not now writes nothing but the switch').toEqual(was);

  await pick(page, base.id);
  await page.getByTestId('gym-check-later').tap();
  await expect.poll(() => activeId(page)).toBe(base.id);
  await pick(page, HOTEL);
  await expect(check(page)).toBeVisible();
});

test('a confirmed gym switches in one tap; the gym you are at never asks @matrix', async ({ page }) => {
  const { base } = await seed(page, { equipmentCheckedAt: Date.now() - 86_400_000 });
  await pick(page, HOTEL);
  await expect(sheet(page)).toHaveCount(0);
  await expect.poll(() => activeId(page)).toBe(HOTEL);
  await page.getByTestId('gym-pill').first().tap();
  await sheet(page).getByTestId(`gym-${HOTEL}`).tap();
  await expect(sheet(page)).toHaveCount(0);
  await expect(check(page)).toHaveCount(0);
  expect(await activeId(page)).toBe(HOTEL);
  expect(base.id).not.toBe(HOTEL);
});

test('+ New gym never asks: it switches at once and later switches back to it are one tap @matrix', async ({ page }) => {
  const { base } = await seed(page);
  await page.getByTestId('gym-pill').first().tap();
  await sheet(page).getByTestId('new-gym-row').tap();
  await sheet(page).getByTestId('preset-full').tap();
  await sheet(page).getByTestId('gym-name').fill('Riverside Club');
  await typeRack(page); // PLAN G1b: the rack is typed, never the kind's
  await sheet(page).getByTestId('add-gym').tap();
  await expect(sheet(page)).toHaveCount(0);
  const made = (await gyms(page)).find((g) => g.name === 'Riverside Club')!;
  expect(made.equipmentCheckedAt).toEqual(expect.any(Number));
  await expect.poll(() => activeId(page)).toBe(made.id);
  await pick(page, base.id);
  await page.getByTestId('gym-check-later').tap();
  await expect.poll(() => activeId(page)).toBe(base.id);
  await pick(page, made.id);
  await expect(sheet(page)).toHaveCount(0);
  await expect.poll(() => activeId(page)).toBe(made.id);
});

test('in a workout the check comes before the switch preview; cancelling leaves the workout untouched @matrix', async ({ page }) => {
  await usePlan(page);
  // Harbor Hotel has nothing but a mat: the plan's lifts change there, so a switch shows the preview.
  const { base } = await seed(page, { equipment: ['yoga_mat'], dumbbellRange: null });
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page.getByTestId('workout-title')).toBeVisible();
  const sessions = async () => dbAll<Sess>(page, 'sessions');
  const liveBefore = (await sessions()).find((s) => s.endedAt === undefined)!;
  const setsBefore = await dbAll(page, 'sets');

  // Back from the check: nothing changes.
  await page.getByTestId('gym-pill').tap();
  await sheet(page).getByTestId(`gym-${HOTEL}`).tap();
  await expect(check(page)).toBeVisible();
  await expect(page.getByTestId('switch-preview')).toHaveCount(0);
  await sheet(page).getByRole('button', { name: 'Back to gyms' }).tap();
  await expect(sheet(page).getByTestId(`gym-${HOTEL}`)).toBeVisible();

  // Looks right, then the preview with the confirmed equipment; Stay keeps the workout as it was.
  await sheet(page).getByTestId(`gym-${HOTEL}`).tap();
  await expect(check(page)).toBeVisible();
  await shotIn(page, SHOTS, 'check-in-workout');
  await page.getByTestId('gym-check-ok').tap();
  await expect(page.getByTestId('switch-preview')).toBeVisible();
  await expect(check(page)).toHaveCount(0);
  await shotIn(page, SHOTS, 'preview-after-check');
  await page.getByTestId('switch-stay').tap();
  await expect(page.getByTestId('switch-preview')).toHaveCount(0);
  expect(await activeId(page)).toBe(base.id);
  expect((await sessions()).find((s) => s.id === liveBefore.id)).toEqual(liveBefore);
  expect(await dbAll(page, 'sets')).toEqual(setsBefore);
  expect((await gymOf(page, HOTEL)).equipmentCheckedAt, 'Looks right was said').toEqual(expect.any(Number));

  // Confirmed now: straight to the preview, as before G1.
  await page.getByTestId('gym-pill').tap();
  await sheet(page).getByTestId(`gym-${HOTEL}`).tap();
  await expect(page.getByTestId('switch-preview')).toBeVisible();
  await expect(check(page)).toHaveCount(0);
});

for (const big of [false, true]) {
  test(`a fully equipped check fits${big ? ' at the largest text' : ''}: everything reachable, 44 pt actions above the home indicator @matrix`, async ({ page }) => {
    // Some forty controls each scrolled into view and probed: slow phones need the room.
    test.setTimeout(90_000);
    await simulateSafeAreas(page);
    await seed(page);
    await pick(page, HOTEL);
    await expect(check(page)).toBeVisible();
    await expect(check(page).getByTestId('equipment')).toHaveAttribute('data-whole', 'true');
    if (big) await largestText(page);
    const bottom = page.viewportSize()!.height - insetsOf().bottom;
    const ok = page.getByTestId('gym-check-ok');
    const later = page.getByTestId('gym-check-later');
    for (const b of [ok, later]) {
      await expect(b).toBeVisible();
      const box = (await b.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.y + box.height, 'above the home indicator').toBeLessThanOrEqual(bottom + 0.5);
    }
    // Every control of the check scrolls into view and is the topmost thing there (never under the bar), 44 pt at least.
    const items = check(page).locator('button, input');
    const n = await items.count();
    expect(n).toBeGreaterThan(29);
    for (let i = 0; i < n; i++) {
      const el = items.nth(i);
      if (!(await el.isVisible())) continue;
      await el.scrollIntoViewIfNeeded();
      const name = (await el.getAttribute('data-testid')) ?? (await el.getAttribute('aria-label')) ?? `control ${i}`;
      const top = await el.evaluate((e) => {
        const r = e.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { ok: !!hit && (hit === e || e.contains(hit)), w: r.width, h: r.height };
      });
      expect(top.ok, `${name} reachable, not under the bar`).toBe(true);
      if (await el.evaluate((e) => e.tagName === 'BUTTON')) expect(Math.min(top.w, top.h), `${name} at least 44 pt`).toBeGreaterThanOrEqual(44);
    }
    await sheetScrollTop(page);
    await shotIn(page, SHOTS, big ? 'check-largest-text' : 'check-footer');
    // At the largest text the scroll body is short and rows at its edges are partly scrolled out by
    // design; the per control check above already proved each one comes fully into view, on top.
    if (!big) await checkLayout(page, { primary: ok });
    else {
      await check(page).getByTestId('dumbbell-range').scrollIntoViewIfNeeded();
      await shotIn(page, SHOTS, 'check-largest-text-rack');
    }
  });
}

// fix-bugs-1211b (Grok feel 1207-1923): a failed Looks right save used to toast under the open sheet,
// so nothing was seen. It is said inside the sheet, the sheet stays, and Try again (Looks right) works.
// PLAN G1c (docs/gym-check-g1.md, G1c 2): the check never blocks the switch, so the gym is switched
// even when the save fails; the sheet says so and Looks right tries the save again.
test('a failed Looks right save is said in the sheet; the sheet stays; tapping it again saves and switches', async ({ page }) => {
  await seed(page);
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    const w = window as unknown as { failConfirm: boolean };
    w.failConfirm = true;
    IDBObjectStore.prototype.put = function (value: { equipmentCheckedAt?: number }, key?: IDBValidKey) {
      if (this.name === 'gyms' && w.failConfirm && value?.equipmentCheckedAt !== undefined) throw new DOMException('injected confirm failure', 'UnknownError');
      return key === undefined ? put.call(this, value) : put.call(this, value, key);
    };
  });
  await pick(page, HOTEL);
  await expect(check(page)).toBeVisible();
  await expect(page.getByTestId('gym-check-error')).toHaveText('');
  await page.getByTestId('gym-check-ok').tap();
  await expect(page.getByTestId('gym-check-error')).toHaveText("You're at Harbor Hotel now. Could not save that it looks right. Try again.");
  await expect(check(page), 'the sheet stays open on the check').toBeVisible();
  await expect.poll(() => activeId(page), 'switched all the same (G1c)').toBe(HOTEL);
  expect((await gymOf(page, HOTEL)).equipmentCheckedAt).toBeUndefined();

  await page.evaluate(() => { (window as unknown as { failConfirm: boolean }).failConfirm = false; });
  await page.getByTestId('gym-check-ok').tap();
  await expect(sheet(page)).toHaveCount(0);
  await expect.poll(() => activeId(page)).toBe(HOTEL);
  expect((await gymOf(page, HOTEL)).equipmentCheckedAt).toEqual(expect.any(Number));
});
