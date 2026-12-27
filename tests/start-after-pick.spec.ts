// Start tapped right after a gym or a day was picked on Today (the owner's decision of Dec 27). The sheet's
// close guard (350 ms, 44 px, ui/swallowTap) used to drop that tap with no sign. Now Start shows it is
// pressed at once, waits out the guard, then starts the workout, once; leaving Today first starts nothing.
// A double tap (the second tap within SAME_SPOT_PX of the first) never starts a workout: the matrix below.
import { expect, test, type Locator, type Page } from './fixtures';
import { SAME_SPOT_PX } from '../src/lib/tapGuard';
import { asDoubleTap, DOUBLE_TAP_MS, doubleTapTimed, GUARD_PX } from './helpers/touch';
import { dbAll, dbClear, dbPut, usePlan, watchErrors } from './workout-helpers';

type Sess = { id: string; gymId: string; dayId?: string; endedAt?: number };
type Soon = { gap: number; px: number; pressed: boolean; hash: string };
type Kind = 'gym' | 'day';
type Away = 'hidden' | 'pagehide' | 'blur';
/** Just off the row's own spot: the nearest a deliberate tap on Start can be to it. */
const OFF_SPOT_PX = SAME_SPOT_PX + 2;
const sessions = (page: Page) => dbAll<Sess>(page, 'sessions');

/**
 * Taps on Start: the first on the first frame `wait` ms after the next finger down that finds
 * it uncovered, then `more` again at once; `leave` opens the Plan tab right after,
 * `away` leaves the app the way iOS says it. Read back with `soon`.
 * The finger lands on the part of Start nearest the row that is not the row's own spot, or at its `centre`.
 */
const tapStartSoonAfter = (page: Page, wait: number, opts: { more?: number; leave?: boolean; away?: Away; centre?: boolean } = {}) =>
  page.evaluate(({ wait, more, leave, away, centre, off }) => {
    const w = window as unknown as { __soon?: Promise<Soon> };
    w.__soon = new Promise((resolve) => {
      window.addEventListener('pointerdown', (first) => {
        const tick = () => {
          const start = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Start');
          if (!start || performance.now() - first.timeStamp < wait) return void requestAnimationFrame(tick);
          const r = start.getBoundingClientRect();
          const ys = Array.from({ length: Math.floor(r.height) - 3 }, (_, i) => r.top + 2 + i);
          const far = (y: number) => Math.abs(y - first.clientY);
          const y = centre ? r.top + r.height / 2 : (ys.filter((v) => far(v) >= off).sort((a, b) => far(a) - far(b))[0] ?? r.top + r.height / 2);
          const at = { bubbles: true, cancelable: true, clientX: Math.round(r.x + r.width / 2), clientY: Math.round(y), pointerType: 'touch', pointerId: 9, isPrimary: true, detail: 1 };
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
            if (away === 'hidden') {
              // The app switched away from, and back at once.
              Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
              document.dispatchEvent(new Event('visibilitychange'));
              delete (document as unknown as { visibilityState?: string }).visibilityState;
              document.dispatchEvent(new Event('visibilitychange'));
            } else if (away) window.dispatchEvent(new Event(away));
            resolve({ gap: t - first.timeStamp, px: Math.hypot(at.clientX - first.clientX, at.clientY - first.clientY), pressed, hash: location.hash });
          });
        };
        requestAnimationFrame(tick);
      }, { capture: true, once: true });
    });
  }, { wait, more: opts.more ?? 0, leave: opts.leave ?? false, away: opts.away ?? null, centre: opts.centre ?? false, off: OFF_SPOT_PX });

/** What that tap was; a run where it was no quick tap near the row (a busy machine, another layout) proves nothing. */
async function soon(page: Page): Promise<Soon> {
  const s = await page.evaluate(() => (window as unknown as { __soon: Promise<Soon> }).__soon);
  test.skip(s.gap >= DOUBLE_TAP_MS, `the machine was too busy for a quick tap (${Math.round(s.gap)} ms)`);
  expect(s.px, 'off the row\'s own spot').toBeGreaterThan(SAME_SPOT_PX);
  test.skip(s.px > GUARD_PX, `Start is ${Math.round(s.px)} px from the row here: outside the guard`);
  return s;
}

