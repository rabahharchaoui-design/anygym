// PLAN 5.2 (SPEC 17): XP and levels. The end of workout XP moment on the finish screen (after the
// stats, under the week ring: the gain counting up, the level and its bar, what earned what), the
// level up as the BIG moment once and never again (a second visit, a reload, Reduce Motion, a backup
// restored on this phone), the You line, and Undo of Finish taking the XP back. Every number is
// checked against lib/xp for the seeded history (tests/helpers/xp.ts). Shots: reports/monolith/5.2/.
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from './fixtures';
import { shot } from './helpers/auditShot';
import { largestTextExact } from './helpers/largeText';
import { expectedFinish, expectedYou, type SeedWorkout } from './helpers/xp';

const SHOTS = 'reports/monolith/5.2';
process.env.AUDIT_STATUS ??= '/tmp/s52-shots.md';
const MIN = 60_000;
const DAY = 86_400_000;
const SQUAT = 'barbell-back-squat';
const bar = (total: number) => ({ kind: 'barbell', unit: 'lb', total, barWeight: 45, perSide: [] });
// Some tests run only in the named projects; the skip's reason names them.
const onlyIn = (...projects: string[]) => test.skip(!projects.includes(test.info().project.name), `runs in ${projects.join(', ')}`);
const device = (page: Page) => ({ 393: 'iPhone-15-Pro', 440: 'iPhone-17-Pro-Max', 375: 'iPhone-SE', 320: '320-floor' })[page.viewportSize()!.width] ?? `${page.viewportSize()!.width}`;

const noon = (daysAgo: number) => {
  const d = new Date(Date.now() - daysAgo * DAY);
  d.setHours(12, 0, 0, 0);
  return d.getTime();
};

type Rec = Record<string, unknown[]>;
const idb = (page: Page, run: { put?: Rec; clear?: string[] }) =>
  page.evaluate(
    ({ put, clear }) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('anygym');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const names = [...new Set([...Object.keys(put ?? {}), ...(clear ?? [])])];
          const tx = req.result.transaction(names, 'readwrite');
          for (const n of clear ?? []) tx.objectStore(n).clear();
          for (const n of Object.keys(put ?? {})) for (const r of put![n]!) tx.objectStore(n).put(r);
          tx.oncomplete = () => {
            req.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    run,
  );

const activeGymId = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string | null>((resolve) => {
        const req = indexedDB.open('anygym');
        req.onsuccess = () => {
          const q = req.result.transaction('gyms', 'readonly').objectStore('gyms').getAll();
          q.onsuccess = () => {
            req.result.close();
            resolve(((q.result as Array<{ id: string; isActive?: boolean }>).find((g) => g.isActive)?.id) ?? null);
          };
          q.onerror = () => resolve(null);
        };
        req.onerror = () => resolve(null);
      }),
  );

/**
 * normal: two earlier workouts and this one, 5 sets each at the same weight (no record): level 2 before and after.
 * levelup: one earlier workout of 1 set, then this one of 3 sets: it reaches level 2.
 */
const SCENES: Record<'normal' | 'levelup', { open: string; ws: SeedWorkout[] }> = {
  normal: {
    open: 'xp-c',
    ws: [
      { id: 'xp-a', startedAt: noon(5), endedAt: noon(5) + 48 * MIN, workSets: 5 },
      { id: 'xp-b', startedAt: noon(3), endedAt: noon(3) + 48 * MIN, workSets: 5 },
      { id: 'xp-c', startedAt: noon(1), endedAt: noon(1) + 48 * MIN, workSets: 5 },
    ],
  },
  levelup: {
    open: 'xp-up',
    ws: [
      { id: 'xp-one', startedAt: noon(3), endedAt: noon(3) + 30 * MIN, workSets: 1 },
      { id: 'xp-up', startedAt: noon(1), endedAt: noon(1) + 40 * MIN, workSets: 3 },
    ],
  },
};

