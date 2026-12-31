import { SW_UPDATE_CHECK, expect, test, type Locator, type Page } from './fixtures';
import { SAME_SPOT_MS } from '../src/lib/warmUpFold';
import { DOUBLE_TAP_MS, touchGap, watchTouches } from './helpers/touch';

// Shared helpers for the PLAN 1.7c workout flow (day list → exercise view → set table).

export const watchErrors = (page: Page) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  page.on('pageerror', (e) => {
    const text = `pageerror: ${e.message}`;
    // The fixture's one documented exemption: WebKit's own failed update check of the app's sw.js.
    if (!SW_UPDATE_CHECK.test(text)) errors.push(text);
  });
  return errors;
};

/** Every record of an IndexedDB store, read straight from the database. */
export const dbAll = <T = Record<string, unknown>>(page: Page, store: string) =>
  page.evaluate(
    (name) =>
      new Promise<unknown[]>((resolve, reject) => {
        const req = indexedDB.open('anygym');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const q = req.result.transaction(name, 'readonly').objectStore(name).getAll();
          q.onsuccess = () => {
            resolve(q.result);
            req.result.close();
          };
          q.onerror = () => reject(q.error);
        };
      }),
    store,
  ) as Promise<T[]>;

/** Writes records into stores in one transaction (the app must have created the database). */
export const dbPut = (page: Page, records: Record<string, unknown[]>) =>
  page.evaluate(
    (recs) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('anygym');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const names = Object.keys(recs);
          const tx = req.result.transaction(names, 'readwrite');
          for (const n of names) for (const r of recs[n]!) tx.objectStore(n).put(r);
          tx.oncomplete = () => {
            req.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    records,
  );

/** Empties these stores (the ones that exist). */
export const dbClear = (page: Page, stores: string[]) =>
  page.evaluate(
    (names) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('anygym');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const have = names.filter((n) => db.objectStoreNames.contains(n));
          const tx = db.transaction(have, 'readwrite');
          for (const n of have) tx.objectStore(n).clear();
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    stores,
  );

export type SeedSet = { reps?: number; seconds?: number; load: Record<string, unknown>; kind?: 'work' | 'warmup' | 'drop' };

/**
 * A finished workout in the past at the active gym, so "Last time" and targets exist (the app has
 * opened once and made its gym). Returns the gym id.
 */
export async function seedFinished(page: Page, exercises: Record<string, SeedSet[]>, daysAgo = 2): Promise<string> {
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const gym = (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!;
  const start = Date.now() - daysAgo * 86_400_000;
  const id = `seed-${start}`;
  const sets: unknown[] = [];
  let order = 0;
  for (const [exerciseId, list] of Object.entries(exercises)) {
    for (const s of list) {
      sets.push({ id: `${id}-${order}`, sessionId: id, exerciseId, order: order++, kind: s.kind ?? 'work', uncertain: false, load: s.load, ...(s.reps !== undefined ? { reps: s.reps } : {}), ...(s.seconds !== undefined ? { seconds: s.seconds } : {}) });
    }
  }
  await dbPut(page, {
    sessions: [{ id, gymId: gym.id, startedAt: start, endedAt: start + 3_600_000, imported: false, exerciseIds: Object.keys(exercises) }],
    sets,
  });
  return gym.id;
}

export const bar185 = { kind: 'barbell', unit: 'lb', total: 185, barWeight: 45, perSide: [45, 25] };

/** Picks a curated plan from Today (See plans → plan → Use this plan), ending back on Today. */
export async function usePlan(page: Page, planTestId = 'plan-five-day-split') {
  await page.goto('./');
  await page.getByRole('button', { name: 'See plans' }).tap();
  await page.getByTestId(planTestId).tap();
  await page.getByRole('button', { name: 'Use this plan' }).tap();
  await expect(page.getByTestId('day-card-title')).toBeVisible();
}

/**
 * Today with the Change day sheet open: that day, then Start. The day's row closes the sheet, and Start lies under or near it: a tap
 * there within a double tap of the row's is swallowed by design (SPEC 13.3, lib/tapGuard), so Start is
 * tapped once the card names the day and that window is over by the page's own clock, once.
 */
export async function pickDayThenStart(page: Page, day: number) {
  const sheet = page.getByRole('dialog', { name: 'Change day' });
  await watchTaps(page);
  await sheet.getByRole('button', { name: new RegExp(`Day ${day} ·`) }).tap();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByTestId('day-card-title')).toContainText(`Day ${day} ·`);
  await pastDoubleTap(page);
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page).toHaveURL(/#\/workout\//);
}

/** Adds exercises from the picker (opens it when it is not open yet), then "Add N". */
export async function pickExercises(page: Page, picks: Array<[query: string, name: string]>) {
  const sheet = page.getByRole('dialog', { name: 'Add exercise' });
  await expect(page.getByTestId('workout-title')).toBeVisible();
  if (!(await sheet.isVisible())) await page.getByRole('button', { name: '+ Add exercise' }).tap();
  await expect(sheet).toBeVisible();
  const search = sheet.getByRole('searchbox', { name: 'Search exercises' });
  for (const [query, name] of picks) {
    await search.fill(query);
    await sheet.getByRole('button', { name, exact: true }).tap();
  }
  await sheet.getByRole('button', { name: `Add ${picks.length}` }).tap();
  await expect(sheet).toHaveCount(0);
}

/** Quick workout from Today, with the given exercises added. */
export async function quickWith(page: Page, picks: Array<[string, string]>) {
  await page.goto('./');
  await page.getByRole('button', { name: /Quick workout/ }).tap();
  await expect(page).toHaveURL(/#\/workout\//);
  await pickExercises(page, picks);
}

/** The exercise view of an exercise. */
export const exerciseView = (page: Page, id: string) => page.getByTestId(`exercise-${id}`);
/** The ✓ of the current (first not logged) row. */
export const checkCurrent = (scope: Page | Locator) => scope.getByTestId('check-current');
export const loggedRows = (scope: Page | Locator) => scope.getByTestId('set-row');
/** Starts noting the page's last tap: the click's own event time, the one the app's same spot guard reads. */
export const watchTaps = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __lastTap?: number; __tapsOn?: boolean };
    if (w.__tapsOn) return;
    w.__tapsOn = true;
    window.addEventListener('click', (e) => (w.__lastTap = e.timeStamp), { capture: true, passive: true });
  });
