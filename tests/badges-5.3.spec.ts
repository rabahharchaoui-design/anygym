// PLAN 5.3: the six run and gym badges (5K, 10K, half marathon, Hotel hero, Iron week, Plate master).
// The trophy case shows each locked with a plain how to earn it line; a seeded 5 km run earns 5K once
// and shows it on the run summary (the finish screen's own badge section and unlock moment) and in the
// trophy case; a 225 lb barbell set earns Plate master on the finish screen once, never again after a
// reload; Reduce Motion lands on the end state at once; the trophy case holds at the 320 floor.
// Shots (SHOTS_EVIDENCE=1) go to reports/monolith/5.3/.
import { expect, test, type Page } from './fixtures';
import { shotIn } from './helpers/auditShot';
import { isEvidenceRun } from './helpers/evidence';
import { checkLayout, fullyShown, simulateSafeAreas } from './helpers/layout';
import { runRow } from './helpers/run';
import { stubTiles } from './helpers/tiles';
import { dbAll, dbPut, watchErrors } from './workout-helpers';

test.beforeEach(({ browserName }) => test.skip(browserName !== 'webkit', 'iPhone sizes only (WebKit)'));

const SHOTS = 'reports/monolith/5.3';
const SQUAT = 'barbell-back-squat';
const DAY = 86_400_000;
const SIX: ReadonlyArray<readonly [id: string, name: string, how: string]> = [
  ['hotel-hero', 'Hotel hero', 'Work out at a gym you added as a Hotel gym'],
  ['iron-week', 'Iron week', 'Do every day of your plan (3 days a week or more) in one week'],
  ['plate-master', 'Plate master', 'Lift 225 lb (100 kg) on a barbell'],
  ['5k', '5K', 'Run 5 km in one run'],
  ['10k', '10K', 'Run 10 km in one run'],
  ['half-marathon', 'Half marathon', 'Run a half marathon, 21.1 km'],
];

const shot = async (page: Page, name: string) => {
  if (isEvidenceRun()) await shotIn(page, SHOTS, name);
};

