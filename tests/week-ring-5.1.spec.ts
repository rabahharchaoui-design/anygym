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

/**
 * Finished workouts with one working set each, started at `starts` (ms), at the active gym, then a
 * reload: a raw IndexedDB write is not seen by Dexie's live queries (the app's own saves are).
 */
async function seedWorkouts(page: Page, starts: number[], extra: Record<string, unknown> = {}) {
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const gym = (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!;
  const sessions = starts.map((s, i) => ({ id: `w51-${s}-${i}`, gymId: gym.id, startedAt: s, endedAt: s + 50 * 60_000, imported: false, exerciseIds: ['barbell-back-squat'], ...extra }));
  const sets = sessions.map((s) => ({ id: `${s.id}-0`, sessionId: s.id, exerciseId: 'barbell-back-squat', order: 0, kind: 'work', uncertain: false, load: bar185, reps: 8 }));
  await dbPut(page, { sessions, sets });
  await page.reload();
  await expect(filled(page)).toBeVisible();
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
  // The five day split (goal 5): Day 1 starts with the barbell back squat.
  await today(page, 'plan-five-day-split');
  expect(await words(page)).toEqual(['0 of 5 this week', '']);
  // A plan day: Start, log one set, finish, back to Today.
  await start(page).tap();
  await finishWithOneSet(page);
  await expect(page.getByTestId('week-goal-headline')).toHaveText('1 of 5 this week');
  // A Quick workout (pick exercises myself) counts too (SPEC 17: "Quick included").
  await page.getByTestId('quick-card').tap();
  await finishWithOneSet(page, true);
  await expect(page.getByTestId('week-goal-headline')).toHaveText('2 of 5 this week');
  // A saved run has no working set (SPEC 17.1): the count stays.
  await dbPut(page, { runs: [{ id: 'run51', startedAt: T - 3_600_000, endedAt: T - 1_800_000, meters: 5000, points: [], splits: [] }] });
  await page.reload();
  await expect(filled(page)).toBeVisible();
  await expect(page.getByTestId('week-goal-headline')).toHaveText('2 of 5 this week');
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
    await page.getByTestId(`row-${id}`).tap();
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

/** The worst case: an unconfirmed gym without a rack or a cable (the G1b row, swaps), a streak. */
async function worstCase(page: Page) {
  await page.goto('./');
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const gym = (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!;
  const next = { ...gym, equipment: gym.equipment.filter((e) => e !== 'barbell_rack' && e !== 'cable_station') };
  delete next.equipmentCheckedAt;
  await dbPut(page, { gyms: [next] });
  await usePlan(page, PLAN3);
  await seedWorkouts(page, [...weekOf(1, 3), ...thisWeek(2)]);
  await expect(page.getByTestId('gym-check-row')).toBeVisible();
  await expect(page.getByTestId('next-up-swap').first()).toBeVisible();
}

test('worst case: the G1b row and the G1c swap lines with the ring, Start stays on the first screen @matrix', async ({ page }) => {
  await worstCase(page);
  // Dec 14: one swap line, then "and N more" (the full list is Preview's).
  await expect(page.getByTestId('next-up-swap')).toHaveCount(1);
  await expect(page.getByTestId('next-up-swaps-more')).toHaveText(/^and \d+ more$/);
  await shotIn(page, SHOTS, 'worst-case');
  // Start's whole box (the word and its underline) above the tab bar, nothing scrolled, on the SE,
  // 393 x 852 and the Pro Max (orchestrator, Dec 14). The 320 floor (568 tall) is reported, not held:
  // its underline sits 14 pt under the tab bar with the gym row and a swap (the decision covers the SE).
  if (test.info().project.name === '320 floor') {
    const s = (await start(page).boundingBox())!;
    const bar = (await page.getByRole('navigation').last().boundingBox())!;
    console.log(`worst-case 320 floor start bottom ${Math.round(s.y + s.height)} tab bar ${Math.round(bar.y)}`);
    await expect(start(page)).toBeInViewport();
  } else await startOnFirstScreen(page);
  expect((await ring(page).boundingBox())!.y).toBeGreaterThan((await start(page).boundingBox())!.y);
  const top = (await start(page).boundingBox())!.y;
  await ring(page).evaluate((el) => ((el as HTMLElement).style.display = 'none'));
  expect((await start(page).boundingBox())!.y).toBe(top);
});

test('worst case at the largest text: where Start lands (reported, may need a scroll as M19d noted) @matrix', async ({ page }) => {
  await worstCase(page);
  await largestTextExact(page);
  const s = (await start(page).boundingBox())!;
  const bar = (await page.getByRole('navigation').last().boundingBox())!;
  const gap = Math.round(bar.y - (s.y + s.height));
  console.log(`largest-text ${test.info().project.name} start bottom ${Math.round(s.y + s.height)} tab bar ${Math.round(bar.y)} gap ${gap}`);
  test.info().annotations.push({ type: 'largest-text-gap', description: String(gap) });
  await shotIn(page, SHOTS, 'worst-case-largest-text');
  // Reachable by a scroll at worst: the page scrolls it fully above the tab bar.
  await start(page).evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior }));
  const t = (await start(page).boundingBox())!;
  expect(t.y + t.height).toBeLessThanOrEqual((await page.getByRole('navigation').last().boundingBox())!.y + 1);
});

