import { expect, test, type Page } from './fixtures';
import { insetsOf, simulateSafeAreas } from './helpers/layout';
import { largestText } from './helpers/largeText';
import { shotIn } from './helpers/auditShot';
import { tokenColor } from './helpers/tokens';
import { dbAll, dbPut, usePlan } from './workout-helpers';

// PLAN G1c (docs/gym-check-g1.md, G1c): the gym check opens at once and never blocks the switch;
// Not now switches and writes nothing; the 60/30 day re ask reads the last finished workout there
// (derived, never stored); Today's Next up says the swap the switch preview says; a fully equipped
// check scrolls with 44 pt buttons; flat Monolith, ice blue only on Looks right; the push and fade
// from the motion tokens, Reduce Motion read live.
type Gym = { id: string; name: string; type: string; city?: string; isActive: boolean; equipment: string[]; dumbbellRange: unknown; equipmentCheckedAt?: number; lastUsedAt?: number; createdAt: number; [k: string]: unknown };
const SHOTS = 'reports/monolith/g1c';
const HOTEL = 'g1c-harbor';
const DAY = 86_400_000;
const gyms = (page: Page) => dbAll<Gym>(page, 'gyms');
const gymOf = async (page: Page, id: string) => (await gyms(page)).find((g) => g.id === id)!;
const activeId = async (page: Page) => (await gyms(page)).find((g) => g.isActive)?.id;
const sheet = (page: Page) => page.getByRole('dialog');
const check = (page: Page) => page.getByTestId('gym-check');

/** The phone's gym (confirmed now) plus gyms copied from it with everything on, each with `extra`. */
async function seed(page: Page, extras: Record<string, Partial<Gym>> = { [HOTEL]: {} }, sessions: unknown[] = []) {
  await page.goto('./');
  await expect(page.getByTestId('gym-pill').first()).toBeVisible();
  const now = await page.evaluate(() => Date.now());
  const base = (await gyms(page)).find((g) => g.isActive)!;
  expect(base.equipment.length, 'the starting gym has the full list').toBeGreaterThan(25);
  const made = Object.entries(extras).map(([id, extra], i) => {
    const g: Gym = { ...base, id, name: i ? `Harbor Hotel ${i + 1}` : 'Harbor Hotel', city: 'Port Vale', type: 'hotel', isActive: false, createdAt: base.createdAt + 5 + i, ...extra };
    delete g.lastUsedAt;
    if (!('equipmentCheckedAt' in extra)) delete g.equipmentCheckedAt;
    return g;
  });
  await dbPut(page, { gyms: [{ ...base, equipmentCheckedAt: now }, ...made], ...(sessions.length ? { sessions } : {}) });
  await page.reload();
  await expect(page.getByTestId('gym-pill').first()).toBeVisible();
  return base;
}

async function openSheet(page: Page) {
  await page.getByTestId('gym-pill').first().tap();
  await expect(sheet(page).getByTestId('gym-sheet')).toBeVisible();
}

/**
 * ms from a tap's pointerdown to `testid` being in the page: the gym sheet opening from the pill is
 * the budget every sheet meets; the check after a gym tap must meet it too (no read in between).
 */