async function seed(page: Page, kind: keyof typeof SCENES) {
  await page.goto('./');
  await expect.poll(() => activeGymId(page)).not.toBeNull();
  const gymId = (await activeGymId(page))!;
  const scene = SCENES[kind];
  const sessions = scene.ws.map((w) => ({ id: w.id, gymId, startedAt: w.startedAt, endedAt: w.endedAt, imported: false, exerciseIds: [SQUAT] }));
  const sets = scene.ws.flatMap((w) => Array.from({ length: w.workSets }, (_, i) => ({ id: `${w.id}-${i}`, sessionId: w.id, exerciseId: SQUAT, order: i, kind: 'work', uncertain: false, reps: 5, load: bar(135) })));
  await idb(page, { put: { sessions, sets } });
  // Written behind the app's back: open it again so every screen (You stays mounted) reads them.
  await page.reload();
  return scene;
}

const main = (page: Page) => page.getByTestId('finish-screen');
const phase = (page: Page) => main(page).getAttribute('data-phase');
const open = async (page: Page, id: string) => {
  await page.goto(`./#/workout/${id}/done`);
  await expect(main(page)).toBeVisible();
};
const settle = async (page: Page) => {
  await expect.poll(() => phase(page), { timeout: 15_000 }).toBe('end');
  await expect.poll(() => main(page).evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length)).toBe(0);
};

async function expectXp(page: Page, want: ReturnType<typeof expectedFinish>) {
  const xp = page.getByTestId('finish-xp');
  await expect(xp).toBeVisible();
  await expect(page.getByTestId('finish-xp-gain')).toContainText(want.gain);
  await expect(page.getByTestId('finish-xp-line')).toHaveText(want.lines);
  await expect(page.getByTestId('finish-xp-level')).toContainText(want.level);
  await expect(page.getByTestId('finish-xp-next')).toHaveText(want.toNext);
  await expect(page.getByTestId('finish-xp-reached')).toHaveCount(want.levelUp ? 1 : 0);
  // After the stats and right under the week ring, before the PR rows, the streak and the badges.
  const y = async (id: string) => (await page.getByTestId(id).boundingBox())!.y;
  expect(await y('finish-xp')).toBeGreaterThan(await y('finish-total'));
  expect(await y('finish-xp')).toBeGreaterThan(await y('finish-week'));
}

/** Nothing cut or off screen in the XP section; Done in view and at least 44 pt. */
async function fits(page: Page, what: string) {
  const problems = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="finish-xp"], [data-testid^="finish-xp"] *'))) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || el.closest('[aria-hidden="true"]')) continue;
      if (r.left < -0.5 || r.right > innerWidth + 0.5) out.push(`${el.dataset.testid ?? el.tagName} off screen`);
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'visible') out.push(`${el.dataset.testid ?? el.tagName} cut`);
    }
    return out;
  });
  expect(problems, what).toEqual([]);
  const done = page.getByRole('button', { name: 'Done', exact: true });
  await expect(done).toBeInViewport();
  const box = (await done.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.width).toBeGreaterThanOrEqual(44);
}

test('the XP moment after the stats: the gain, the level and the lines are the lib\'s; nothing cut, largest text too @matrix', async ({ page }) => {
  const scene = await seed(page, 'normal');
  await open(page, scene.open);
  await settle(page);
  await expectXp(page, expectedFinish(scene.ws, scene.open));
  await page.getByTestId('finish-xp').scrollIntoViewIfNeeded();
  await fits(page, 'normal text');
  await shot(page, '5.2', 'finish-xp', 'the XP section, end state', false, SHOTS, 400, device(page));
  await largestTextExact(page);
  await page.getByTestId('finish-xp').scrollIntoViewIfNeeded();
  await fits(page, 'largest text');
  if (test.info().project.name === 'iPhone 15') await shot(page, '5.2', 'finish-xp-largest-text', 'the XP section, largest text', false, SHOTS, 400, device(page));
});