test('iPhone SE and 393 x 852: the ring with the G1b row, Start whole on the first screen @matrix', async ({ page }) => {
  await page.goto('./');
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const gym = (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!;
  const next = { ...gym };
  delete next.equipmentCheckedAt;
  await dbPut(page, { gyms: [next] });
  await usePlan(page, PLAN3);
  await seedWorkouts(page, [...weekOf(1, 3), ...thisWeek(2)]);
  await expect(page.getByTestId('gym-check-row')).toBeVisible();
  const name = test.info().project.name;
  if (name === 'iPhone 15' || name === 'iPhone SE') await startOnFirstScreen(page);
  await shotIn(page, SHOTS, 'g1b-row');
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
  console.log(`layout-shift ${test.info().project.name} ${shift} rects ${JSON.stringify([before, after])}`);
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

/** Every fill animation started on the ring's arcs since this page loaded: their durations. */
const recordFills = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { __fills: number[] };
    w.__fills = [];
    const orig = Element.prototype.animate;
    Element.prototype.animate = function (this: Element, k: Keyframe[] | PropertyIndexedKeyframes | null, o?: number | KeyframeAnimationOptions) {
      const run = orig.call(this, k, o);
      if (this.closest('[data-testid="week-goal"]')) w.__fills.push(typeof o === 'number' ? o : Number(o?.duration));
      return run;
    };
  });
const fills = (page: Page) => page.evaluate(() => (window as unknown as { __fills: number[] }).__fills);
const running = (page: Page) => page.evaluate(() => document.getAnimations().filter((a) => ((a.effect as KeyframeEffect | null)?.target as Element | null)?.closest('[data-testid="week-goal"]')).length);
/** Each half's resting angle in whole degrees (right first). */
const arcAngles = (page: Page) =>
  page.evaluate(() =>
    ['right', 'left'].map((side) => {
      const m = getComputedStyle(document.querySelector(`[data-testid="week-goal"] [data-fraction][data-side="${side}"]`)!).transform;
      if (m === 'none') return 0;
      const [a, b] = m.slice(7, -1).split(',').map(Number);
      return Math.round(((Math.atan2(b!, a!) * 180) / Math.PI + 360) % 360);
    }),
  );

test('the fill: once when it goes up (the 600 ms ring token), at once on a second visit, never looping @matrix', async ({ page }) => {
  await recordFills(page);
  await usePlan(page, PLAN3);
  // Never shown before: 1 of 3 fills from empty, the two halves once.
  await seedWorkouts(page, thisWeek(1));
  await expect.poll(() => fills(page)).toEqual([600, 600]);
  await expect.poll(() => running(page)).toBe(0);
  await expect.poll(() => arcAngles(page)).toEqual([120, 0]);
  // A second visit: the end state at once.
  await page.reload();
  await expect(filled(page)).toBeVisible();
  await page.waitForTimeout(700);
  expect(await fills(page)).toEqual([]);
  // One more workout: from 1/3 on to 2/3, once.
  await seedWorkouts(page, [T - 3_600_000]);
  await expect(page.getByTestId('week-goal-headline')).toHaveText('2 of 3 this week');
  await expect.poll(() => fills(page)).toEqual([600, 600]);
  await expect.poll(() => running(page)).toBe(0);
  expect(await arcAngles(page)).toEqual([180, 60]);
});

test('Reduce Motion set before load: no fill; turned on mid fill: the end state at once, never replayed @matrix', async ({ page }) => {
  await recordFills(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await usePlan(page, PLAN3);
  await seedWorkouts(page, thisWeek(1));
  await page.waitForTimeout(700);
  expect(await fills(page)).toEqual([]);
  expect(await arcAngles(page)).toEqual([120, 0]);
  // Off, then a new workout: the fill starts; Reduce Motion turned on while it runs ends it at once.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await seedWorkouts(page, [T - 3_600_000]);
  await expect.poll(() => fills(page), { intervals: [20] }).toEqual([600, 600]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => running(page), { intervals: [20], timeout: 300 }).toBe(0);
  expect(await arcAngles(page)).toEqual([180, 60]);
  // Turned off again while open: the fill is not played a second time.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForTimeout(300);
  expect(await fills(page)).toEqual([600, 600]);
  expect(await running(page)).toBe(0);
});

test('VoiceOver hears one sentence, the ring is not a button, flat tokens: ice only on the arc @matrix', async ({ page }) => {
  await usePlan(page, PLAN3);
  await seedWorkouts(page, [...weekOf(1, 3), ...thisWeek(2)]);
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