async function downToShown(page: Page, testid: string, tap: () => Promise<void>) {
  await page.evaluate((id) => {
    const w = window as unknown as { __g1c: { down?: number; shown?: number } };
    w.__g1c = {};
    document.addEventListener('pointerdown', () => (w.__g1c.down = performance.now()), { capture: true, once: true });
    const seen = () => !!document.querySelector(`[data-testid="${id}"]`);
    const mo = new MutationObserver(() => {
      if (w.__g1c.down !== undefined && w.__g1c.shown === undefined && seen()) {
        w.__g1c.shown = performance.now();
        mo.disconnect();
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }, testid);
  await tap();
  await page.waitForFunction(() => (window as unknown as { __g1c: { shown?: number } }).__g1c.shown !== undefined);
  return page.evaluate(() => {
    const w = window as unknown as { __g1c: { down: number; shown: number } };
    return w.__g1c.shown - w.__g1c.down;
  });
}

test('the check opens with no visible wait, an old confirmation too (its last workout is already read) @matrix', async ({ page }) => {
  const now = Date.now();
  await seed(page, { [HOTEL]: {}, 'g1c-old': { equipmentCheckedAt: now - 61 * DAY } });
  const sheetMs = await downToShown(page, 'gym-sheet', () => page.getByTestId('gym-pill').first().tap());
  for (const id of [HOTEL, 'g1c-old']) {
    await expect(sheet(page).getByTestId(`gym-${id}`)).toBeVisible();
    const checkMs = await downToShown(page, 'gym-check', () => sheet(page).getByTestId(`gym-${id}`).tap());
    // Same budget as the sheet itself (one frame of slack); a read before it would add far more.
    expect(checkMs, `${id}: check ${Math.round(checkMs)} ms vs sheet ${Math.round(sheetMs)} ms`).toBeLessThanOrEqual(Math.max(sheetMs, 50) + 17);
    await expect(check(page)).toBeVisible();
    await sheet(page).getByRole('button', { name: 'Back to gyms' }).tap();
  }
});

test('Not now switches at once and writes nothing to the gym; it asks again next time @matrix', async ({ page }) => {
  const base = await seed(page);
  const before = await gymOf(page, HOTEL);
  await openSheet(page);
  await sheet(page).getByTestId(`gym-${HOTEL}`).tap();
  await expect(check(page)).toBeVisible();
  await page.getByTestId('gym-check-later').tap();
  await expect(sheet(page)).toHaveCount(0);
  await expect.poll(() => activeId(page)).toBe(HOTEL);
  // Only the switch itself (which gym is active, when it was last used) changed on the row.
  const after = await gymOf(page, HOTEL);
  const strip = ({ isActive: _a, lastUsedAt: _l, ...rest }: Gym) => rest;
  expect(strip(after)).toEqual(strip(before));
  expect(after.equipmentCheckedAt).toBeUndefined();
  await shotIn(page, SHOTS, 'after-not-now');

  // Back home in one tap (confirmed), then the hotel asks again.
  await openSheet(page);
  await sheet(page).getByTestId(`gym-${base.id}`).tap();
  await expect(sheet(page)).toHaveCount(0);
  await expect.poll(() => activeId(page)).toBe(base.id);
  await openSheet(page);
  await sheet(page).getByTestId(`gym-${HOTEL}`).tap();
  await expect(check(page)).toBeVisible();
});

test('in a workout a failed Looks right still reaches the switch: the preview says it was not saved @matrix', async ({ page }) => {
  await usePlan(page);
  const base = await seed(page, { [HOTEL]: { equipment: ['yoga_mat'], dumbbellRange: null } });
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page.getByTestId('workout-title')).toBeVisible();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value: { id?: string; equipmentCheckedAt?: number }, key?: IDBValidKey) {
      if (this.name === 'gyms' && value?.id === 'g1c-harbor' && value.equipmentCheckedAt !== undefined) throw new DOMException('injected confirm failure', 'UnknownError');
      return key === undefined ? put.call(this, value) : put.call(this, value, key);
    };
  });
  await page.getByTestId('gym-pill').tap();
  await sheet(page).getByTestId(`gym-${HOTEL}`).tap();
  await expect(check(page)).toBeVisible();
  await page.getByTestId('gym-check-ok').tap();
  await expect(page.getByTestId('switch-preview')).toBeVisible();
  await expect(page.getByTestId('switch-unsaved')).toHaveText('Could not save what Harbor Hotel has. It asks again next time.');
  expect(await activeId(page)).toBe(base.id);
  await page.getByTestId('switch-confirm').tap();
  await expect(sheet(page)).toHaveCount(0);
  await expect.poll(() => activeId(page)).toBe(HOTEL);
  expect((await gymOf(page, HOTEL)).equipmentCheckedAt).toBeUndefined();
});

test('the re ask on both sides of 60 and 30 days (held clock, seeded dates) @matrix', async ({ page }) => {
  const T = Date.UTC(2026, 11, 12, 9, 0, 0);
  await page.clock.setFixedTime(T);
  const done = (id: string, gymId: string, endedAt: number) => ({ id, gymId, startedAt: endedAt - 3_600_000, endedAt, imported: false, exerciseIds: [] });
  const cases: [id: string, extra: Partial<Gym>, asks: boolean][] = [
    ['g1c-c60', { equipmentCheckedAt: T - 60 * DAY }, false],
    ['g1c-c60p', { equipmentCheckedAt: T - 60 * DAY - 1 }, true],
    ['g1c-w30', { equipmentCheckedAt: T - 61 * DAY }, false],
    ['g1c-w30p', { equipmentCheckedAt: T - 61 * DAY }, true],
    ['g1c-w29', { equipmentCheckedAt: T - 59 * DAY }, false],
  ];
  const base = await seed(page, Object.fromEntries(cases.map(([id, extra]) => [id, extra])), [
    done('g1c-s30', 'g1c-w30', T - 30 * DAY),
    done('g1c-s30p', 'g1c-w30p', T - 30 * DAY - 1),
    done('g1c-s29', 'g1c-w29', T - 29 * DAY),
  ]);
  for (const [id, , asks] of cases) {
    await openSheet(page);
    await sheet(page).getByTestId(`gym-${id}`).tap();
    if (asks) {
      await expect(check(page), `${id} asks`).toBeVisible();
      if (id === 'g1c-c60p') await shotIn(page, SHOTS, 're-ask');
      await sheet(page).getByRole('button', { name: 'Back to gyms' }).tap();
      await page.keyboard.press('Escape');
      await expect(sheet(page)).toHaveCount(0);
      expect(await activeId(page)).toBe(base.id);
    } else {
      await expect(sheet(page), `${id} switches in one tap`).toHaveCount(0);
      await expect.poll(() => activeId(page)).toBe(id);
      await openSheet(page);
      await sheet(page).getByTestId(`gym-${base.id}`).tap();
      await expect.poll(() => activeId(page)).toBe(base.id);
      await expect(sheet(page)).toHaveCount(0);
    }
  }
});

