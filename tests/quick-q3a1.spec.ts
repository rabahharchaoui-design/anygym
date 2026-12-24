import { expect, test, type Page } from './fixtures';
import { shotIn } from './helpers/auditShot';
import { card, pastIntake, PROFILE, pickTarget, readRow, readRows, TARGETS, targetIds, targetRow, targetRows, waitForTargets } from './helpers/quick';
import { simulateSafeAreas } from './helpers/layout';
import { bar185, dbPut, seedFinished } from './workout-helpers';

// PLAN Q3a1 (SPEC 20.3): Quick's choose screen is the eight target rows from useQuickTargets, giant
// type in Monolith, "Your plan" on top. Recommended, "Trained yesterday" and "not available" come
// only from the hook; a dimmed row still opens; a row is tapped, never swiped; its workout opens the
// existing curate deck. Shots: reports/monolith/q3a1/.

const SHOTS = 'reports/monolith/q3a1';
/** lib/quickCards.ts NO_HISTORY_LINE (the specs cannot import the app's data files). */
const NO_HISTORY_LINE = 'Log a workout and I will steer you.';
const isWebKit = () => test.info().project.use.browserName === 'webkit';

/** The phone's largest text size, as the Monolith specs do it: every size and line height x1.3. */
async function largestText(page: Page) {
  await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('body *'));
    const sizes = els.map((el) => ({ el, size: parseFloat(getComputedStyle(el).fontSize), line: parseFloat(getComputedStyle(el).lineHeight) }));
    for (const { el, size, line } of sizes) {
      el.style.fontSize = `${size * 1.3}px`;
      if (Number.isFinite(line)) el.style.lineHeight = `${line * 1.3}px`;
    }
  });
  await page.waitForTimeout(150);
}

/** Bench yesterday (chest), squats 4 days ago (legs), rows 3 days ago (back): 3 working sets each. */
async function seedLog(page: Page) {
  const three = [0, 1, 2].map(() => ({ reps: 8, load: bar185 }));
  await seedFinished(page, { 'Barbell_Bench_Press_-_Medium_Grip': three }, 1);
  await seedFinished(page, { 'barbell-back-squat': three }, 4);
  await seedFinished(page, { 'barbell-bent-over-row': three }, 3);
}
async function openQuick(page: Page, min = 30) {
  await page.goto(`./#/quick?min=${min}`);
  await waitForTargets(page);
  await page.waitForFunction(() => !document.documentElement.dataset.nav);
}