/**
 * Resolves once the page's own clock is SAME_SPOT_MS past the last tap seen since watchTaps. A ✓ on the
 * same spot sooner is the second half of a double tap and logs nothing by design (PLAN 3.5g); a
 * lifter's next set comes after a rest, far later. No tap seen yet never resolves (the test fails).
 */
export async function pastDoubleTap(page: Page) {
  await expect
    .poll(() => page.evaluate(() => {
      const t = (window as unknown as { __lastTap?: number }).__lastTap;
      return t === undefined ? -1 : performance.now() - t;
    }))
    .toBeGreaterThanOrEqual(SAME_SPOT_MS);
}
/**
 * Logs the current row the way a lifter does: the n-th set (n > 1) is never tapped within SAME_SPOT_MS
 * of the last ✓. Since M17 the view scrolls the next row's ✓ under the last one's spot at once, and a tap
 * there that soon is the second tap of a double tap, which logs nothing by design (PLAN 3.5g).
 */
export async function checkNext(page: Page, view: Locator, n: number) {
  if (n > 1) await page.waitForTimeout(SAME_SPOT_MS + 30);
  await checkCurrent(view).tap();
}

/**
 * Logs the next `n` sets of an open exercise view the way a lifter does: each ✓ is tapped only after the
 * set before it shows as saved and its double tap window is over by the page's own clock (pastDoubleTap).
 */
export async function logSets(page: Page, view: Locator, n: number) {
  await watchTaps(page);
  const before = await loggedRows(view).count();
  for (let i = 1; i <= n; i++) {
    if (i > 1) await pastDoubleTap(page);
    await checkCurrent(view).tap();
    await expect(loggedRows(view)).toHaveCount(before + i);
  }
}

