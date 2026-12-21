// PLAN 3.6b (finish part moved to the M18b rule: PR rows, no full screen moment): the celebration engine in the gym. SMALL in the set row (never blocks a tap), MEDIUM on
// the finish screen with the exact real numbers, BIG once for a rare moment (any tap skips), one
// BIG per workout, reduced motion keeps the words, a tie or a warm up celebrates nothing, the BIG
// holds its frames and nothing on the finish screen moves when it settles.
import { mkdirSync } from 'node:fs';
import { expect, test, type Locator, type Page } from './fixtures';
import { SAME_SPOT_MS } from '../src/lib/warmUpFold';
import { bar185, checkCurrent, dbAll, dbPut, exerciseView, fillReps, loggedRows, pickExercises, seedFinished, watchErrors, type SeedSet } from './workout-helpers';

const SHOTS = 'reports/shots/3.6b';
mkdirSync(SHOTS, { recursive: true });
const shot = (page: Page, name: string) => page.screenshot({ path: `${SHOTS}/${test.info().project.name.replace(/ /g, '-')}-${name}.png` });

const bar = (total: number) => ({ kind: 'barbell', unit: 'lb', total, barWeight: 45, perSide: [] });
const SQUAT = 'barbell-back-squat';
const ROW = 'barbell-bent-over-row';