test('a level up: the BIG moment once, then never on a second visit or a reload @matrix', async ({ page }) => {
  const scene = await seed(page, 'levelup');
  const want = expectedFinish(scene.ws, scene.open);
  expect(want.levelUp).toBe(true);
  await open(page, scene.open);
  const big = page.getByTestId('celebrate-big');
  await expect(big).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('celebrate-hero')).toContainText(want.level.split(' ').slice(0, 2).join(' '));
  if (['iPhone 15', 'iPhone SE', '320 floor', 'iPhone 17 Pro Max'].includes(test.info().project.name)) await shot(page, '5.2', 'level-up-big', 'the level up, BIG tier', false, SHOTS, 500, device(page));
  await big.tap();
  await expect(big).toHaveCount(0);
  await expectXp(page, want);
  await page.getByTestId('finish-xp').scrollIntoViewIfNeeded();
  await fits(page, 'level up');
  await shot(page, '5.2', 'level-up-settled', 'the level up settled in the XP section', false, SHOTS, 400, device(page));
  // A second visit and a reload: the end state at once, no full screen.
  await page.goto('./');
  await open(page, scene.open);
  await settle(page);
  await expect(big).toHaveCount(0);
  await page.reload();
  await settle(page);
  await expect(page.getByTestId('finish-xp-reached')).toHaveCount(1);
  await expect(big).toHaveCount(0);
});

test.describe('Reduce Motion', () => {
  test.beforeEach(() => onlyIn('iPhone 15', 'iPhone SE'));
  test('on: the end state at once, the level line says it, no full screen and no count up', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const scene = await seed(page, 'levelup');
    await open(page, scene.open);
    await expect.poll(() => phase(page)).toBe('end');
    await expectXp(page, expectedFinish(scene.ws, scene.open));
    await expect(page.getByTestId('finish-xp-gain').locator('[data-count]')).toHaveCount(0);
    await page.waitForTimeout(1500);
    await expect(page.getByTestId('celebrate-big')).toHaveCount(0);
  });
  test('off: the gain counts up while the celebration plays', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const scene = await seed(page, 'normal');
    await open(page, scene.open);
    await expect.poll(() => phase(page)).toBe('play');
    await expect(page.getByTestId('finish-xp-gain').locator('[data-count]')).toHaveCount(1);
    await settle(page);
  });
});

test('the You line is the lib\'s total and level; Undo of Finish takes the workout\'s XP back @matrix', async ({ page }) => {
  const scene = await seed(page, 'normal');
  await page.goto('./#/settings');
  await expect(page.getByTestId('you-level')).toHaveText(expectedYou(scene.ws));
  await shot(page, '5.2', 'you-line', 'the You line under the name', false, SHOTS, 400, device(page));
  await open(page, scene.open);
  await page.getByRole('button', { name: 'Done', exact: true }).tap();
  const toast = page.getByRole('status').filter({ hasText: 'Workout saved' });
  await toast.getByRole('button', { name: 'Undo', exact: true }).tap();
  await expect(page).toHaveURL(new RegExp(`#/workout/${scene.open}$`));
  await page.goto('./#/settings');
  await expect(page.getByTestId('you-level')).toHaveText(expectedYou(scene.ws.filter((w) => w.id !== scene.open)));
});

test.describe('backup and restore', () => {
  test.beforeEach(() => onlyIn('iPhone 15', 'iPhone SE'));
  test('keeps the XP and level (derived) and does not celebrate the level again', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true });
      Object.defineProperty(Navigator.prototype, 'canShare', { value: undefined, configurable: true });
    });
    const scene = await seed(page, 'levelup');
    await open(page, scene.open);
    await expect(page.getByTestId('celebrate-big')).toBeVisible({ timeout: 15_000 });
    await page.getByTestId('celebrate-big').tap();
    await page.goto('./#/settings');
    const you = expectedYou(scene.ws);
    await expect(page.getByTestId('you-level')).toHaveText(you);
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup').tap()]);
    const path = await download.path();
    expect(JSON.parse(readFileSync(path, 'utf8')).tables.sessions).toHaveLength(2);
    await idb(page, { clear: ['sessions', 'sets'] });
    await page.reload();
    await expect(page.getByTestId('you-level')).toHaveText(expectedYou([]));
    await page.getByTestId('restore-file').setInputFiles(path);
    await page.getByTestId('restore-replace').tap();
    await page.getByTestId('restore-replace').tap();
    await expect(page.getByText('Restored 2 workouts')).toBeVisible();
    await expect(page.getByTestId('you-level')).toHaveText(you);
    await open(page, scene.open);
    await settle(page);
    await expect(page.getByTestId('finish-xp-reached')).toHaveCount(1);
    await expect(page.getByTestId('celebrate-big')).toHaveCount(0);
  });
});
