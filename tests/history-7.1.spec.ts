// PLAN 7.1: one exercise's History, Charts and Records (SPEC 21.1, 8.5) and the History calendar.
// Seeded squat workouts → exercise info → "History and records": the workouts as logged, the records by
// the finish screen's own rule (the same set its PR row names), three charts of N points whose tapped
// point reads the right value and date; one and zero workouts say so honestly; the calendar dots the
// right days, a tap scrolls the list to the day, the month changes (at once with Reduce Motion); the
// screens hold at the 320 floor. Shots (SHOTS_EVIDENCE=1) go to reports/monolith/7.1/.
import { allowConsoleErrors, expect, test, type Locator, type Page } from './fixtures';
import { shotIn } from './helpers/auditShot';
import { isEvidenceRun } from './helpers/evidence';
import { checkLayout, simulateSafeAreas } from './helpers/layout';
import { runRow } from './helpers/run';
import { dbAll, dbPut, watchErrors } from './workout-helpers';

test.beforeEach(({ browserName }) => test.skip(browserName !== 'webkit', 'iPhone sizes only (WebKit)'));

const SHOTS = 'reports/monolith/7.1';
const SQUAT = 'barbell-back-squat';
const DAY = 86_400_000;
const shot = async (page: Page, name: string, full = false) => {
  if (isEvidenceRun()) await shotIn(page, SHOTS, name, full);
};

/** Noon `daysAgo` days back, on the phone's clock (the test runner shares its time zone). */
const noon = (daysAgo: number, h = 12, m = 0) => {
  const d = new Date(Date.now() - daysAgo * DAY);
  d.setHours(h, m, 0, 0);
  return d.getTime();
};
const key = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/** As the chart prints a date: "Dec 8" (with the year when it is not this year). */
const short = (t: number) => {
  const d = new Date(t);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
};