/** A workout finished a minute ago, written straight into the database; returns its id. */
async function seedToday(page: Page, exercises: Record<string, SeedSet[]>): Promise<string> {
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const gym = (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!;
  const start = Date.now() - 45 * 60_000;
  const id = `today-${start}`;
  const sets: unknown[] = [];
  let order = 0;
  for (const [exerciseId, list] of Object.entries(exercises)) {
    for (const s of list) sets.push({ id: `${id}-${order}`, sessionId: id, exerciseId, order: order++, kind: s.kind ?? 'work', uncertain: false, load: s.load, reps: s.reps });
  }
  await dbPut(page, { sessions: [{ id, gymId: gym.id, startedAt: start, endedAt: start + 44 * 60_000, imported: false, exerciseIds: Object.keys(exercises) }], sets });
  return id;
}

/** Opens a finished workout's finish screen (once: a second visit would find its BIG already shown). */
async function openFinish(page: Page, id: string) {
  await page.goto(`./#/workout/${id}/done`);
  await expect(page.getByTestId('finish-title')).toBeVisible();
}

const big = (page: Page) => page.getByTestId('celebrate-big');
/** PLAN M18b: the finish celebration has reached its end state (a skip or the sequence done). */
const settled = (page: Page) => expect.poll(() => page.getByTestId('finish-screen').getAttribute('data-phase'), { timeout: 15_000 }).toBe('end');
const rect = async (l: Locator) => {
  const b = (await l.boundingBox())!;
  return [b.x, b.y, b.width, b.height];
};
/** Two boxes of named parts are the same place: within 0.5 px (a phone's pixel grid rounds a fractional row to either side). */
const samePlaces = (a: Record<string, number[]>, b: Record<string, number[]>) => {
  expect(Object.keys(a)).toEqual(Object.keys(b));
  for (const k of Object.keys(a)) a[k]!.forEach((v, i) => expect(Math.abs(v - b[k]![i]!), `${k} [${i}]`).toBeLessThanOrEqual(0.5));
};

test.describe('3.6b celebrations', () => {
  test('SMALL: a heavier set shows New best in its row, the check draws, and the next tap is never blocked; Finish shows MEDIUM with the real numbers', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('./');
    await seedFinished(page, { [SQUAT]: [{ reps: 5, load: bar185 }] });
    await page.reload();
    await page.getByRole('button', { name: /Quick workout/ }).tap();
    await pickExercises(page, [['back squat', 'Barbell Back Squat']]);
    const view = exerciseView(page, SQUAT);
    await expect(view.getByTestId('weight-cell').first()).toHaveText('185');
    await fillReps(view, view.getByTestId('set-todo').first(), 6);
    await checkCurrent(view).tap();
    // The very next tap, with no wait for the check's animation: the second row logs. (A tap on the same spot inside
    // SAME_SPOT_MS is a double tap by design: the table may scroll the next row under the first one's spot.)
    await page.waitForTimeout(SAME_SPOT_MS + 30);
    await checkCurrent(view).tap();
    await expect(loggedRows(view)).toHaveCount(2);
    const first = loggedRows(view).first();
    await expect(first.getByTestId('pr-badge')).toBeVisible();
    await expect(first.getByTestId('pr-badge')).toHaveText('New best');
    // The drawn check is the shared one (src/ui/celebrate): a picture, not a control. M19e (0400147e): while the
    // set logging moment plays, an ice copy sits over it; the white tick that stays is the last one.
    const checks = first.locator('svg[class*="check"]');
    await expect(checks.last()).toHaveAttribute('aria-hidden', 'true');
    expect(await checks.evaluateAll((els) => els.every((el) => el.getAttribute('aria-hidden') === 'true'))).toBe(true);
    // Nothing full screen while the workout is going on.
    await expect(big(page)).toHaveCount(0);
    await shot(page, 'small-row');

    const skip = page.getByRole('button', { name: 'Skip' });
    if (await skip.isVisible()) await skip.tap({ timeout: 2000 }).catch(() => undefined);
    await page.getByRole('button', { name: 'Finish' }).tap();
    await expect(page).toHaveURL(/\/done$/);
    // PLAN M18b: the finish screen's PR row (the MEDIUM card's place), with the real numbers.
    const win = page.getByTestId('finish-pr');
    await expect(win).toHaveCount(1);
    await expect(win.getByText('Barbell Back Squat', { exact: true })).toBeVisible();
    await expect(win.getByText('185 lb × 6, your best yet', { exact: true })).toBeVisible();
    await expect(win.getByTestId('finish-pr-plus')).toHaveText('+1 rep');
    // No full screen moment any more (M18b): the celebration is the screen itself.
    await expect(big(page)).toHaveCount(0);
    await settled(page);
    await expect(page.getByTestId('finish-confetti')).toHaveCount(0); // the burst is over and gone
    await shot(page, 'medium-finish');
    await page.getByRole('button', { name: 'Done' }).tap();
    await expect(page).toHaveURL(/#\/$/);
    expect(errors).toEqual([]);
  });

  test('MEDIUM (M18b): an accessory record is a PR row with the exact numbers, under the confetti', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('./');
    await seedFinished(page, { 'bicep-curl': [{ reps: 10, load: { kind: 'dumbbell_each', unit: 'lb', total: 40, each: 20 } }] });
    const id = await seedToday(page, { 'bicep-curl': [{ reps: 10, load: { kind: 'dumbbell_each', unit: 'lb', total: 50, each: 25 } }] });
    await page.goto(`./#/workout/${id}/done`);
    const win = page.getByTestId('finish-pr');
    await expect(win).toBeVisible();
    await expect(page.getByTestId('finish-confetti')).toHaveCount(1);
    await expect(win).toContainText('25 lb each × 10');
    await expect(win.getByTestId('finish-pr-plus')).toHaveText('+5 lb each');
    await expect(big(page)).toHaveCount(0);
    await settled(page);
    await expect(page.getByTestId('finish-confetti')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });

  test('first workout (M18b): no full screen; the first-workout badge; a tap skips and never presses what is under it; once', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('./');
    const id = await seedToday(page, { [SQUAT]: [{ reps: 5, load: bar(185) }, { reps: 5, load: bar(185) }] });
    await openFinish(page, id);
    await expect.poll(() => page.getByTestId('finish-screen').getAttribute('data-phase')).toBe('play');
    await expect(big(page)).toHaveCount(0);
    await expect(page.getByTestId('finish-pr')).toHaveCount(0); // never record words for a first workout
    // A tap on the headline skips; the app stays on the finish screen.
    await page.getByTestId('finish-hero').tap();
    await expect.poll(() => page.getByTestId('finish-screen').getAttribute('data-phase')).toBe('end');
    await expect(page).toHaveURL(/\/done$/);
    await expect(page.getByTestId('finish-total')).toHaveText('1,850 lb');
    await expect(page.locator('[data-testid="finish-badge"][data-badge-id="first-workout"]')).toHaveCount(1);
    await shot(page, 'first-settled');
    // Once: a reload never replays it.
    await page.reload();
    await expect(page.getByTestId('finish-title')).toBeVisible();
    await expect.poll(() => page.getByTestId('finish-screen').getAttribute('data-phase')).toBe('end');
    await expect(page.getByTestId('finish-confetti')).toHaveCount(0);
    await page.getByRole('button', { name: 'Done' }).tap();
    await expect(page).toHaveURL(/#\/$/);
    expect(errors).toEqual([]);
  });

  test('two records on main lifts (M18b): one PR row each, in workout order, with the real numbers; nothing moves once settled', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('./');
    await seedFinished(page, { [SQUAT]: [{ reps: 5, load: bar(185) }], [ROW]: [{ reps: 8, load: bar(135) }] });
    const id = await seedToday(page, { [SQUAT]: [{ reps: 5, load: bar(195) }], [ROW]: [{ reps: 8, load: bar(155) }] });
    await page.goto(`./#/workout/${id}/done`);
    await settled(page);
    const rows = page.getByTestId('finish-pr');
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText('Barbell Back Squat');
    await expect(rows.nth(0)).toContainText('195 lb × 5, heaviest ever');
    await expect(rows.nth(0).getByTestId('finish-pr-plus')).toHaveText('+10 lb');
    await expect(rows.nth(1)).toContainText('Barbell Bent Over Row');
    await expect(rows.nth(1)).toContainText('155 lb × 8, heaviest ever');
    await expect(rows.nth(1).getByTestId('finish-pr-plus')).toHaveText('+20 lb');
    // FIT1 (G, Dec 17): the exercise list starts closed; open it before its rows are used.
    await page.getByTestId('finish-exercises-toggle').tap();
    const parts = ['finish-title', 'finish-total', 'finish-sets', 'finish-duration', 'finish-pr', 'finish-exercise'];
    const read = async () => Object.fromEntries(await Promise.all(parts.map(async (p) => [p, await rect(page.getByTestId(p).first())] as const)));
    const before = await read();
    await page.waitForTimeout(500);
    samePlaces(await read(), before);
    await shot(page, 'two-records-settled');
    expect(errors).toEqual([]);
  });

  test('reduced motion (M18b): the same words, no confetti, the end state at once', async ({ page }) => {
    const errors = watchErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
    await seedFinished(page, { [SQUAT]: [{ reps: 5, load: bar(185) }], [ROW]: [{ reps: 8, load: bar(135) }] });
    const id = await seedToday(page, { [SQUAT]: [{ reps: 5, load: bar(195) }], [ROW]: [{ reps: 8, load: bar(155) }] });
    await openFinish(page, id);
    await expect.poll(() => page.getByTestId('finish-screen').getAttribute('data-phase')).toBe('end');
    await expect(page.getByTestId('finish-confetti')).toHaveCount(0);
    await expect(page.getByTestId('finish-pr').nth(1)).toContainText('155 lb × 8, heaviest ever');
    await expect(page.getByTestId('finish-pr').nth(0)).toContainText('195 lb × 5, heaviest ever');
    await shot(page, 'reduced');
    expect(errors).toEqual([]);
  });

  test('honest: a tie and a heavier warm up celebrate nothing', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('./');
    await seedFinished(page, { [SQUAT]: [{ reps: 5, load: bar(185) }] });
    const id = await seedToday(page, { [SQUAT]: [{ reps: 5, load: bar(225), kind: 'warmup' }, { reps: 5, load: bar(185) }] });
    await openFinish(page, id);
    await settled(page);
    await expect(big(page)).toHaveCount(0);
    await expect(page.getByTestId('finish-pr')).toHaveCount(0);
    await expect(page.getByTestId('finish-vs-last')).toHaveCount(0);
    await expect(page.getByTestId('finish-exercise')).toContainText('185 lb × 5');
    expect(errors).toEqual([]);
  });
  test('extremes: a nine digit total fits its line, the PR and the gain use thousands', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('./');
    // First workout, 123,456,789 lb in one set: the short, honest form, inside the screen.
    const id = await seedToday(page, { [SQUAT]: [{ reps: 1, load: bar(123_456_789) }] });
    await openFinish(page, id);
    await expect(page.getByTestId('finish-total')).toHaveText('123M lb');
    await settled(page);
    const fits = await page.getByTestId('finish-total').evaluate((el) => {
      const tile = el.parentElement!.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      // PLAN M18b: the visible face (the rolling digits and the unit) fits the line it sits in.
      const face = el.querySelector('[aria-hidden="true"]')!.getBoundingClientRect();
      return { scroll: face.width <= el.clientWidth + 1, inside: r.left >= tile.left - 1 && r.right <= tile.right + 1 };
    });
    expect(fits).toEqual({ scroll: true, inside: true });
    // A record over 1,000 lb: the big number and the gain are grouped like the totals.
    await page.goto('./');
    await seedFinished(page, { [ROW]: [{ reps: 1, load: bar(1000) }] });
    const id2 = await seedToday(page, { [ROW]: [{ reps: 1, load: bar(2205) }] });
    await openFinish(page, id2);
    await expect(page.getByTestId('finish-pr')).toContainText('2,205 lb');
    await expect(page.getByTestId('finish-pr-plus')).toHaveText('+1,205 lb');
    expect(errors).toEqual([]);
  });
});
