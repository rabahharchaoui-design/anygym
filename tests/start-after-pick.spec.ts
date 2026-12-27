// Start tapped right after a gym or a day was picked on Today (the owner's decision of Dec 27). The sheet's
// close guard (350 ms, 44 px, ui/swallowTap) used to drop that tap with no sign. Now Start shows it is
// pressed at once, waits out the guard, then starts the workout, once; leaving Today first starts nothing.
import { expect, test, type Locator, type Page } from './fixtures';
import { DOUBLE_TAP_MS, GUARD_PX } from './helpers/touch';
import { dbAll, dbPut, usePlan, watchErrors } from './workout-helpers';

type Sess = { id: string; gymId: string; dayId?: string; endedAt?: number };
type Soon = { gap: number; px: number; pressed: boolean; hash: string };
const sessions = (page: Page) => dbAll<Sess>(page, 'sessions');

/**
 * Taps on Start: the first on the first frame `wait` ms after the next finger down that finds
 * it uncovered, then `more` again at once; `leave` opens the Plan tab right after. Read back with `soon`.
 */
const tapStartSoonAfter = (page: Page, wait: number, opts: { more?: number; leave?: boolean } = {}) =>
  page.evaluate(({ wait, more, leave }) => {
    const w = window as unknown as { __soon?: Promise<Soon> };
    w.__soon = new Promise((resolve) => {
      window.addEventListener('pointerdown', (first) => {
        const tick = () => {
          const start = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Start');
          if (!start || performance.now() - first.timeStamp < wait) return void requestAnimationFrame(tick);
          const r = start.getBoundingClientRect();
          // Start is big: the finger lands on the part of it nearest the row.
          const at = { bubbles: true, cancelable: true, clientX: r.x + r.width / 2, clientY: Math.min(r.bottom - 8, Math.max(r.top + 8, first.clientY)), pointerType: 'touch', pointerId: 9, isPrimary: true, detail: 1 };
          const el = document.elementFromPoint(at.clientX, at.clientY);
          if (!el || !start.contains(el)) return void requestAnimationFrame(tick); // still under the sheet
          const tap = () => {
            const down = new PointerEvent('pointerdown', at);
            el.dispatchEvent(down);
            el.dispatchEvent(new PointerEvent('pointerup', at));
            el.dispatchEvent(new MouseEvent('click', at));
            return down.timeStamp;
          };
          const t = tap();
          for (let i = 0; i < more; i++) tap();
          // Drawn in the very next frame, before anything has started.
          requestAnimationFrame(() => {
            const pressed = start.hasAttribute('data-pressed');
            if (leave) document.querySelector<HTMLElement>('[data-testid="tab-plan"]')!.click();
            resolve({ gap: t - first.timeStamp, px: Math.hypot(at.clientX - first.clientX, at.clientY - first.clientY), pressed, hash: location.hash });
          });
        };
        requestAnimationFrame(tick);
      }, { capture: true, once: true });
    });
  }, { wait, more: opts.more ?? 0, leave: opts.leave ?? false });

/** What that tap was; a run where it was no quick tap near the row (a busy machine, another layout) proves nothing. */
async function soon(page: Page): Promise<Soon> {
  const s = await page.evaluate(() => (window as unknown as { __soon: Promise<Soon> }).__soon);
  test.skip(s.gap >= DOUBLE_TAP_MS, `the machine was too busy for a quick tap (${Math.round(s.gap)} ms)`);
  test.skip(s.px > GUARD_PX, `Start is ${Math.round(s.px)} px from the row here: outside the guard`);
  return s;
}

/** The middle of Start and of each row, in screen px, with Today at its top (where a switch leaves it). */
const middles = (rows: Locator) =>
  rows.evaluateAll((els) => {
    document.querySelector('main')!.scrollTop = 0;
    const mid = (el: Element) => { const r = el.getBoundingClientRect(); return r.y + r.height / 2; };
    return { start: mid([...document.querySelectorAll('button')].find((b) => b.textContent === 'Start')!), rows: els.map(mid) };
  });
/** The row nearest over or under Start. */
async function rowNearStart(rows: Locator): Promise<Locator> {
  const m = await middles(rows);
  const far = m.rows.map((y) => Math.abs(y - m.start));
  return rows.nth(far.indexOf(Math.min(...far)));
}

/** A plan on Today, `more` gyms more (checked, so one tap switches) and the pill's sheet open: the row nearest Start, and its gym. */
async function gymNearStart(page: Page, more = 3): Promise<{ row: Locator; id: string }> {
  await usePlan(page);
  const [gym] = await dbAll<Record<string, unknown>>(page, 'gyms');
  await dbPut(page, { gyms: Array.from({ length: more }, (_, i) => ({ ...gym, id: `gym-${i}`, name: `Gym ${i + 2}`, isActive: false, equipmentCheckedAt: Date.now() })) });
  await page.reload();
  await page.getByTestId('gym-pill').first().tap();
  const sheet = page.getByRole('dialog', { name: 'Gyms' });
  await expect(sheet).toHaveAttribute('data-state', 'open');
  const others = sheet.locator('[data-testid^="gym-gym-"]');
  await expect(others).toHaveCount(more);
  const row = await rowNearStart(others);
  return { row, id: (await row.getAttribute('data-testid'))!.replace(/^gym-/, '') };
}

test('a gym picked, then Start at once (and again): pressed right away, one workout at the new gym', async ({ page }) => {
  const errors = watchErrors(page);
  const { row, id } = await gymNearStart(page);
  await tapStartSoonAfter(page, 200, { more: 2 });
  await row.tap();
  const s = await soon(page);
  expect(s.pressed).toBe(true);
  // It waits: the tap itself starts nothing yet.
  expect(s.hash).not.toContain('/workout/');
  await expect(page.getByTestId('workout-title')).toBeVisible();
  const all = await sessions(page);
  expect(all).toHaveLength(1);
  expect(all[0]!.gymId).toBe(id);
  expect(errors).toEqual([]);
});

test('Today left before the wait is over: nothing starts', async ({ page }) => {
  const { row } = await gymNearStart(page);
  await tapStartSoonAfter(page, 200, { leave: true });
  await row.tap();
  expect((await soon(page)).pressed).toBe(true);
  await expect(page).toHaveURL(/#\/plans/);
  // Past the guard by the page's own clock.
  const from = await page.evaluate(() => performance.now());
  await expect.poll(() => page.evaluate(() => performance.now())).toBeGreaterThan(from + 2 * DOUBLE_TAP_MS);
  await expect(page).toHaveURL(/#\/plans/);
  expect(await sessions(page)).toEqual([]);
});

test('a day picked, then Start at once: that day starts, once', async ({ page }) => {
  await usePlan(page);
  await page.getByRole('button', { name: 'Change day' }).tap();
  const sheet = page.getByRole('dialog', { name: 'Change day' });
  await expect(sheet).toHaveAttribute('data-state', 'open');
  const row = await rowNearStart(sheet.getByRole('button', { name: /^Day \d/ }));
  const day = (await row.textContent())!.match(/^Day (\d)/)![1];
  await tapStartSoonAfter(page, 200, { more: 1 });
  await row.tap();
  expect((await soon(page)).pressed).toBe(true);
  await expect(page.getByTestId('workout-title')).toBeVisible();
  const all = await sessions(page);
  expect(all).toHaveLength(1);
  expect(all[0]!.dayId).toBe(day);
});
