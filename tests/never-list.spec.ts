// The never list keeps to what a choice stands for: "Dumbbell Bicep Curl" picked in the intake is on no day of the
// new plan, the reveal counts it, and Up next, Replace and Quick keep to it too. The saved choice itself is unchanged.
import { expect, test, type Page } from './fixtures';
import { atStep, cta, drafted } from './helpers/intakeFunnel';
import { largestTextExact } from './helpers/largeText';
import { checkLayout, simulateSafeAreas } from './helpers/layout';
import { dbAll, dbPut, exerciseView, usePlan, watchErrors } from './workout-helpers';

const CURL = /Dumbbell Bicep Curl/;
const DUMBBELLS = { equipment: ['dumbbells', 'adjustable_bench'], dumbbellRange: { min: 5, max: 50, step: 5 } };
const HOME = { goal: 'muscle', goals: ['muscle'], units: { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' }, experience: '1_2y', days: 3, minutes: 60, place: 'home', equipmentFor: 'home', ...DUMBBELLS };

test.beforeEach(async ({ page }) => simulateSafeAreas(page));

test.describe('a new person', () => {
  test.use({ intake: 'fresh' });

  test('never a Dumbbell Bicep Curl, picked by name: on no day of the plan, and the reveal says so @matrix', async ({ page }) => {
    const errors = watchErrors(page);
    await drafted(page, 'exercises', HOME);
    await page.getByTestId('ex-mode').getByRole('radio', { name: /Never/ }).tap();
    await page.getByTestId('q-never-search').fill('bicep curl');
    await page.getByTestId('q-never').getByRole('button', { name: 'Dumbbell Bicep Curl', exact: true }).tap();
    await expect(page.getByTestId('ex-mode')).toContainText('Never (1)');
    await cta(page).tap();
    await atStep(page, 'about');
    await page.getByTestId('skip').tap();
    await atStep(page, 'reveal');
    await expect(page.getByTestId('reveal-reason')).toContainText('without the one you never want');
    await checkLayout(page, { primary: page.getByTestId('reveal-cta').locator('button') });
    await page.getByTestId('reveal-cta').locator('button').tap();
    await expect(page.getByTestId('day-card-title')).toBeVisible();

    const [mine] = (await dbAll<{ id: string; source: string; definition: { days: unknown[] } }>(page, 'plans')).filter((p) => p.source === 'generated');
    expect(mine!.definition.days).toHaveLength(3);
    mine!.definition.days.forEach((d, i) => expect(JSON.stringify(d), `Day ${i + 1}`).not.toMatch(CURL));
    // What was saved is the choice as it always was.
    expect((await dbAll<{ intake: { never: string[] } }>(page, 'profile'))[0]!.intake.never).toEqual(['bicep-curl']);
    expect(errors).toEqual([]);
  });

  test('loved and never at once: never wins and the reveal says that is why, not the room @matrix', async ({ page }) => {
    await drafted(page, 'reveal', { ...HOME, place: 'full', equipmentFor: 'full', equipment: ['dumbbells', 'adjustable_bench', 'barbell_rack', 'leg_press', 'cable_station', 'lat_pulldown'], love: ['machine-leg-press'], never: ['leg-press'] });
    await expect(page.locator('body')).toContainText('An exercise you love is on your never list too, so it is left out.');
    await expect(page.locator('body')).not.toContainText('No room for the exercise you love');
    await checkLayout(page, { primary: page.getByTestId('reveal-cta').locator('button') });
  });

  test('a never move the days cannot do without says it is on the list, at the largest text too @matrix', async ({ page }) => {
    await drafted(page, 'reveal', { ...HOME, equipment: [], dumbbellRange: undefined, days: 5, minutes: 45, easyOn: ['knees'], never: ['Bodyweight_Squat', 'elbow-plank'] });
    await expect(page.getByTestId('reveal-summary')).toContainText('You asked never to see Bodyweight Squat; it stays on Day 1 because nothing else fits there.');
    await checkLayout(page, { primary: page.getByTestId('reveal-cta').locator('button') });
    await largestTextExact(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the largest text never scrolls sideways').toBe(true);
  });
});

/** Someone who chose it before this was right: their saved profile, in a workout with these moves at a gym with dumbbells only. */
async function workout(page: Page, ids: string[], done: boolean, never = ['bicep-curl']) {
  await page.goto('./');
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const gym = (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!;
  const now = Date.now();
  const load = { kind: 'dumbbell_each', each: 40, unit: 'lb', total: 80 };
  await dbPut(page, {
    gyms: [{ ...gym, type: 'home', equipment: ['dumbbells'], dumbbellRange: DUMBBELLS.dumbbellRange }],
    profile: [{ id: 'me', defaultUnit: 'lb', createdAt: 1, intakeDoneAt: 1, intake: { goal: 'muscle', goals: ['muscle'], experience: '1_2y', minutes: 45, never } }],
    sessions: [{ id: 'never', gymId: gym.id, startedAt: now, imported: false, exerciseIds: ids }],
    ...(done ? { sets: ids.flatMap((exerciseId, i) => [0, 1, 2].map((n) => ({ id: `s${i}${n}`, sessionId: 'never', exerciseId, order: i * 3 + n, load, reps: 8, kind: 'work', uncertain: false, completedAt: now }))) } : {}),
  });
  await page.reload();
}

/** The big lifts are done and the last one pulls: the curl is what comes next. */
const DONE = ['Dumbbell_Squat', 'dumbbell-bench-press', 'Bent_Over_Two-Dumbbell_Row'];

test('Up next after a row: another idea, never that curl @matrix', async ({ page }) => {
  await workout(page, DONE, true, []);
  await page.goto('./#/workout/never');
  await expect(page.getByTestId('up-next'), 'it is an idea for someone who did not rule it out').toContainText(CURL);
  await workout(page, DONE, true);
  await page.goto('./#/workout/never');
  await expect(page.getByTestId('up-next')).toContainText(/Hammer Curls/);
  await expect(page.getByTestId('up-next')).not.toContainText(CURL);
});

test('Replace never offers it, and says why nothing is left @matrix', async ({ page }) => {
  await workout(page, ['Hammer_Curls'], false);
  await page.goto('./#/workout/never/Hammer_Curls');
  await expect(exerciseView(page, 'Hammer_Curls')).toBeVisible();
  await page.getByRole('button', { name: 'More for Hammer Curls' }).tap();
  await page.getByTestId('replace-row').tap();
  await expect(page.getByTestId('swap-empty')).toContainText('You asked never to see the others');
  await expect(page.getByTestId('swap-sheet')).not.toContainText(CURL);
  await checkLayout(page);
});

/** Classic 5 Day Split, its leg day next, for someone who never wants a dumbbell squat; their gym has dumbbells only, or a full gym and that one beside it. */
async function legDay(page: Page, here: 'full' | 'dumbbells') {
  await usePlan(page);
  const [gym] = await dbAll<Record<string, unknown>>(page, 'gyms');
  const away = { type: 'home', equipment: ['dumbbells'], dumbbellRange: DUMBBELLS.dumbbellRange, equipmentCheckedAt: Date.now() };
  await dbPut(page, {
    gyms: here === 'dumbbells' ? [{ ...gym, ...away }] : [{ ...gym, ...away, id: 'gym-away', name: 'Casa', isActive: false, createdAt: (gym!.createdAt as number) + 5 }],
    profile: [{ id: 'me', defaultUnit: 'lb', createdAt: 1, intakeDoneAt: 1, intake: { goal: 'muscle', goals: ['muscle'], experience: '1_2y', minutes: 60, never: ['Dumbbell_Squat'] } }],
  });
  await page.reload();
  await expect(page.getByTestId('day-card-title')).toBeVisible();
}
const PRESS = "Nothing fits: no leg press, and what fits is already in today's list or on your never list. Skip it.";

/** The leg day as started: another squat, and the leg press says why nothing takes its place. */
async function checkDay(page: Page) {
  await expect(page.getByTestId('swap-line-Bodyweight_Squat')).toContainText('Swapped: no barbell here');
  const line = page.getByTestId('swap-line-angled-machine-leg-press');
  await expect(line).toHaveText(PRESS);
  await expect(page.getByTestId('row-Dumbbell_Squat')).toHaveCount(0);
  await line.scrollIntoViewIfNeeded();
  await checkLayout(page);
  await largestTextExact(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the largest text never scrolls sideways').toBe(true);
}

test('Start at a gym without the gear: the swap is never a move on the list, and says why nothing is left @matrix', async ({ page }) => {
  const errors = watchErrors(page);
  await legDay(page, 'dumbbells');
  await expect(page.getByTestId('next-up-swap')).toContainText('Bodyweight Squat');
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page.getByTestId('workout-title')).toBeVisible();
  await checkDay(page);
  expect(errors).toEqual([]);
});

test('a gym switch in the middle of a workout keeps to it too, and the preview says it first @matrix', async ({ page }) => {
  const errors = watchErrors(page);
  await legDay(page, 'full');
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page.getByTestId('workout-title')).toBeVisible();
  await page.getByTestId('gym-pill').tap();
  await page.getByRole('dialog', { name: 'Gyms' }).getByTestId('gym-gym-away').tap();
  const preview = page.getByTestId('switch-preview');
  await expect(preview).toContainText('Bodyweight Squat');
  await expect(preview).toContainText(PRESS);
  await expect(preview).not.toContainText('Dumbbell Squat');
  await page.getByTestId('switch-confirm').tap();
  await expect(preview).toHaveCount(0);
  // Undo lies over the list for a few seconds, by design.
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0, { timeout: 15_000 });
  await checkDay(page);
  expect(errors).toEqual([]);
});

test('an older "Always use this" pick on the list: Quick keeps it as Start does, and says why it is there @matrix', async ({ page }) => {
  const errors = watchErrors(page);
  await usePlan(page);
  const [state] = await dbAll<Record<string, unknown>>(page, 'planState');
  await dbPut(page, {
    planState: [{ ...state, nextDayIndex: 1 }],
    profile: [{ id: 'me', defaultUnit: 'lb', createdAt: 1, intakeDoneAt: 1, intake: { goal: 'muscle', goals: ['muscle'], experience: '1_2y', minutes: 60, never: ['chest-fly'] } }],
    exerciseSettings: [{ exerciseId: 'machine-seated-chest-fly', gymId: '', alwaysUse: { 'five-day-split': 'Dumbbell_Flyes' } }],
  });
  await page.goto('./#/quick');
  await page.reload();
  const plan = page.locator('[data-concept="plan"]').first();
  await expect(plan).toContainText('Your plan');
  await plan.tap();
  const top = page.locator('[data-stage="deck"] [data-top]');
  await expect(top).toBeVisible();
  // Keep, card by card, to the one in the machine fly's place.
  for (let i = 0; i < 8 && !/Chest Fly/.test((await top.textContent())!); i++) {
    const was = (await top.textContent())!;
    await page.getByTestId('deck-keep').tap();
    await expect(top).not.toHaveText(was);
  }
  await expect(top).toContainText('Dumbbell Flyes');
  await expect(top).toContainText('Instead of Machine Seated Chest Fly: you always use this one');
  await checkLayout(page);
  expect(errors).toEqual([]);
});