/** The app opened once (its gym made); returns the active gym's id. */
async function opened(page: Page): Promise<string> {
  await simulateSafeAreas(page);
  await page.goto('./');
  await expect(page.getByTestId('tab-you')).toBeVisible();
  await expect.poll(async () => (await dbAll<{ isActive: boolean }>(page, 'gyms')).some((g) => g.isActive)).toBe(true);
  return (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!.id;
}

async function openTrophyCase(page: Page) {
  await page.goto('./#/');
  await page.getByTestId('tab-you').click();
  await page.getByTestId('settings-badges').click();
  await expect(page.getByTestId('badges-grid')).toBeVisible();
}

const stored = async (page: Page, id: string) => (await dbAll<{ id: string; earnedAt: number; sessionId: string }>(page, 'badges')).filter((b) => b.id === id);

/** A finished workout yesterday at noon at `gymId` with the given squat totals (lb, barbell). */
async function seedSquats(page: Page, gymId: string, id: string, totals: number[], daysAgo = 1) {
  const d = new Date(Date.now() - daysAgo * DAY);
  d.setHours(12, 0, 0, 0);
  const start = d.getTime();
  await dbPut(page, {
    sessions: [{ id, gymId, startedAt: start, endedAt: start + 45 * 60_000, imported: false, exerciseIds: [SQUAT] }],
    sets: totals.map((total, i) => ({ id: `${id}-${i}`, sessionId: id, exerciseId: SQUAT, order: i, kind: 'work', uncertain: false, reps: 5, load: { kind: 'barbell', unit: 'lb', total, barWeight: 45, barId: 'olympic', perSide: [] } })),
  });
  return start + 45 * 60_000;
}

/** A 5.00 km run two days ago (a measured run, its auto pauses saved). */
async function seedRun(page: Page, id: string, meters = 5_000) {
  const row = { ...runRow(id, meters, Date.now() - 2 * DAY), autoPauses: [] };
  await dbPut(page, { runs: [row] });
  return row;
}

async function openSummary(page: Page, id: string) {
  await page.goto(`./?dev#/dev/run-summary/${id}`);
  await expect(page.getByTestId('run-summary')).toBeVisible();
}

test.describe('the trophy case @matrix', () => {
  test.use({ reducedMotion: 'reduce' });

  test('all six locked, each with its locked art and a plain how to earn it line; it fits the screen', async ({ page }) => {
    const errs = watchErrors(page);
    await opened(page);
    await openTrophyCase(page);
    for (const [id, name, how] of SIX) {
      const item = page.getByTestId(`badge-${id}`);
      await expect(item).toContainText(name);
      await expect(item).toContainText(how);
      await expect(item.locator('img')).toHaveAttribute('src', new RegExp(`/badges/badge-${id}-locked\\.png$`));
      await item.scrollIntoViewIfNeeded();
      for (const t of await item.locator('span').all()) if (await t.isVisible()) expect(await fullyShown(t), `${id} text shown`).toBe(true);
    }
    // Week complete counts any workout; Iron week is the strict one: plan days only.
    await expect(page.getByTestId('badge-week-complete')).toContainText('workouts this week');
    await page.getByTestId('badges-grid').evaluate((g) => g.scrollIntoView());
    await checkLayout(page);
    await shot(page, 'trophy-case');
    await page.getByTestId('badge-iron-week').scrollIntoViewIfNeeded();
    await shot(page, 'trophy-case-six');
    expect(errs).toEqual([]);
  });
});

test.describe('5K from a run', () => {
  test('a seeded 5 km run earns 5K once: on its run summary (the unlock moment, then the end state) and in the trophy case', async ({ page }) => {
    test.skip(test.info().project.name === '320 floor', 'phones only');
    const errs = watchErrors(page);
    await stubTiles(page);
    await opened(page);
    const run = await seedRun(page, 'r53-five');
    await openSummary(page, run.id);
    const section = page.getByTestId('summary-badges');
    await expect(section).toBeVisible({ timeout: 15_000 });
    // The first 5 km is also a record with its full screen moment: the badge waits for it, then springs.
    await expect(section).toHaveAttribute('data-phase', /play|end/, { timeout: 15_000 });
    await expect(section).toHaveAttribute('data-phase', 'end', { timeout: 10_000 });
    const badge = section.getByTestId('finish-badge');
    await expect(badge).toHaveCount(1);
    await expect(badge).toHaveAttribute('data-badge-id', '5k');
    await expect(badge).toHaveAttribute('aria-label', '5K');
    await expect(badge.locator('img')).toHaveAttribute('src', /badges\/badge-5k\.png$/);
    // FIT1 (G, Dec 17): only the workout finish screen went compact (64 pt); the run summary keeps 96 pt.
    await expect(badge.locator('img')).toHaveAttribute('width', '96');
    await expect(section).toContainText('New badge');
    expect(await stored(page, '5k')).toEqual([{ id: '5k', earnedAt: run.endedAt, sessionId: run.id }]);
    expect(await stored(page, '10k')).toEqual([]);
    await badge.scrollIntoViewIfNeeded();
    await checkLayout(page, { scope: '[data-testid="run-summary"]' });
    await shot(page, 'run-summary-5k');

    // A reload: the same badge, the end state at once, still stored once with its first date.
    await page.reload();
    await expect(page.getByTestId('run-summary')).toBeVisible();
    await expect(page.getByTestId('summary-badges')).toHaveAttribute('data-phase', 'end', { timeout: 15_000 });
    expect(await stored(page, '5k')).toEqual([{ id: '5k', earnedAt: run.endedAt, sessionId: run.id }]);

    await openTrophyCase(page);
    const item = page.getByTestId('badge-5k');
    await expect(item.locator('img')).toHaveAttribute('src', /badges\/badge-5k\.png$/);
    await expect(item).toContainText('Earned');
    await expect(page.getByTestId('badge-10k').locator('img')).toHaveAttribute('src', /badge-10k-locked\.png$/);
    expect(errs).toEqual([]);
  });

  test('a 4.99 km run earns nothing and draws no badge section', async ({ page }) => {
    test.skip(test.info().project.name !== 'iPhone 15', 'one phone');
    await stubTiles(page);
    await opened(page);
    const run = await seedRun(page, 'r53-short', 4_990);
    await openSummary(page, run.id);
    await expect(page.getByTestId('summary-done')).toBeVisible();
    await expect(page.getByTestId('celebrate-big')).toHaveCount(0, { timeout: 15_000 });
    await expect(page.getByTestId('summary-badges')).toHaveCount(0);
    expect(await dbAll(page, 'badges')).toEqual([]);
  });
});

test.describe('Plate master from a 225 lb barbell set', () => {
  test.use({ reducedMotion: 'reduce' });

  test('shows on the finish screen once; a reload shows the same one; a heavier workout later does not earn it again', async ({ page }) => {
    test.skip(test.info().project.name === '320 floor', 'phones only');
    const errs = watchErrors(page);
    const gymId = await opened(page);
    const saved = await seedSquats(page, gymId, 'w53-plates', [135, 185, 225], 2);
    await page.goto('./#/workout/w53-plates/done');
    await expect(page.getByTestId('finish-screen')).toHaveAttribute('data-phase', 'end');
    const plate = page.locator('[data-testid="finish-badge"][data-badge-id="plate-master"]');
    await expect(plate).toHaveCount(1);
    await expect(plate).toHaveAttribute('aria-label', 'Plate master');
    await expect(plate.locator('img')).toHaveAttribute('src', /badges\/badge-plate-master\.png$/);
    await plate.scrollIntoViewIfNeeded();
    await shot(page, 'finish-plate-master');
    expect(await stored(page, 'plate-master')).toEqual([{ id: 'plate-master', earnedAt: saved, sessionId: 'w53-plates' }]);

    await page.reload();
    await expect(page.getByTestId('finish-screen')).toHaveAttribute('data-phase', 'end');
    await expect(page.locator('[data-testid="finish-badge"][data-badge-id="plate-master"]')).toHaveCount(1);
    expect(await stored(page, 'plate-master')).toHaveLength(1);

    await seedSquats(page, gymId, 'w53-heavier', [245], 1);
    await page.goto('./#/workout/w53-heavier/done');
    await expect(page.getByTestId('finish-screen')).toHaveAttribute('data-phase', 'end');
    await expect(page.locator('[data-testid="finish-badge"][data-badge-id="plate-master"]')).toHaveCount(0);
    expect(await stored(page, 'plate-master')).toEqual([{ id: 'plate-master', earnedAt: saved, sessionId: 'w53-plates' }]);
    expect(errs).toEqual([]);
  });

  test('224.9 lb is not two plates: no Plate master', async ({ page }) => {
    test.skip(test.info().project.name !== 'iPhone 15', 'one phone');
    const gymId = await opened(page);
    await seedSquats(page, gymId, 'w53-short', [224.9]);
    await page.goto('./#/workout/w53-short/done');
    await expect(page.getByTestId('finish-screen')).toHaveAttribute('data-phase', 'end');
    await expect(page.locator('[data-testid="finish-badge"][data-badge-id="plate-master"]')).toHaveCount(0);
    expect(await stored(page, 'plate-master')).toEqual([]);
  });
});

test.describe('Reduce Motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the run summary badge is there at once, never played', async ({ page }) => {
    test.skip(test.info().project.name === '320 floor', 'phones only');
    await stubTiles(page);
    await opened(page);
    await page.addInitScript(() => {
      const w = window as unknown as { __phases: string[] };
      w.__phases = [];
      new MutationObserver(() => {
        const el = document.querySelector('[data-testid="summary-badges"]');
        const p = el?.getAttribute('data-phase');
        if (p && w.__phases[w.__phases.length - 1] !== p) w.__phases.push(p);
      }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-phase'] });
    });
    const run = await seedRun(page, 'r53-reduce', 10_000);
    await openSummary(page, run.id);
    const section = page.getByTestId('summary-badges');
    await expect(section).toHaveAttribute('data-phase', 'end', { timeout: 15_000 });
    await expect(section.getByTestId('finish-badge')).toHaveCount(2);
    await expect(section.getByTestId('finish-badge').nth(1)).toHaveAttribute('data-badge-id', '10k');
    expect(await page.evaluate(() => (window as unknown as { __phases: string[] }).__phases)).not.toContain('play');
    // Dec 17: SPEC 17.2 allows one short fade under Reduce Motion (useSequence fades the section in over DUR.fast).
    // Reading the animations inside that fade failed about 1 run in 3. Anything still running must be that
    // opacity-only fade; once it has finished, nothing runs.
    const running = await section.evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running')
      .map((a) => (a.effect as KeyframeEffect).getKeyframes().flatMap((k) => Object.keys(k).filter((p) => !['offset', 'easing', 'composite', 'computedOffset'].includes(p)))));
    expect(running.flat().every((p) => p === 'opacity')).toBe(true);
    await section.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));
    expect(await section.evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length)).toBe(0);
    await section.scrollIntoViewIfNeeded();
    await shot(page, 'run-summary-reduce');
  });
});