/** Waits until the guard, and anything that waited for it, is over by the page's own clock. */
async function pastGuard(page: Page) {
  const from = await page.evaluate(() => performance.now());
  await expect.poll(() => page.evaluate(() => performance.now())).toBeGreaterThan(from + 2 * DOUBLE_TAP_MS);
}

/** The middle of Start and of each row, in screen px, with Today at its top (where a switch leaves it). */
const middles = (rows: Locator) =>
  rows.evaluateAll((els) => {
    document.querySelector('main')!.scrollTop = 0;
    const mid = (el: Element) => { const r = el.getBoundingClientRect(); return r.y + r.height / 2; };
    const start = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Start')!;
    return { start: mid(start), half: start.getBoundingClientRect().height / 2, rows: els.map(mid) };
  });
/** The row nearest over or under Start whose own spot leaves some of Start free to tap. */
async function rowNearStart(rows: Locator): Promise<Locator> {
  const m = await middles(rows);
  const far = m.rows.map((y) => Math.abs(y - m.start)).map((d) => (d + m.half - 3 > OFF_SPOT_PX ? d : Infinity));
  return rows.nth(far.indexOf(Math.min(...far)));
}

/** A plan on Today and `more` gyms more (all checked, so one tap switches). */
async function planAndGyms(page: Page, more: number) {
  await usePlan(page);
  const [gym] = await dbAll<Record<string, unknown>>(page, 'gyms');
  const checked = { ...gym, equipmentCheckedAt: Date.now() };
  await dbPut(page, { gyms: [checked, ...Array.from({ length: more }, (_, i) => ({ ...checked, id: `gym-${i}`, name: `Gym ${i + 2}`, isActive: false }))] });
  await page.reload();
}

/** Opens a sheet from Today (at its top) and waits until it takes taps. */
async function openSheet(page: Page, kind: Kind): Promise<Locator> {
  await expect(page.getByTestId('day-card-title')).toBeVisible();
  await (kind === 'day' ? page.getByRole('button', { name: 'Change day' }) : page.getByTestId('gym-pill').first()).tap();
  const sheet = page.getByRole('dialog', { name: kind === 'day' ? 'Change day' : 'Gyms' });
  await expect(sheet).toHaveAttribute('data-state', 'open');
  await page.evaluate(() => void (document.querySelector('main')!.scrollTop = 0));
  return sheet;
}
const rowsOf = (sheet: Locator, kind: Kind) => (kind === 'day' ? sheet.getByRole('button', { name: /^Day \d/ }) : sheet.locator('li [data-testid^="gym-"]'));

/** planAndGyms with the pill's sheet open: the row nearest Start, and its gym. */
async function gymNearStart(page: Page, more = 3): Promise<{ row: Locator; id: string }> {
  await planAndGyms(page, more);
  const sheet = await openSheet(page, 'gym');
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
  await pastGuard(page);
  await expect(page).toHaveURL(/#\/plans/);
  expect(await sessions(page)).toEqual([]);
});

for (const away of ['hidden', 'pagehide', 'blur'] as const)
  test(`the app left while Start waits (${away}): nothing starts, and Start is no longer pressed`, async ({ page }) => {
    const { row } = await gymNearStart(page);
    await tapStartSoonAfter(page, 200, { away });
    await row.tap();
    expect((await soon(page)).pressed).toBe(true);
    await pastGuard(page);
    expect(await sessions(page)).toEqual([]);
    expect(page.url()).not.toContain('/workout/');
    const start = page.getByRole('button', { name: 'Start', exact: true });
    await expect(start).not.toHaveAttribute('data-pressed');
    // Back, a tap starts it as ever.
    await start.tap();
    await expect(page.getByTestId('workout-title')).toBeVisible();
    expect(await sessions(page)).toHaveLength(1);
  });

