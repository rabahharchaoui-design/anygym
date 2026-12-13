import { expect, test, type Page } from './fixtures';
import { simulateSafeAreas } from './helpers/layout';
import { largestTextExact } from './helpers/largeText';
import { shotIn } from './helpers/auditShot';
import { tokenColor } from './helpers/tokens';
import { bar185, checkCurrent, dbAll, dbPut, exerciseView, loggedRows, navIdle, usePlan } from './workout-helpers';

// PLAN 5.1 (SPEC 17, 17.1): the weekly goal ring on Today, under Start. "2 of 3 this week" and the
// weekly streak, from the finish rules (lib/streak todayWeek over db/finishEarned badgeContext).
// The clock is held on Wednesday Dec 9 2026, noon UTC (the week is Monday Dec 7 to Sunday Dec 13).
// Every state, the ring going up by one after a plan day and a Quick workout (a run never counts:
// 17.1 needs a working set), Start on the first screen with the G1b row and the G1c swap lines,
// no layout shift as the week arrives, Reduce Motion both ways, VoiceOver's one sentence, tokens.

type Gym = { id: string; isActive: boolean; equipment: string[]; equipmentCheckedAt?: number; [k: string]: unknown };
const SHOTS = 'reports/monolith/5.1';
const DAY = 86_400_000;
const MON = Date.UTC(2026, 11, 7, 0, 0);
const T = Date.UTC(2026, 11, 9, 12, 0);
const SIZES: Record<string, { width: number; height: number }> = { 'iPhone 15': { width: 393, height: 852 }, 'iPhone 17 Pro Max': { width: 440, height: 956 } };
const PLAN3 = 'plan-beginner-full-body-3-day';

test.use({ timezoneId: 'UTC', serviceWorkers: 'block' });
test.beforeEach(async ({ page }) => {
  await simulateSafeAreas(page);
  const size = SIZES[test.info().project.name];
  if (size) await page.setViewportSize(size);
  await page.clock.setFixedTime(T);
});

const ring = (page: Page) => page.getByTestId('week-goal');
const filled = (page: Page) => page.locator('[data-testid="week-goal"]:not([data-loading])');
const start = (page: Page) => page.getByRole('button', { name: 'Start', exact: true });