/** Resolves once the page's own clock is `ms` further, however slow the machine is. */
export async function pagePast(page: Page, ms: number) {
  const from = await page.evaluate(() => performance.now());
  await expect.poll(() => page.evaluate(() => performance.now())).toBeGreaterThan(from + ms);
}

/** Screenshots for the item report, only on the given profiles. */
export async function shotOn(page: Page, dir: string, name: string, profiles = ['iPhone SE', 'iPhone 17 Pro Max']) {
  const project = test.info().project.name;
  if (!profiles.includes(project)) return;
  await page.waitForTimeout(450); // let springs settle
  await page.screenshot({ path: `reports/shots/${dir}/${name}-${project.replace(/ /g, '-')}.png` });
}

/**
 * The page never scrolls sideways and the current set fits the first screen (SPEC 13.5). The
 * exercise view scrolls on to the muscles and form tips below its table (PLAN 2.2b), so there the
 * check is that the current row's ✓ is fully in view; any other main area does not scroll.
 */
export async function fitsOneScreen(page: Page) {
  const main = page.getByRole('main');
  const exercise = (await main.getAttribute('data-testid'))?.startsWith('exercise-');
  if (exercise && (await page.getByTestId('check-current').count()) > 0) {
    await expect(page.getByTestId('check-current')).toBeInViewport({ ratio: 1 });
  } else {
    await expect.poll(() => main.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
}

/**
 * PLAN 2.2b (G, Nov 1): the exercise view may scroll below the set table, so "main never scrolls"
 * no longer holds. PLAN M17 (board 02): the loaded bar and the giant weight sit above the set lines,
 * so what must hold, with no scroll by hand, is the exercise name, the current line and its ✓ fully
 * on screen, and no sideways scroll (the lines below it may need a scroll on a small phone).
 */
export async function setTableInFirstScreen(page: Page) {
  const main = page.getByRole('main');
  // (The view itself may have scrolled on its own to keep the current line above the rest bar; the
  // name stays pinned at its top, PLAN M17.) M17 round 2: a name too tall to pin (data-pin off, about
  // three lines at the largest text) may scroll away under the header when the view had to place the
  // current line: then the current line and its check are what must be in view. Unscrolled, the name too.
  expect(await page.evaluate(() => scrollY)).toBe(0);
  const current = main.locator('[data-state="current"]');
  const name = main.locator('h2');
  const nameMayGo = (await name.getAttribute('data-pin')) === null && (await main.evaluate((el) => el.scrollTop)) > 0;
  const parts = [...(nameMayGo ? [] : [name]), ...((await current.count()) ? [current, current.getByTestId('check-current')] : [])];
  for (const part of parts) await expect(part).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
}

/**
 * Waits until no view transition is running. Chromium runs the View Transitions API and holds
 * input for about half a second per screen change (WebKit here has none, so this returns at once).
 */
export const navIdle = (page: Page) => page.waitForFunction(() => !document.documentElement.dataset.nav, null, { timeout: 5000 });

/** Tap a set number, then a choice in the "Set type" sheet (gate fix 1); waits for the sheet to close. */
export async function pickSetType(page: Page, typeButton: Locator, type: 'normal' | 'warmup' | 'drop' | 'failure') {
  await watchTouches(page); // for the next tap's gap from this choice (tapOpens)
  await typeButton.tap();
  const sheet = page.getByRole('dialog', { name: 'Set type' });
  await sheet.getByTestId(`set-type-${type}`).tap();
  await expect(sheet).toHaveCount(0);
}

/**
 * Taps `target` and waits for `opened`. M17f/M17g: a tap on the spot of the choice that just closed a
 * sheet, inside DOUBLE_TAP_MS of that choice's own down (page event times), is the second half of a
 * double tap and the app swallows it whatever is under it. A person never taps that fast on purpose;
 * a test can: when the page saw the two downs that close together, the tap is made again, once.
 */
export async function tapOpens(page: Page, target: Locator, opened: Locator) {
  await tapTakes(page, target, () => opened.waitFor({ state: 'visible', timeout: 1500 }));
}

/**
 * Taps `target` and waits for `took` (rejects when the tap did nothing). The same rule as tapOpens: a
 * tap the page saw inside DOUBLE_TAP_MS of the tap before (watchTouches) was the second half of a double
 * tap by design, so it is made again, once; a tap later than that that did nothing fails.
 */
export async function tapTakes(page: Page, target: Locator, took: () => Promise<unknown>) {
  await target.tap();
  if (await took().then(() => true, () => false)) return;
  const gap = await touchGap(page);
  if (gap > DOUBLE_TAP_MS) throw new Error(`the tap did nothing (${Math.round(gap)} ms after the tap before: not a double tap)`);
  await target.tap();
  await took();
}

/** Sets a row's reps with its stepper (a warm up row starts with none, gate 2), then Done. */
export async function fillReps(view: Locator, row: Locator, reps: number) {
  await tapOpens(view.page(), row.getByTestId('reps-cell'), view.getByRole('button', { name: /^(More|Fewer) reps$/ }).first());
  for (let i = 0; i < 40; i++) {
    const now = Number((await row.getByTestId('reps-cell').innerText()).trim()) || 0;
    if (now === reps) break;
    await view.getByRole('button', { name: now < reps ? 'More reps' : 'Fewer reps' }).tap();
  }
  await view.getByRole('button', { name: 'Done', exact: true }).tap();
}

/** 3.5d: a warm up row has no last time to copy, so its weight (45 lb plate a side) and reps are filled by hand. */
export async function fillWarmUpByHand(page: Page, view: Locator, row: Locator) {
  await row.getByTestId('weight-cell').tap();
  const w = page.getByRole('dialog', { name: 'Pick the weight' });
  await w.getByRole('button', { name: 'Add 45 lb plate to each side' }).tap();
  await w.getByRole('button', { name: 'Done' }).tap();
  await row.getByTestId('reps-cell').tap();
  for (let i = 0; i < 5; i++) await view.getByRole('button', { name: 'More reps' }).tap();
  await view.getByRole('button', { name: 'Done', exact: true }).tap();
}

/**
 * TF1 A: tap a stack pin. A machine whose step is not answered at this gym asks it first ("Weight
 * steps"); `step` answers it (the gym default when left out) and the tapped pin is then picked.
 */
export async function pickPin(scope: Locator, name: string, step?: number) {
  const page = scope.page();
  const pin = scope.getByRole('radio', { name, exact: true });
  await pin.tap();
  const steps = page.getByRole('dialog', { name: 'Weight steps' });
  const picked = scope.getByRole('radio', { name, exact: true, checked: true });
  await expect(picked.or(steps)).toBeVisible();
  if (await steps.isVisible()) {
    const unit = name.endsWith('kg') ? 'kg' : 'lb';
    await steps.getByRole('button', { name: `Goes up by ${step ?? (unit === 'kg' ? 2.5 : 5)} ${unit}` }).tap();
    await expect(steps).toHaveCount(0);
  }
  await expect(picked).toBeVisible();
}

// Shared by the saving specs (SV1, TF1).
/** Squat with a finished workout behind it, so every row starts at 185 lb x 10 (last time). */
export async function squat(page: Page) {
  await page.goto('./');
  await seedFinished(page, { ['barbell-back-squat']: [{ reps: 10, load: bar185 }, { reps: 10, load: bar185 }, { reps: 10, load: bar185 }] });
  await quickWith(page, [['back squat', 'Barbell Back Squat']]);
  const view = exerciseView(page, 'barbell-back-squat');
  await expect(view.getByTestId('set-todo')).toHaveCount(3);
  await navIdle(page);
  return view;
}

/** A second page of a test has no fixture handler for "Finish anyway?": it is answered here. */
export const finishAnyway = async (p: Page) => p.getByRole('dialog', { name: 'Finish anyway?' }).getByRole('button', { name: 'Finish anyway' }).tap();