async function opened(page: Page): Promise<string> {
  await simulateSafeAreas(page);
  await page.goto('./');
  await expect(page.getByTestId('tab-you')).toBeVisible();
  await expect.poll(async () => (await dbAll<{ isActive: boolean }>(page, 'gyms')).some((g) => g.isActive)).toBe(true);
  return (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!.id;
}

type S = { reps: number; total: number; kind?: 'work' | 'warmup'; uncertain?: boolean };
const bar = (total: number) => ({ kind: 'barbell', unit: 'lb', total, barWeight: 45, barId: 'olympic', perSide: [] });

/** A finished squat workout started at `start`. */
async function seedSquat(page: Page, gymId: string, id: string, start: number, sets: S[]) {
  await dbPut(page, {
    sessions: [{ id, gymId, startedAt: start, endedAt: start + 45 * 60_000, imported: false, exerciseIds: [SQUAT] }],
    sets: sets.map((s, i) => ({ id: `${id}-${i}`, sessionId: id, exerciseId: SQUAT, order: i, kind: s.kind ?? 'work', uncertain: !!s.uncertain, reps: s.reps, load: bar(s.total) })),
  });
}

async function openFromInfo(page: Page, gymId: string) {
  await dbPut(page, { sessions: [{ id: 'live-71', gymId, startedAt: Date.now(), imported: false, exerciseIds: [SQUAT] }] });
  await page.goto(`./#/workout/live-71/${SQUAT}`);
  const view = page.getByTestId(`exercise-${SQUAT}`);
  await expect(view).toBeVisible();
  await view.getByRole('button', { name: 'How to do Barbell Back Squat' }).tap();
  await page.getByTestId('exercise-info').getByTestId('info-lift-history').tap();
  await expect(page.getByTestId('lift-history')).toBeVisible();
}

/**
 * Taps a chart where its point `i` is drawn. The plot is one touch surface (the chart-scrub slider), so
 * the tap goes to the surface at the point's spot; Playwright waits until the surface takes taps
 * (the arrival guard after a screen change has gone).
 */
async function tapPoint(chart: Locator, i: number) {
  const surface = chart.getByTestId('chart-scrub');
  const s = (await surface.boundingBox())!;
  const p = (await chart.getByTestId('chart-point').nth(i).boundingBox())!;
  await surface.tap({ position: { x: p.x + p.width / 2 - s.x, y: p.y + p.height / 2 - s.y } });
}

test.describe('exercise History, Charts and Records @matrix', () => {
  test('three workouts: sessions as logged, records by the finish rule, three charts with readable points', async ({ page }) => {
    const errs = watchErrors(page);
    const gymId = await opened(page);
    const a = noon(9);
    const b = noon(6);
    const c = noon(2);
    await seedSquat(page, gymId, 's71-a', a, [{ reps: 10, total: 95, kind: 'warmup' }, { reps: 5, total: 185 }, { reps: 5, total: 185 }]);
    await seedSquat(page, gymId, 's71-b', b, [{ reps: 5, total: 195 }, { reps: 8, total: 225, uncertain: true }]);
    await seedSquat(page, gymId, 's71-c', c, [{ reps: 7, total: 185 }]);

    // The finish screen's own PR row for the last workout names the set the records list must name.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./#/workout/s71-c/done');
    await expect(page.getByTestId('finish-pr').first()).toContainText('185 lb × 7');

    await openFromInfo(page, gymId);
    await expect(page.getByRole('heading', { level: 1, name: 'Barbell Back Squat' })).toBeVisible();
    // History: newest first, the sets as logged, warm up and unsure marked.
    const sessions = page.getByTestId('lift-session');
    await expect(sessions).toHaveCount(3);
    await expect(sessions.nth(0)).toContainText('185 lb × 7');
    await expect(sessions.nth(1)).toContainText('Not sure');
    await expect(sessions.nth(2)).toContainText('Warm up');
    // Records: the unsure 225 never counts.
    await expect(page.getByTestId('lift-record-heaviest')).toContainText('195 lb × 5');
    await expect(page.getByTestId('lift-record-most-reps')).toContainText('185 lb × 7');
    // SPEC 6: no strength estimate among the records.
    await expect(page.getByTestId('lift-record-strength')).toHaveCount(0);
    await expect(page.getByTestId('lift-record-lifted')).toContainText('1,850 lb');
    await expect(page.getByTestId('lift-record-heaviest')).not.toContainText('225');
    await shot(page, 'lift-records');

    // Charts: N points each; the latest reads by default, a tapped point reads its own value and date.
    for (const m of ['best', 'strength', 'lifted']) await expect(page.getByTestId(`lift-chart-${m}`).getByTestId('chart-point')).toHaveCount(3);
    const best = page.getByTestId('lift-chart-best');
    await best.scrollIntoViewIfNeeded();
    await expect(best.getByTestId('chart-read')).toHaveText(`${short(c)} · 185 lb`);
    await tapPoint(best, 1);
    await expect(best.getByTestId('chart-read')).toHaveText(`${short(b)} · 195 lb`);
    await expect(best.getByTestId('chart-point').nth(1)).toHaveAttribute('aria-current', 'true');
    // Estimated strength: a trend only. No value axis; a tap reads the date and the real set behind it.
    const strength = page.getByTestId('lift-chart-strength');
    await expect(strength.locator('[class*="axis"]')).toHaveCount(0);
    await tapPoint(strength, 1);
    await expect(strength.getByTestId('chart-read')).toHaveText(`${short(b)} · 195 lb × 5`);
    await expect(page.getByTestId('lift-trend')).toHaveText(`Up since ${short(a)}`);
    // No estimate is rendered anywhere on the screen (SPEC 15's estimates of the seeded sets:
    // 185 × 5 = 215.83, 195 × 5 = 227.5, 185 × 7 = 228.17; whole, rounded and one decimal forms).
    const shown = await page.evaluate(() => [document.body.innerText, ...[...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label'))].join('\n'));
    expect(shown).not.toMatch(/\b(215|216|215\.8|227|228|227\.5|228\.2)(\.\d+)?\s*lb/);
    const lifted = page.getByTestId('lift-chart-lifted');
    await tapPoint(lifted, 0);
    await expect(lifted.getByTestId('chart-read')).toHaveText(`${short(a)} · 1,850 lb`);
    await shot(page, 'lift-charts');
    await checkLayout(page);

    expect(errs).toEqual([]);
  });

  test('close workouts: a tap on a dot reads that workout, a tap between two picks the nearer, a drag scrubs', async ({ page }) => {
    test.skip(!['iPhone 15', 'iPhone SE'].includes(test.info().project.name), 'iPhone 15 and SE');
    const errs = watchErrors(page);
    const gymId = await opened(page);
    // A lift done every day or two for the last two weeks, after one workout a month and a half ago (the
    // chart's time span), so neighbouring dots sit closer than a finger.
    const days = [45, 11, 9, 8, 6, 5, 3];
    const runs = days.map((d, i) => ({ id: `s71-close-${i}`, at: noon(d), total: 135 + i * 10 }));
    for (const r of runs) await seedSquat(page, gymId, r.id, r.at, [{ reps: 5, total: r.total }]);
    await openFromInfo(page, gymId);
    const best = page.getByTestId('lift-chart-best');
    await best.scrollIntoViewIfNeeded();
    const read = best.getByTestId('chart-read');
    // Raw taps at measured spots below do not wait like a locator's tap, so wait until the screen change
    // has landed: its view transition has ended (html[data-nav] gone; while it runs it holds input on
    // purpose, and under load it outlasts the 300 ms arrival guard, Dec 18) and the arrival guard is gone.
    await page.waitForFunction(() => !document.documentElement.dataset.nav && !document.querySelector('[data-testid="arrival-guard"]'));
    // And the screen's styles have applied (WebKit under load can draw a just opened screen unstyled for a
    // moment, Dec 18): the slider lies exactly over the drawing, so the dots measured below stay put.
    await best.evaluate((fig) =>
      new Promise<void>((done) => {
        const check = () => {
          const a = fig.querySelector('svg')!.getBoundingClientRect();
          const b = fig.querySelector('[data-testid="chart-scrub"]')!.getBoundingClientRect();
          if (a.width > 0 && a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height) done();
          else requestAnimationFrame(check);
        };
        check();
      }),
    );
    await expect(read).toHaveText(`${short(runs[6]!.at)} · 195 lb`);
    // Each dot's centre on the screen, from the drawing (the box stretches to the plot).
    const dots = await best.locator('svg').evaluate((svg) => {
      const r = svg.getBoundingClientRect();
      const vb = (svg as SVGSVGElement).viewBox.baseVal;
      return [...svg.querySelectorAll('line[class*="dot"]')].map((l) => ({
        x: r.left + (Number(l.getAttribute('x1')) / vb.width) * r.width,
        y: r.top + (Number(l.getAttribute('y1')) / vb.height) * r.height,
      }));
    });
    expect(dots).toHaveLength(runs.length);
    // Oldest to newest and back: every dot reads its own workout.
    for (const i of [0, 1, 2, 3, 4, 5, 6, 3, 1]) {
      await page.touchscreen.tap(dots[i]!.x, dots[i]!.y);
      await expect(read, `dot ${i}`).toHaveText(`${short(runs[i]!.at)} · ${runs[i]!.total} lb`);
    }
    // Between two dots, nearer the earlier one: the earlier one.
    await page.touchscreen.tap(dots[2]!.x + (dots[3]!.x - dots[2]!.x) * 0.3, dots[2]!.y);
    await expect(read).toHaveText(`${short(runs[2]!.at)} · ${runs[2]!.total} lb`);
    await page.touchscreen.tap(dots[2]!.x + (dots[3]!.x - dots[2]!.x) * 0.7, dots[3]!.y);
    await expect(read).toHaveText(`${short(runs[3]!.at)} · ${runs[3]!.total} lb`);
    // A drag along the plot scrubs: it reads whatever point is under the finger as it moves.
    await page.mouse.move(dots[6]!.x, dots[6]!.y);
    await page.mouse.down();
    await page.mouse.move(dots[4]!.x, dots[6]!.y, { steps: 4 });
    await expect(read).toHaveText(`${short(runs[4]!.at)} · ${runs[4]!.total} lb`);
    await page.mouse.move(dots[1]!.x, dots[6]!.y, { steps: 4 });
    await expect(read).toHaveText(`${short(runs[1]!.at)} · ${runs[1]!.total} lb`);
    await page.mouse.up();
    // Dec 18: a dot answers a tap even while the screen is drawn without its styles (WebKit under load
    // showed a just opened screen unstyled for a moment): the screen's stylesheet off, a tap on dot 0.
    await page.evaluate(() => document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href*="ExerciseHistory"]').forEach((l) => (l.disabled = true)));
    const bare = await best.locator('svg').evaluate((svg) => {
      const r = svg.getBoundingClientRect();
      const vb = (svg as SVGSVGElement).viewBox.baseVal;
      const l = svg.querySelector('line[class*="dot"]')!;
      return { x: r.left + (Number(l.getAttribute('x1')) / vb.width) * r.width, y: r.top + (Number(l.getAttribute('y1')) / vb.height) * r.height };
    });
    await page.touchscreen.tap(bare.x, bare.y);
    await expect(read).toHaveText(`${short(runs[0]!.at)} · ${runs[0]!.total} lb`);
    await page.evaluate(() => document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href*="ExerciseHistory"]').forEach((l) => (l.disabled = false)));
    expect(errs).toEqual([]);
  });

  test('one workout: the records it proves and "Log this lift twice to see a chart"; none: an honest empty state', async ({ page }) => {
    const errs = watchErrors(page);
    const gymId = await opened(page);
    await page.goto(`./#/history/exercise/${SQUAT}`);
    await expect(page.getByText('Nothing logged yet')).toBeVisible();
    await expect(page.getByTestId('chart-point')).toHaveCount(0);
    await shot(page, 'lift-none');

    await seedSquat(page, gymId, 's71-one', noon(1), [{ reps: 5, total: 185 }, { reps: 3, total: 205 }]);
    await page.reload();
    await expect(page.getByTestId('lift-charts-none')).toHaveText('Log this lift twice to see a chart');
    await expect(page.getByTestId('chart-point')).toHaveCount(0);
    await expect(page.getByTestId('lift-record-heaviest')).toContainText('205 lb × 3');
    await expect(page.getByTestId('lift-record-most-reps')).toHaveCount(0);
    await shot(page, 'lift-one');
    await checkLayout(page);
    expect(errs).toEqual([]);
  });
});

// Grok honesty audit (Dec 17): a chart says the weight the way the workout list says it.
test.describe('chart words follow the lift @matrix', () => {
  test.beforeEach(() => test.skip(!['iPhone 15', 'iPhone SE'].includes(test.info().project.name), 'iPhone 15 and SE'));

  /** A finished workout of `exerciseId` started at `start`, every set `reps` at `load`. */
  async function seedLift(page: Page, gymId: string, id: string, exerciseId: string, start: number, sets: Array<{ reps: number; load: object }>) {
    await dbPut(page, {
      sessions: [{ id, gymId, startedAt: start, endedAt: start + 45 * 60_000, imported: false, exerciseIds: [exerciseId] }],
      sets: sets.map((s, i) => ({ id: `${id}-${i}`, sessionId: id, exerciseId, order: i, kind: 'work', uncertain: false, reps: s.reps, load: s.load })),
    });
  }
  const added = (lb: number) => ({ kind: 'bodyweight', unit: 'lb', total: lb, added: lb });

  test('weighted bodyweight: Best weight reads "+45 lb" like the list; plain bodyweight has no weight chart', async ({ page }) => {
    const errs = watchErrors(page);
    const gymId = await opened(page);
    const a = noon(6);
    const b = noon(2);
    await seedLift(page, gymId, 'w-pu-a', 'wide-grip-pull-up', a, [{ reps: 8, load: added(45) }]);
    await seedLift(page, gymId, 'w-pu-b', 'wide-grip-pull-up', b, [{ reps: 8, load: added(50) }]);
    await page.goto('./#/history/exercise/wide-grip-pull-up');
    await expect(page.getByTestId('lift-session').last()).toContainText('+45 lb × 8');
    const best = page.getByTestId('lift-chart-best');
    await best.scrollIntoViewIfNeeded();
    await expect(best.getByTestId('chart-read')).toHaveText(`${short(b)} · +50 lb`);
    await expect(best.locator('[class*="axis"]')).toHaveText(['+50 lb+45 lb']);
    await expect(best.getByTestId('chart-scrub')).toHaveAttribute('aria-valuetext', `${short(b)}: +50 lb`);
    await expect(best.getByTestId('chart-point').first()).toHaveText(`${short(a)}: +45 lb`);
    await tapPoint(best, 0);
    await expect(best.getByTestId('chart-read')).toHaveText(`${short(a)} · +45 lb`);

    // Plain bodyweight: no weight to chart, never a 0 lb point.
    await seedLift(page, gymId, 'pu-a', 'pull-up', a, [{ reps: 10, load: { kind: 'bodyweight', unit: 'lb', total: 0 } }]);
    await seedLift(page, gymId, 'pu-b', 'pull-up', b, [{ reps: 12, load: { kind: 'bodyweight', unit: 'lb', total: 0 } }]);
    await page.goto('./#/history/exercise/pull-up');
    await expect(page.getByTestId('lift-chart-none-best')).toContainText('No weight to chart');
    await expect(page.getByTestId('lift-chart-best')).toHaveCount(0);
    await expect(page.getByTestId('lift-history')).not.toContainText('0 lb');
    expect(errs).toEqual([]);
  });

  test('dumbbells: "Weights are one dumbbell." under Best weight only, Total lifted counts both; one held weight gets neither', async ({ page }) => {
    const errs = watchErrors(page);
    const gymId = await opened(page);
    const pair = { kind: 'dumbbell_each', unit: 'lb', total: 100 };
    for (const [id, d] of [['db-a', 6], ['db-b', 2]] as const) await seedLift(page, gymId, id, 'dumbbell-bench-press', noon(d), [1, 2, 3].map(() => ({ reps: 10, load: pair })));
    await page.goto('./#/history/exercise/dumbbell-bench-press');
    const best = page.getByTestId('lift-chart-best');
    await best.scrollIntoViewIfNeeded();
    await expect(best.getByTestId('chart-read')).toContainText('· 50 lb');
    await expect(page.getByTestId('lift-chart-lifted').getByTestId('chart-read')).toContainText('· 3,000 lb');
    await expect(best.locator('xpath=following-sibling::*[1]')).toHaveText('Weights are one dumbbell.');
    await expect(page.getByTestId('lift-chart-lifted').locator('xpath=following-sibling::*[1]')).toHaveText('Counts both dumbbells.');
    await expect(page.getByText('Weights are one dumbbell.')).toHaveCount(1);

    // One held weight (a goblet squat): no dumbbell words at all.
    const one = { kind: 'single', unit: 'lb', total: 35 };
    for (const [id, d] of [['gs-a', 6], ['gs-b', 2]] as const) await seedLift(page, gymId, id, 'kettlebell-goblet-squat', noon(d), [{ reps: 10, load: one }]);
    await page.goto('./#/history/exercise/kettlebell-goblet-squat');
    await expect(page.getByTestId('lift-chart-best').getByTestId('chart-read')).toContainText('· 35 lb');
    await expect(page.getByTestId('lift-history')).not.toContainText('dumbbell');
    expect(errs).toEqual([]);
  });
});

test.describe('from a History workout @matrix', () => {
  test('a workout\'s exercise name opens History and records; a one exercise workout has a quiet row', async ({ page }) => {
    const errs = watchErrors(page);
    const gymId = await opened(page);
    const t = noon(3);
    await dbPut(page, {
      sessions: [{ id: 'two-ex', gymId, startedAt: t, endedAt: t + 3_600_000, imported: false, exerciseIds: [SQUAT, 'deadlift'] }],
      sets: [
        { id: 'two-ex-0', sessionId: 'two-ex', exerciseId: SQUAT, order: 0, kind: 'work', uncertain: false, reps: 5, load: bar(185) },
        { id: 'two-ex-1', sessionId: 'two-ex', exerciseId: 'deadlift', order: 1, kind: 'work', uncertain: false, reps: 5, load: bar(225) },
      ],
    });
    await seedSquat(page, gymId, 'one-ex', noon(1), [{ reps: 5, total: 195 }]);

    await page.goto('./#/history/two-ex');
    await page.getByTestId('history-lift-link').filter({ hasText: 'Barbell Back Squat' }).tap();
    await expect(page.getByTestId('lift-history')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: 'Barbell Back Squat' })).toBeVisible();
    await expect(page.getByTestId('lift-session')).toHaveCount(2);
    await page.getByRole('link', { name: 'Back to workout' }).tap();
    await expect(page.getByTestId('history-meta')).toBeVisible();

    // A one exercise workout titled by its time or plan still shows the name, a link.
    await page.goto('./#/history/one-ex');
    await expect(page.getByTestId('history-lift-link')).toHaveText('Barbell Back Squat');
    // An imported one exercise workout is titled by the exercise: the way in is one quiet row.
    await dbPut(page, {
      sessions: [{ id: 'imp-one', gymId, startedAt: 1, importSeq: 1, imported: true, exerciseIds: [SQUAT] }],
      sets: [{ id: 'imp-one-0', sessionId: 'imp-one', exerciseId: SQUAT, order: 0, kind: 'work', uncertain: false, reps: 5, load: bar(135) }],
    });
    await page.goto('./#/history/imp-one');
    await page.reload();
    const row = page.getByTestId('history-lift-link');
    await expect(row).toHaveText('History and records');
    await shot(page, 'detail-one-exercise');
    await row.tap();
    await expect(page.getByTestId('lift-record-heaviest')).toContainText('195 lb × 5');
    await expect(page.getByTestId('lift-imported')).toContainText('135 lb × 5');
    await checkLayout(page);
    expect(errs).toEqual([]);
  });
});

test.describe('the History calendar @matrix', () => {
  test('a calendar file that cannot load leaves the calendar out: History and its workouts work, no app error', async ({ page }) => {
    // Provoked on purpose: only the browser's own lines for the two blocked calendar files.
    allowConsoleErrors(/^(console: Failed to load resource|requestfailed: ).*\/assets\/HistoryCalendar-[\w-]+\.(js|css)/);
    const errs = watchErrors(page);
    const gymId = await opened(page);
    await seedSquat(page, gymId, 's71-nocal-a', noon(3), [{ reps: 5, total: 185 }]);
    await seedSquat(page, gymId, 's71-nocal-b', noon(1), [{ reps: 5, total: 195 }]);
    await page.route(/\/assets\/HistoryCalendar-[\w-]+\.(js|css)$/, (route) => route.abort('internetdisconnected'));
    await page.getByTestId('tab-history').tap();
    const rows = page.getByTestId('history-row');
    await expect(rows).toHaveCount(2);
    await expect(page.getByTestId('history-calendar')).toHaveCount(0);
    await expect(page.getByTestId('app-error')).toHaveCount(0);
    await expect(page.getByText('Something went wrong')).toHaveCount(0);
    await rows.first().tap();
    await expect(page).toHaveURL(/#\/history\/s71-nocal-b$/);
    await expect(page.getByTestId('history-set')).toHaveCount(1);
    await expect(page.getByTestId('app-error')).toHaveCount(0);
    // With signal back, the next visit to History still works (the app asks for the calendar again; WebKit
    // keeps a failed module for the page's life, so there the calendar is back at the next app open).
    await page.unroute(/\/assets\/HistoryCalendar-[\w-]+\.(js|css)$/);
    await page.getByTestId('tab-today').tap();
    await page.getByTestId('tab-history').tap();
    await expect(rows).toHaveCount(2);
    await expect(page.getByTestId('app-error')).toHaveCount(0);
    expect(errs).toEqual([]);
  });

  test('dots on the days workouts were started, a ring for a run, a tap scrolls the list, months change', async ({ page }) => {
    const errs = watchErrors(page);
    const gymId = await opened(page);
    // Twelve workouts over twelve days, one started at 11:58 PM (it ends after midnight), a run, and
    // a warm up only workout (not counted: no dot).
    const starts = Array.from({ length: 12 }, (_, i) => noon(i + 1));
    for (const [i, t] of starts.entries()) await seedSquat(page, gymId, `cal-${i}`, t, [{ reps: 5, total: 135 + i * 5 }]);
    const late = noon(14, 23, 58);
    await seedSquat(page, gymId, 'cal-late', late, [{ reps: 5, total: 185 }]);
    const warmOnly = noon(16);
    await seedSquat(page, gymId, 'cal-warm', warmOnly, [{ reps: 10, total: 95, kind: 'warmup' }]);
    const runAt = noon(15, 7);
    await dbPut(page, { runs: [{ ...runRow('cal-run', 5_000, runAt), autoPauses: [] }] });
    const old = noon(45);
    await seedSquat(page, gymId, 'cal-old', old, [{ reps: 5, total: 135 }]);

    await page.goto('./#/history');
    const cal = page.getByTestId('history-calendar');
    await expect(cal).toBeVisible();
    const title = cal.getByTestId('cal-title');
    const monthName = (t: number) => new Date(t).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    await expect(title).toHaveText(monthName(Date.now()));
    /** Goes back month by month until the month of `t` shows. */
    const showMonth = async (t: number) => {
      for (let i = 0; i < 3 && (await title.textContent()) !== monthName(t); i++) await cal.getByTestId('cal-prev').tap();
      await expect(title).toHaveText(monthName(t));
    };
    const day = (t: number) => cal.locator(`[data-key="${key(t)}"]`);

    await showMonth(late);
    await expect(day(late).getByTestId('cal-workout')).toHaveCount(1);
    await showMonth(runAt);
    await expect(day(runAt).getByTestId('cal-run')).toHaveCount(1);
    await expect(day(runAt).getByTestId('cal-workout')).toHaveCount(0);
    await showMonth(warmOnly);
    await expect(day(warmOnly).getByTestId('cal-workout')).toHaveCount(0);
    await shot(page, 'calendar');
    await checkLayout(page);

    // A tap on a marked day scrolls the list to its first row.
    const target = starts[11]!;
    await page.goto('./#/history');
    await showMonth(target);
    const row = page.locator(`li[data-day="${key(target)}"]`).first();
    await expect(row).not.toBeInViewport();
    await day(target).tap();
    await expect(row).toBeInViewport();

    // Months: reload the already loaded calendar before checking the bounds. A new navigation
    // immediately followed by reload can cancel the calendar CSS preload in the old document.
    await page.reload();
    await showMonth(old);
    await expect(day(old).getByTestId('cal-workout')).toHaveCount(1);
    await expect(cal.getByTestId('cal-prev')).toBeDisabled();
    for (let i = 0; i < 3 && !(await cal.getByTestId('cal-next').isDisabled()); i++) await cal.getByTestId('cal-next').tap();
    await expect(title).toHaveText(monthName(Date.now()));
    // A sideways swipe goes back a month.
    const grid = cal.getByTestId('cal-grid');
    const box = (await grid.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2, { steps: 5 });
    await page.mouse.up();
    await expect(title).toHaveText(monthName(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1).getTime()));
    expect(errs).toEqual([]);
  });

  test('Reduce Motion: a month change lands at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const gymId = await opened(page);
    await seedSquat(page, gymId, 'rm-old', noon(40), [{ reps: 5, total: 135 }]);
    await seedSquat(page, gymId, 'rm-new', noon(1), [{ reps: 5, total: 135 }]);
    await page.goto('./#/history');
    const cal = page.getByTestId('history-calendar');
    await cal.getByTestId('cal-prev').tap();
    const style = await cal.getByTestId('cal-grid').evaluate((el) => ({ t: getComputedStyle(el).transform, o: getComputedStyle(el).opacity }));
    expect(style.t === 'none' || style.t === 'matrix(1, 0, 0, 1, 0, 0)').toBe(true);
    expect(style.o).toBe('1');
  });
});