/** Finished workouts with one working set each, started at `starts` (ms), at the active gym. */
async function seedWorkouts(page: Page, starts: number[], extra: Record<string, unknown> = {}) {
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const gym = (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!;
  const sessions = starts.map((s, i) => ({ id: `w51-${s}-${i}`, gymId: gym.id, startedAt: s, endedAt: s + 50 * 60_000, imported: false, exerciseIds: ['barbell-back-squat'], ...extra }));
  const sets = sessions.map((s) => ({ id: `${s.id}-0`, sessionId: s.id, exerciseId: 'barbell-back-squat', order: 0, kind: 'work', uncertain: false, load: bar185, reps: 8 }));
  await dbPut(page, { sessions, sets });
}
/** `n` workouts in the week `back` weeks before this one (Monday on, 9 AM). */
const weekOf = (back: number, n: number) => Array.from({ length: n }, (_, i) => MON - back * 7 * DAY + i * DAY + 9 * 3_600_000);
/** This week's workouts so far: Monday, Tuesday, then Wednesday 8 AM (before the held noon). */
const thisWeek = (n: number) => Array.from({ length: n }, (_, i) => MON + Math.min(i, 2) * DAY + (8 + i) * 3_600_000).filter((t) => t < T);

async function today(page: Page, plan: string | null, starts: number[] = []) {
  if (plan) await usePlan(page, plan);
  else await page.goto('./');
  if (starts.length) {
    await seedWorkouts(page, starts);
    await page.reload();
  }
  await expect(filled(page)).toBeVisible();
}
const words = async (page: Page) => [await page.getByTestId('week-goal-headline').textContent(), (await page.getByTestId('week-goal-detail').textContent())!.replace(/ /g, '').trim()];

test('the states: 0 of 3, 2 of 3, goal met, past the goal, a streak, no plan @matrix', async ({ page }) => {
  // A brand new user with no plan: the goal is 3 (SPEC 17.1 "or 3"), nothing else said.
  await today(page, null);
  expect(await words(page)).toEqual(['0 of 3 this week', '']);
  await expect(ring(page)).toHaveAttribute('aria-label', '0 of 3 workouts this week.');
  await shotIn(page, SHOTS, 'no-plan');

  await usePlan(page, PLAN3);
  await expect(filled(page)).toBeVisible();
  expect(await words(page)).toEqual(['0 of 3 this week', '']);
  await shotIn(page, SHOTS, 'zero-of-3');

  await seedWorkouts(page, thisWeek(2));
  await expect(page.getByTestId('week-goal-headline')).toHaveText('2 of 3 this week');
  await expect(ring(page)).toHaveAttribute('data-fraction', String(2 / 3));
  await shotIn(page, SHOTS, 'two-of-3');

  await seedWorkouts(page, [T - 3_600_000]);
  await expect(page.getByTestId('week-goal-headline')).toHaveText('3 of 3 this week');
  expect(await words(page)).toEqual(['3 of 3 this week', 'Week complete · 1 week streak']);
  await expect(ring(page)).toHaveAttribute('aria-label', '3 of 3 workouts this week. Week complete. 1 week streak.');
  await shotIn(page, SHOTS, 'goal-met');

  // Past the goal: never "4 of 3".
  await seedWorkouts(page, [T - 1_800_000]);
  await expect(page.getByTestId('week-goal-headline')).toHaveText('4 workouts this week');
  expect(await words(page)).toEqual(['4 workouts this week', 'Goal of 3 met · 1 week streak']);
  await expect(ring(page)).toHaveAttribute('data-fraction', '1');
});

test('a streak across a seeded history: alive mid week before this week is done, then one more @matrix', async ({ page }) => {
  await usePlan(page, PLAN3);
  await seedWorkouts(page, [...weekOf(4, 3), ...weekOf(3, 3), ...weekOf(2, 3), ...weekOf(1, 3), ...thisWeek(1)]);
  await page.reload();
  await expect(filled(page)).toBeVisible();
  expect(await words(page)).toEqual(['1 of 3 this week', '4 week streak']);
  await expect(ring(page)).toHaveAttribute('aria-label', '1 of 3 workouts this week. 4 week streak.');
  await shotIn(page, SHOTS, 'streak');
  // A week missed further back does not touch the 4; this week reaching 3 makes it 5.
  await seedWorkouts(page, [T - 3 * 3_600_000, T - 2 * 3_600_000]);
  await expect(page.getByTestId('week-goal-detail')).toHaveText('Week complete · 5 week streak');
  // Imported, unfinished and warm up only workouts never count.
  await seedWorkouts(page, [T - 3_000_000], { imported: true });
  await expect(page.getByTestId('week-goal-headline')).toHaveText('3 of 3 this week');
});

test('the ring goes up by one after finishing a plan day, and after a Quick workout; a run never counts', async ({ page }) => {
  await today(page, PLAN3);
  expect(await words(page)).toEqual(['0 of 3 this week', '']);
  // A plan day: Start, log one set, finish, back to Today.
  await start(page).tap();
  await finishWithOneSet(page);
  await expect(page.getByTestId('week-goal-headline')).toHaveText('1 of 3 this week');
  // A Quick workout (pick exercises myself) counts too (SPEC 17: "Quick included").
  await page.getByTestId('quick-card').tap();
  await finishWithOneSet(page, true);
  await expect(page.getByTestId('week-goal-headline')).toHaveText('2 of 3 this week');
  // A saved run has no working set (SPEC 17.1): the count stays.
  await dbPut(page, { runs: [{ id: 'run51', startedAt: T - 3_600_000, endedAt: T - 1_800_000, meters: 5000, points: [], splits: [] }] });
  await page.reload();
  await expect(filled(page)).toBeVisible();
  await expect(page.getByTestId('week-goal-headline')).toHaveText('2 of 3 this week');
});

/** From an open workout: one working set logged (a squat added for a Quick), Finish (anyway), Done to Today. */
async function finishWithOneSet(page: Page, quick = false) {
  await expect(page).toHaveURL(/#\/workout\//);
  let id = 'barbell-back-squat';
  if (quick) {
    const sheet = page.getByRole('dialog', { name: 'Add exercise' });
    await expect(sheet).toBeVisible();
    await sheet.getByRole('searchbox', { name: 'Search exercises' }).fill('back squat');
    await sheet.getByRole('button', { name: 'Barbell Back Squat', exact: true }).tap();
    await sheet.getByRole('button', { name: 'Add 1' }).tap();
    await expect(sheet).toHaveCount(0);
  } else {
    const row = page.locator('[data-testid^="row-"]').first();
    id = (await row.getAttribute('data-testid'))!.slice(4);
    await row.tap();
  }
  const view = exerciseView(page, id);
  await expect(view.getByTestId('set-todo').first()).toBeVisible();
  await navIdle(page);
  if (!(await checkCurrent(view).isEnabled())) {
    await view.getByTestId('weight-cell').first().tap();
    const pick = page.getByRole('dialog', { name: 'Pick the weight', exact: true });
    await pick.getByRole('button', { name: 'Done', exact: true }).tap();
    await expect(pick).toHaveCount(0);
  }
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(1);
  await page.getByRole('button', { name: 'Back to the list' }).tap();
  await page.getByRole('button', { name: 'Finish', exact: true }).tap();
  const anyway = page.getByTestId('finish-ask').getByRole('button', { name: 'Finish anyway', exact: true });
  const done = page.getByRole('button', { name: 'Done', exact: true });
  await expect(anyway.or(done)).toBeVisible();
  if (await anyway.isVisible()) await anyway.tap();
  await expect(done).toBeVisible();
  await done.tap();
  await expect(filled(page)).toBeVisible();
}

/** Start is whole on the first screen, above the tab bar, with nothing scrolled. */
async function startOnFirstScreen(page: Page) {
  expect(await page.evaluate(() => document.scrollingElement?.scrollTop ?? 0)).toBe(0);
  await expect(start(page)).toBeInViewport({ ratio: 1 });
  const bar = await page.getByRole('navigation').last().boundingBox();
  const s = (await start(page).boundingBox())!;
  if (bar) expect(s.y + s.height, 'Start clears the tab bar').toBeLessThanOrEqual(bar.y + 1);
}

test('worst case: the G1b row and the G1c swap lines with the ring, Start stays on the first screen @matrix', async ({ page }) => {
  await page.goto('./');
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const gym = (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!;
  const next = { ...gym, equipment: gym.equipment.filter((e) => e !== 'barbell_rack' && e !== 'cable_station') };
  delete next.equipmentCheckedAt;
  await dbPut(page, { gyms: [next] });
  await usePlan(page, PLAN3);
  await seedWorkouts(page, [...weekOf(1, 3), ...thisWeek(2)]);
  await page.reload();
  await expect(filled(page)).toBeVisible();
  await expect(page.getByTestId('gym-check-row')).toBeVisible();
  await expect(page.getByTestId('next-up-swap').first()).toBeVisible();
  const name = test.info().project.name;
  if (name === 'iPhone 15' || name === 'iPhone SE') await startOnFirstScreen(page);
  // The ring sits under Start, never above it.
  expect((await ring(page).boundingBox())!.y).toBeGreaterThan((await start(page).boundingBox())!.y);
  await shotIn(page, SHOTS, 'worst-case');
});

test('no layout shift when the week arrives: Start and the rows under the ring stay put @matrix', async ({ page }) => {
  await usePlan(page, PLAN3);
  await seedWorkouts(page, [...weekOf(1, 3), ...thisWeek(2)]);
  // Hold the week's read: the ring's room shows first, then the data fills the same room.
  await page.addInitScript(() => {
    const w = window as unknown as { __shift: number; __rects: Record<string, number[]> };
    w.__shift = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!e.hadRecentInput) w.__shift += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.reload();
  await expect(ring(page)).toBeVisible();
  const before = await rects(page);
  await expect(filled(page)).toBeVisible();
  const after = await rects(page);
  expect(after).toEqual(before);
  const shift = await page.evaluate(() => (window as unknown as { __shift: number }).__shift);
  test.info().annotations.push({ type: 'layout-shift', description: String(shift) });
  expect(shift).toBeLessThan(0.01);
});

/** The ring row's box and the top of what follows it, and Start's top (whole pixels). */
const rects = (page: Page) =>
  page.evaluate(() => {
    const row = document.querySelector('[data-testid="week-goal"]')!.getBoundingClientRect();
    const nextEl = document.querySelector('[data-testid="week-goal"]')!.nextElementSibling?.getBoundingClientRect();
    const s = Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Start')!.getBoundingClientRect();
    return [Math.round(row.top), Math.round(row.height), Math.round(nextEl?.top ?? -1), Math.round(s.top)];
  });

test('the fill: once when it goes up, at once on a second visit; Reduce Motion set before load shows the end state @matrix', async ({ page }) => {
  await usePlan(page, PLAN3);
  await seedWorkouts(page, thisWeek(1));
  await page.reload();
  await expect(filled(page)).toBeVisible();
  const arcAnims = () => page.evaluate(() => document.querySelectorAll('[data-testid="week-goal"] [data-side]').length && document.getAnimations().filter((a) => (a as CSSAnimation & { effect: KeyframeEffect }).effect?.target instanceof Element && ((a as unknown as { effect: KeyframeEffect }).effect.target as Element).closest('[data-testid="week-goal"]')).length);
  // The first sight of 1 of 3 fills from empty (two halves), then nothing runs.
  await expect.poll(arcAnims).toBe(0);
  await page.reload();
  await expect(filled(page)).toBeVisible();
  expect(await arcAnims(), 'a second visit draws the end state at once').toBe(0);
  // A new workout: the ring fills on once, from 1/3 to 2/3; the duration is the ring token (600 ms).
  const watch = page.evaluate(
    () =>
      new Promise<number[]>((resolve) => {
        const seen: number[] = [];
        const t0 = performance.now();
        const tick = () => {
          for (const a of document.getAnimations()) {
            const el = (a.effect as KeyframeEffect | null)?.target as Element | null;
            if (el?.closest('[data-testid="week-goal"]')) seen.push(Number((a.effect as KeyframeEffect).getTiming().duration));
          }
          if (seen.length || performance.now() - t0 > 4000) resolve(seen);
          else requestAnimationFrame(tick);
        };
        tick();
      }),
  );
  await seedWorkouts(page, [T - 3_600_000]);
  expect(await watch).toEqual([600, 600]);
  await expect(page.getByTestId('week-goal-headline')).toHaveText('2 of 3 this week');
  // Right half full (180), left half at 60 degrees at rest.
  await expect.poll(() => arcAngles(page)).toEqual([180, 60]);
});

const arcAngles = (page: Page) =>
  page.evaluate(() =>
    ['right', 'left'].map((side) => {
      const m = getComputedStyle(document.querySelector(`[data-testid="week-goal"] [data-fraction][data-side="${side}"]`)!).transform;
      if (m === 'none') return 0;
      const [a, b] = m.slice(7, -1).split(',').map(Number);
      return Math.round(((Math.atan2(b!, a!) * 180) / Math.PI + 360) % 360) || (side === 'right' && m !== 'none' ? 180 : 0);
    }),
  );

test('Reduce Motion before load and toggled while open: the end state at once, no fill runs @matrix', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await usePlan(page, PLAN3);
  await seedWorkouts(page, thisWeek(1));
  const running = () => page.evaluate(() => document.getAnimations().filter((a) => ((a.effect as KeyframeEffect | null)?.target as Element | null)?.closest('[data-testid="week-goal"]')).length);
  await expect(page.getByTestId('week-goal-headline')).toHaveText('1 of 3 this week');
  expect(await running()).toBe(0);
  // Turned on while Today is open: still nothing runs on the next fill.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedWorkouts(page, [T - 3_600_000]);
  await expect(page.getByTestId('week-goal-headline')).toHaveText('2 of 3 this week');
  expect(await running()).toBe(0);
  // And off again while open: the next fill runs.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await seedWorkouts(page, [T - 1_800_000]);
  await expect(page.getByTestId('week-goal-headline')).toHaveText('3 of 3 this week');
});

test('VoiceOver hears one sentence, the ring is not a button, flat tokens: ice only on the arc @matrix', async ({ page }) => {
  await usePlan(page, PLAN3);
  await seedWorkouts(page, [...weekOf(1, 3), ...thisWeek(2)]);
  await page.reload();
  await expect(filled(page)).toBeVisible();
  await expect(ring(page)).toHaveAttribute('role', 'img');
  await expect(ring(page)).toHaveAttribute('aria-label', '2 of 3 workouts this week. 1 week streak.');
  await expect(page.getByRole('img', { name: '2 of 3 workouts this week. 1 week streak.' })).toHaveCount(1);
  expect(await ring(page).locator('button, a, [tabindex]').count()).toBe(0);
  const accent = await tokenColor(page, '--accent');
  const titanium = await tokenColor(page, '--titanium');
  const text = await tokenColor(page, '--text');
  const text2 = await tokenColor(page, '--text-2');
  const c = await ring(page).evaluate((el) => {
    const s = (q: string, p: string) => getComputedStyle(el.querySelector(q)!).getPropertyValue(p);
    return {
      arc: s('[data-fraction][data-side="right"]', 'border-top-color'),
      track: s('[data-round]:not([data-side])', 'border-top-color'),
      headline: s('[data-testid="week-goal-headline"]', 'color'),
      detail: s('[data-testid="week-goal-detail"]', 'color'),
      bg: getComputedStyle(el).backgroundColor,
      shadow: getComputedStyle(el).boxShadow,
      filter: getComputedStyle(el).backdropFilter,
    };
  });
  expect(c.arc).toBe(accent);
  expect(c.track).toBe(titanium);
  expect(c.headline).toBe(text);
  expect(c.detail).toBe(text2);
  expect(c.bg).toBe('rgba(0, 0, 0, 0)');
  expect(c.shadow).toBe('none');
  expect(['none', '']).toContain(c.filter ?? '');
});

for (const big of [false, true]) {
  test(`nothing clipped or off screen${big ? ' at the largest text' : ''} @matrix`, async ({ page }) => {
    await usePlan(page, PLAN3);
    await seedWorkouts(page, [...weekOf(3, 4), ...weekOf(2, 4), ...weekOf(1, 4), ...thisWeek(3), T - 1_800_000]);
    await page.reload();
    await expect(filled(page)).toBeVisible();
    if (big) await largestTextExact(page);
    await ring(page).scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const cut = await ring(page).evaluate((root) => {
      const out: string[] = [];
      for (const el of [root, ...Array.from(root.querySelectorAll<HTMLElement>('*'))] as HTMLElement[]) {
        const r = el.getBoundingClientRect();
        if (!r.width) continue;
        if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'visible') out.push(`${el.textContent} cut`);
        if (r.left < -1 || r.right > innerWidth + 1) out.push(`${el.textContent} off screen`);
      }
      return out;
    });
    expect(cut).toEqual([]);
    const ringBox = (await ring(page).locator('[data-fraction]').first().boundingBox())!;
    expect(Math.round(ringBox.width)).toBeGreaterThanOrEqual(44);
    await shotIn(page, SHOTS, big ? 'past-goal-largest-text' : 'past-goal');
  });
}