test('a day picked, then Start at once: that day starts, once', async ({ page }) => {
  await usePlan(page);
  const row = await rowNearStart(rowsOf(await openSheet(page, 'day'), 'day'));
  const day = (await row.textContent())!.match(/^Day (\d)/)![1];
  await tapStartSoonAfter(page, 200, { more: 1 });
  await row.tap();
  expect((await soon(page)).pressed).toBe(true);
  await expect(page.getByTestId('workout-title')).toBeVisible();
  const all = await sessions(page);
  expect(all).toHaveLength(1);
  expect(all[0]!.dayId).toBe(day);
});

// ---------------------------------------------------------------- every row, every phone

const SHEETS: Array<{ kind: Kind; n: number }> = [{ kind: 'gym', n: 1 }, { kind: 'gym', n: 2 }, { kind: 'gym', n: 3 }, { kind: 'gym', n: 6 }, { kind: 'day', n: 5 }];

for (const { kind, n } of SHEETS) {
  const what = kind === 'day' ? 'the 5 days of Change day' : `${n} ${n === 1 ? 'gym' : 'gyms'}`;
  const setUp = (page: Page) => (kind === 'day' ? usePlan(page) : planAndGyms(page, n - 1));
  /** Back to a Today with no workout. */
  const clean = async (page: Page) => {
    await page.goto('./');
    await dbClear(page, ['sessions', 'sets']);
    await page.reload();
  };

  test(`${what}: a double tap on any row, or on the scrim over Start, never starts a workout`, async ({ page }) => {
    test.setTimeout(180_000);
    await setUp(page);
    const started: string[] = [];
    for (const gap of [60, 200]) {
      for (let i = 0; i <= n; i++) {
        const name = i < n ? `row ${i + 1}, ${gap} ms` : `scrim, ${gap} ms`;
        await asDoubleTap(async () => {
          const sheet = await openSheet(page, kind);
          const rows = rowsOf(sheet, kind);
          await expect(rows).toHaveCount(n);
          if (i < n) {
            await rows.nth(i).scrollIntoViewIfNeeded();
            return doubleTapTimed(page, rows.nth(i), gap);
          }
          // Over Start's middle where the scrim shows there, else just above the sheet.
          const { start } = await middles(rows);
          const box = (await sheet.boundingBox())!;
          const x = box.x + box.width / 4;
          return doubleTapTimed(page, page.getByTestId('sheet-scrim'), gap, { x, y: Math.min(start, Math.max(8, box.y - 30)) });
        }, () => clean(page));
        await pastGuard(page);
        if ((await sessions(page)).length || page.url().includes('/workout/')) {
          started.push(name);
          await clean(page);
        }
      }
    }
    expect(started, 'double taps that started a workout').toEqual([]);
  });

  test(`${what}: any row, then Start at its middle at once: one workout, unless that is the row's own spot`, async ({ page }, info) => {
    test.setTimeout(180_000);
    await setUp(page);
    const table: string[] = [];
    for (let i = 0; i < n; i++) {
      const row = rowsOf(await openSheet(page, kind), kind).nth(i);
      await row.scrollIntoViewIfNeeded();
      await tapStartSoonAfter(page, 100, { centre: true });
      await row.tap();
      const s = await page.evaluate(() => (window as unknown as { __soon: Promise<Soon> }).__soon);
      const same = s.px <= SAME_SPOT_PX && s.gap < DOUBLE_TAP_MS;
      table.push(`row ${i + 1}: ${Math.round(s.px)} px${same ? ' (dropped)' : ''}`);
      if (same) await pastGuard(page);
      else await expect(page.getByTestId('workout-title'), `row ${i + 1}, ${Math.round(s.px)} px`).toBeVisible();
      expect(await sessions(page), `row ${i + 1}, ${Math.round(s.px)} px, ${Math.round(s.gap)} ms`).toHaveLength(same ? 0 : 1);
      await clean(page);
    }
    info.annotations.push({ type: 'start-distance', description: `${info.project.name}, ${what}: ${table.join(', ')}` });
    console.log(`DISTANCE ${info.project.name}, ${what}: ${table.join(', ')}`);
  });
}