test("Today's Next up shows the swap the switch preview shows for the same gym and day @matrix", async ({ page }) => {
  await usePlan(page);
  await seed(page);
  // The check corrects the hotel: no rack, no cable. Every tap saves; Looks right switches.
  await openSheet(page);
  await sheet(page).getByTestId(`gym-${HOTEL}`).tap();
  await expect(check(page)).toBeVisible();
  for (const kit of ['barbell_rack', 'cable_station']) {
    await check(page).getByTestId(`equip-${kit}`).tap();
    await expect.poll(async () => (await gymOf(page, HOTEL)).equipment).not.toContain(kit);
  }
  await page.getByTestId('gym-check-ok').tap();
  await expect(sheet(page)).toHaveCount(0);
  await expect.poll(() => activeId(page)).toBe(HOTEL);
  // Dec 14: Today shows the first swap, then "and N more" for the rest of the same list.
  const lines = page.getByTestId('next-up-swap');
  await expect(lines.first()).toBeVisible();
  const today = await lines.evaluateAll((els) => els.map((e) => e.textContent));
  const more = page.getByTestId('next-up-swaps-more');
  const moreText = (await more.count()) ? await more.textContent() : null;
  await shotIn(page, SHOTS, 'today-next-up-swaps');

  // The same day started at the gym with everything, then the switch to the hotel: the preview's list.
  const home = (await gyms(page)).find((g) => g.id !== HOTEL)!;
  await openSheet(page);
  await sheet(page).getByTestId(`gym-${home.id}`).tap();
  await expect.poll(() => activeId(page)).toBe(home.id);
  await expect(page.getByTestId('next-up-swaps')).toHaveCount(0);
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page.getByTestId('workout-title')).toBeVisible();
  await page.getByTestId('gym-pill').tap();
  await sheet(page).getByTestId(`gym-${HOTEL}`).tap();
  await expect(page.getByTestId('switch-preview')).toBeVisible();
  const preview = await page.locator('[data-testid^="switch-change-"]').evaluateAll((els) => els.map((e) => e.textContent));
  expect(today).toHaveLength(1);
  expect(today[0]).toBe(preview[0]);
  // The count is the rest of the preview's list: none when it has one swap, else "and N more".
  expect(moreText).toBe(preview.length > 1 ? `and ${preview.length - 1} more` : null);
});

for (const big of [false, true]) {
  test(`a fully equipped check scrolls; every button is 44 pt and whole${big ? ' at the largest text' : ''} @matrix`, async ({ page }) => {
    test.setTimeout(90_000);
    await simulateSafeAreas(page);
    await seed(page);
    if (big) await largestText(page);
    await openSheet(page);
    await sheet(page).getByTestId(`gym-${HOTEL}`).tap();
    await expect(check(page).getByTestId('equipment')).toHaveAttribute('data-whole', 'true');
    // The list scrolls inside the sheet.
    const scrolls = await check(page).evaluate((el) => {
      for (let p = el.parentElement; p; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 1 && getComputedStyle(p).overflowY !== 'visible') return true;
      return false;
    });
    expect(scrolls, 'the check scrolls inside the sheet').toBe(true);
    await shotIn(page, SHOTS, big ? 'check-largest-text-top' : 'check-full-top');
    const bottom = page.viewportSize()!.height - insetsOf().bottom;
    for (const b of [page.getByTestId('gym-check-ok'), page.getByTestId('gym-check-later')]) {
      const box = (await b.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.y + box.height, 'above the home indicator').toBeLessThanOrEqual(bottom + 0.5);
    }
    const buttons = check(page).locator('button');
    const n = await buttons.count();
    expect(n).toBeGreaterThan(25);
    for (let i = 0; i < n; i++) {
      const el = buttons.nth(i);
      if (!(await el.isVisible())) continue;
      await el.scrollIntoViewIfNeeded();
      const r = await el.evaluate((e) => {
        const box = e.getBoundingClientRect();
        // Whole: nothing of it is cut by the scroll area it sits in.
        let p = e.parentElement;
        while (p && !(p.scrollHeight > p.clientHeight + 1 && getComputedStyle(p).overflowY !== 'visible')) p = p.parentElement;
        const area = p?.getBoundingClientRect();
        return { w: box.width, h: box.height, whole: !area || (box.top >= area.top - 0.5 && box.bottom <= area.bottom + 0.5), name: e.getAttribute('data-testid') ?? e.textContent };
      });
      expect(Math.min(r.w, r.h), `${r.name} at least 44 pt`).toBeGreaterThanOrEqual(44);
      expect(r.whole, `${r.name} whole once scrolled to`).toBe(true);
    }
    if (!big) await shotIn(page, SHOTS, 'check-full-scrolled');
  });
}