/** Every row and Pick exercises myself: inside the width, above the tab bar once scrolled to, 44 pt and up. */
async function fitsAndReachable(page: Page) {
  expect((await targetIds(page)).slice(-8).sort()).toEqual([...TARGETS].sort());
  const w = await page.evaluate(() => document.documentElement.clientWidth);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
  // Quick is a pushed screen (the tab bar slides away); either way nothing sits under the bar or the home indicator.
  const floor = await page.evaluate(() => {
    const bar = document.querySelector('nav[aria-label="Main"]');
    if (bar && !bar.hasAttribute('data-hidden')) return bar.getBoundingClientRect().top;
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;height:var(--safe-bottom);';
    document.body.append(probe);
    const safe = probe.getBoundingClientRect().height;
    probe.remove();
    return innerHeight - safe;
  });
  for (const loc of [...(await targetRows(page).all()), page.getByTestId('pick-myself')]) {
    // Reachable: it scrolls clear of the bottom (the last one too: the list ends above the home indicator).
    await loc.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(80);
    const b = (await loc.boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(w + 0.5);
    expect(b.height).toBeGreaterThanOrEqual(44);
    expect(b.y + b.height, `${await loc.getAttribute('data-target')} clear of the tab bar and the home indicator`).toBeLessThanOrEqual(floor + 0.5);
    // The words never spill out of their row.
    const spill = await loc.evaluate((row) => {
      const r = row.getBoundingClientRect();
      return Array.from(row.querySelectorAll('span')).some((s) => {
        const q = s.getBoundingClientRect();
        return q.width > 0 && (q.right > r.right + 1 || q.bottom > r.bottom + 1);
      });
    });
    expect(spill).toBe(false);
  }
}

test.beforeEach(async ({ page }) => simulateSafeAreas(page));

test.describe('Q3a1 Quick target rows', () => {
  test('no history: the eight rows in menu order, no tags, Best for today is Full body with the steer line, Abs not available and inert @matrix', async ({ page }) => {
    await pastIntake(page);
    // PLAN D1 batch 4: Dead Bug got its demo, so Abs builds from crunch, sit-up and dead bug. To keep
    // checking that a target which cannot be built says why and opens nothing, the person has hidden
    // dead bug for good ("never show me this"): two sure core moves are left, too few for Abs. Same
    // means as the unit test (src/lib/__tests__/quickTargets-q3a0.test.ts drops dead bug from the pool).
    await dbPut(page, { profile: [{ ...PROFILE, dislikes: { never: ['dead-bug', 'Dead_Bug'] } }] });
    await page.reload();
    await openQuick(page);
    expect(await targetIds(page)).toEqual([...TARGETS]);
    const rows = await readRows(page);
    // No log: no recovery claim at all.
    for (const r of rows) {
      expect(r.tag, r.id).toBe('');
      expect(r.dimmed, r.id).toBe(false);
    }
    await expect(page.getByTestId('target-tag')).toHaveCount(0);
    const best = rows[0]!;
    expect(best).toMatchObject({ title: 'Best for today', fact: NO_HISTORY_LINE, builds: 'Full body', available: true, button: true });
    expect(best.meta).toMatch(/^\d+ exercises? · ~\d+ min$/);
    // Abs: honestly not available with dead bug hidden (the builder's own words), plain words, not a button.
    const abs = rows[7]!;
    expect(abs).toMatchObject({ id: 'abs', title: 'Abs', available: false, button: false, missing: 'Not enough moves we can show you here for an abs workout.', meta: '' });
    await targetRow(page, 'abs').tap();
    await page.waitForTimeout(400);
    await expect(card(page)).toHaveCount(0);
    await expect(page.locator('[data-stage="choose"]')).toBeVisible();
    // Every row that opens one is a real button with its count line.
    for (const r of rows.filter((x) => x.available)) {
      expect(r.button, r.id).toBe(true);
      expect(r.meta, r.id).toMatch(/^\d+ exercises? · ~\d+ min$/);
    }
    await shotIn(page, SHOTS, 'quick-normal');
    await page.getByTestId('pick-myself').scrollIntoViewIfNeeded();
    await shotIn(page, SHOTS, 'quick-normal-end');
  });

  test('with history: Recommended on exactly the hook pick, chest rows dimmed "Trained yesterday" and still open @matrix', async ({ page }) => {
    await pastIntake(page);
    await seedLog(page);
    await openQuick(page);
    // SPEC 20.3 from this log: chest inside its 48 h (yesterday), legs and back rested past theirs.
    const rows = await readRows(page);
    const ids = rows.map((r) => r.id);
    expect(ids[0]).toBe('best');
    expect([...ids].sort()).toEqual([...TARGETS].sort());
    // Recently trained ones sort down, dimmed with the real fact; Best for today never dims.
    const dimmed = rows.filter((r) => r.dimmed).map((r) => r.id);
    expect(dimmed.sort()).toEqual(['chest', 'full', 'push']);
    expect(ids.slice(-3).sort()).toEqual(['chest', 'full', 'push']);
    for (const r of rows.filter((x) => x.dimmed)) expect(r.fact, r.id).toBe('Trained yesterday');
    // Recommended: the hook's pick only, at most 2, never on a dimmed row, Best for today or a row that cannot open.
    const tagged = rows.filter((r) => r.tag);
    expect(tagged.length).toBeGreaterThan(0);
    expect(tagged.length).toBeLessThanOrEqual(2);
    for (const r of tagged) expect(r, r.id).toMatchObject({ tag: 'Recommended', dimmed: false, available: true });
    expect(tagged.map((r) => r.id)).not.toContain('best');
    // The tag and the row's own mark are one thing: the UI adds no tag of its own.
    expect(await targetRows(page).evaluateAll((els) => els.filter((e) => e.hasAttribute('data-recommended') && e.getAttribute('data-available') === 'true').map((e) => e.getAttribute('data-target')))).toEqual(tagged.map((r) => r.id));
    await expect(page.getByTestId('target-tag')).toHaveCount(tagged.length);
    // Chest was trained yesterday: dimmed with the fact, never blocked.
    const chest = await readRow(targetRow(page, 'chest'));
    expect(chest).toMatchObject({ dimmed: true, fact: 'Trained yesterday', button: true, available: true });
    // The tag is the one accent: ice blue words, no box.
    const tag = await page.getByTestId('target-tag').first().evaluate((e) => {
      const s = getComputedStyle(e);
      return { color: s.color, bg: s.backgroundColor, border: parseFloat(s.borderTopWidth) || 0, radius: parseFloat(s.borderTopLeftRadius) || 0 };
    });
    expect(tag).toEqual({ color: 'rgb(159, 211, 255)', bg: 'rgba(0, 0, 0, 0)', border: 0, radius: 0 });
    await shotIn(page, SHOTS, 'quick-history');
    await page.getByTestId('pick-myself').scrollIntoViewIfNeeded();
    await shotIn(page, SHOTS, 'quick-history-end');
    await targetRow(page, 'best').scrollIntoViewIfNeeded();
    // A dimmed row still opens its own workout: the deck holds Chest day's moves.
    await pickTarget(page, 'chest');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chest day');
  });

  test('a tap opens the curate deck with that target\'s moves; Back comes home to the rows; rows have no swipe @matrix', async ({ page }) => {
    await pastIntake(page);
    await openQuick(page);
    // A drag across a row is not a pick and moves nothing.
    const row = targetRow(page, 'legs');
    const box = (await row.boundingBox())!;
    // The centre (the press scale keeps it): a row never follows the finger sideways.
    const centre = () => row.evaluate((e) => Math.round(e.getBoundingClientRect().x + e.getBoundingClientRect().width / 2));
    const before = await centre();
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + 10, box.y + box.height / 2, { steps: 8 });
    expect(await centre()).toBe(before);
    await page.mouse.up();
    await page.waitForTimeout(300);
    await expect(card(page)).toHaveCount(0);
    expect(await row.evaluate((e) => e.style.transform)).toBe('');
    // Tapped: the deck of Leg day, the existing deck with Keep, Swap and Start.
    await pickTarget(page, 'legs');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Leg day');
    await expect(page.getByTestId('deck-keep')).toBeVisible();
    const first = await card(page).getAttribute('data-exercise');
    expect(first).toBeTruthy();
    await page.getByRole('button', { name: 'Back to the workouts' }).tap();
    await waitForTargets(page);
    await expect(targetRow(page, 'legs')).toBeVisible();
  });

  test('Your plan stays on top, above the eight targets, and opens the plan day @matrix', async ({ page }) => {
    await pastIntake(page);
    await page.goto('./#/plans');
    await page.getByTestId('plan-five-day-split').tap();
    await page.getByRole('button', { name: 'Use this plan' }).tap();
    await expect(page.getByTestId('day-card-title')).toBeVisible();
    await openQuick(page);
    const ids = await targetIds(page);
    expect(ids).toEqual(['plan', ...TARGETS]);
    const plan = await readRow(targetRow(page, 'plan'));
    expect(plan.title).toMatch(/^Your plan/);
    expect(plan.meta).toMatch(/^\d+ exercises? · ~\d+ min$/);
    await pickTarget(page, 'plan');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Your plan/);
  });

  test('a hotel gym: Chest and Back say why they are not available, Push and Pull open @matrix', async ({ page }) => {
    await pastIntake(page, ['dumbbells', 'adjustable_bench', 'cable_station', 'treadmill', 'bike']);
    await openQuick(page, 45);
    for (const id of ['chest', 'back'] as const) {
      const r = await readRow(targetRow(page, id));
      expect(r, id).toMatchObject({ available: false, button: false });
      expect(r.missing, id).toMatch(/^Not enough moves we can show you here for a .+ workout\.$|does not fit 45 min here/);
    }
    for (const id of ['push', 'pull'] as const) expect((await readRow(targetRow(page, id))).available, id).toBe(true);
    await shotIn(page, SHOTS, 'quick-hotel');
    await targetRow(page, 'chest').scrollIntoViewIfNeeded();
    await shotIn(page, SHOTS, 'quick-hotel-not-available');
  });

  for (const big of [false, true])
    test(`fits: every row reachable, 44 pt, inside the width, nothing under the tab bar${big ? ' (largest text)' : ''} @matrix`, async ({ page }) => {
      await pastIntake(page);
      await seedLog(page);
      await openQuick(page);
      if (big) await largestText(page);
      await fitsAndReachable(page);
      if (big && isWebKit()) {
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.locator('[data-scroller]').first().evaluate((e) => e.scrollTo(0, 0)).catch(() => undefined);
        await shotIn(page, SHOTS, 'quick-largest');
      }
    });
});