test('flat Monolith: ice blue only on Looks right; the push and fade run on the motion tokens; Reduce Motion read live @matrix', async ({ page }) => {
  await seed(page);
  await openSheet(page);
  await sheet(page).getByTestId(`gym-${HOTEL}`).tap();
  await expect(check(page)).toBeVisible();
  const accent = await tokenColor(page, '--accent');
  const rgb = accent.match(/\d+/g)!.slice(0, 3).join(',');
  // Every painted colour in the sheet (text, fill, border, outline, icon), alpha aside: the accent only on Looks right.
  const blue = await sheet(page).evaluate((root, want) => {
    const ok = document.querySelector('[data-testid="gym-check-ok"]');
    const chan = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).join(',');
    const out: string[] = [];
    for (const el of [root, ...root.querySelectorAll('*')]) {
      if (ok && (el === ok || ok.contains(el))) continue;
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden') continue;
      const paints = [s.color, s.backgroundColor, s.borderTopColor, s.borderBottomColor, s.borderLeftColor, s.borderRightColor, s.outlineColor, s.fill, s.stroke];
      const borders = [s.borderTopWidth, s.borderBottomWidth, s.borderLeftWidth, s.borderRightWidth].map(parseFloat);
      paints.forEach((p, i) => {
        if (chan(p) !== want || /rgba\(.*, 0\)$/.test(p)) return;
        // A border colour only paints with a width; an outline only when drawn; text only with text.
        if (i >= 2 && i <= 5 && !borders[i - 2]) return;
        if (i === 6 && s.outlineStyle === 'none') return;
        if (i === 0 && !el.textContent?.trim() && !el.querySelector('svg') && el.tagName !== 'svg') return;
        out.push(`${el.tagName.toLowerCase()}[${el.getAttribute('data-testid') ?? el.getAttribute('class')}] ${['color', 'background', 'border', 'border', 'border', 'border', 'outline', 'fill', 'stroke'][i]}`);
      });
    }
    return out;
  }, rgb);
  expect(blue, 'ice blue outside Looks right').toEqual([]);
  // Looks right carries it: its fill (on the button, a part of it or its ::before / ::after).
  const okFills = await page.getByTestId('gym-check-ok').evaluate((ok) =>
    [ok, ...ok.querySelectorAll('*')].flatMap((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el, '::before').backgroundColor, getComputedStyle(el, '::after').backgroundColor]),
  );
  expect(okFills, 'Looks right is the ice blue bar').toContain(accent);
  await shotIn(page, SHOTS, 'check-monolith');

  // The push (DUR.nav, --dur-nav) and the fade (DUR.fast, --dur-fast) from the tokens.
  const tokens = await page.evaluate(() => {
    const s = getComputedStyle(document.documentElement);
    const ms = (v: string) => (v.trim().endsWith('ms') ? parseFloat(v) : parseFloat(v) * 1000);
    return { nav: ms(s.getPropertyValue('--dur-nav')), fast: ms(s.getPropertyValue('--dur-fast')) };
  });
  expect(tokens).toEqual({ nav: 220, fast: 160 });
  const anim = () =>
    check(page).evaluate((el) => {
      const s = getComputedStyle(el);
      const ms = (v: string) => v.split(',').map((x) => Math.round((x.trim().endsWith('ms') ? parseFloat(x) : parseFloat(x) * 1000)));
      return { names: s.animationName.split(',').map((x) => x.trim()), ms: ms(s.animationDuration), reduce: el.getAttribute('data-reduce') };
    });
  const full = await anim();
  expect(full.names.map((n) => /gymPushIn/.test(n) ? 'push' : /gymFadeIn/.test(n) ? 'fade' : n)).toEqual(['push', 'fade']);
  expect(full.ms).toEqual([tokens.nav, tokens.fast]);
  expect(full.reduce).toBe('false');

  // Reduce Motion turned on with the sheet open: read live, the push goes and the fade stays.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(async () => (await anim()).reduce).toBe('true');
  const reduced = await anim();
  expect(reduced.names.map((n) => (/gymFadeIn/.test(n) ? 'fade' : n))).toEqual(['fade']);
  expect(reduced.ms).toEqual([tokens.fast]);
});
