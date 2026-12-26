import { expect, test } from './fixtures';
import { atStep, backButton, cta, fastPath, revealPrimary } from './helpers/intakeFunnel';
import { pickFocusArea } from './helpers/intakeAnswers';
import { simulateSafeAreas } from './helpers/layout';
import { dbAll, dbPut } from './workout-helpers';

// PLAN 3.3 (SPEC 14), the intake funnel: people who already have data: they never see the funnel by itself, and Answer the questions again keeps their gym.
// The rules the whole funnel follows are in helpers/intakeFunnel.ts, with the shared steps.

test.use({ intake: 'fresh' });
test.beforeEach(async ({ page }) => simulateSafeAreas(page));

test('existing users never see the funnel: a profile, or a workout logged before it existed @matrix', async ({ page }) => {
  // Open a screen the gate does not touch, write an existing user's data, then open Today.
  await page.goto('./#/settings');
  await expect(page.getByRole('heading', { level: 1, name: 'You', exact: true })).toBeVisible();
  await dbPut(page, { profile: [{ id: 'me', defaultUnit: 'lb', createdAt: 1 }] });
  await page.goto('./#/');
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();
  await page.waitForTimeout(400);
  await expect(page).not.toHaveURL(/welcome/);
  expect(await page.evaluate(() => localStorage.getItem('anygym.intakeDone'))).toBe('1');
});

test('a user with only a workout (no profile) is an existing user too', async ({ page }) => {
  await page.goto('./#/settings');
  await expect(page.getByRole('heading', { level: 1, name: 'You', exact: true })).toBeVisible();
  const [gym] = await dbAll(page, 'gyms');
  await dbPut(page, { sessions: [{ id: 'old-1', gymId: gym!.id as string, startedAt: 1000, endedAt: 2000, imported: false, exerciseIds: [] }] });
  await page.goto('./#/');
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();
  await page.waitForTimeout(400);
  await expect(page).not.toHaveURL(/welcome/);
});

test('Settings → Answer the questions again: answers come back, Back leaves, the plan is chosen with Undo', async ({ page }) => {
  await page.goto('./');
  await fastPath(page);
  // 3.5u: Looks good lands on Today.
  await page.getByTestId('reveal-cta').getByRole('button', { name: 'Looks good' }).tap();
  await expect(page).toHaveURL(/#\/$/);
  await page.goto('./#/settings');
  await page.getByTestId('redo-intake').tap();
  await expect(page).toHaveURL(/#\/welcome\?redo=1$/);
  await atStep(page, 'goal');
  // The saved answer shows; a visible Back on the first screen returns to Settings, nothing saved.
  await expect(page.getByTestId('q-goal-muscle')).toHaveAttribute('aria-pressed', 'true');
  const before = await dbAll(page, 'profile');
  await page.getByTestId('q-goal-race').tap();
  // PLAN 3.3a: the goal takes up to 2, so it has Continue (was auto advance).
  await cta(page).tap();
  await atStep(page, 'units');
  await backButton(page).tap();
  await atStep(page, 'goal');
  await page.locator('header').getByRole('button', { name: 'Back to You' }).tap();
  await expect(page).toHaveURL(/#\/settings$/);
  expect(await dbAll(page, 'profile')).toEqual(before);
  await page.getByTestId('redo-intake').tap();
  await atStep(page, 'goal');
  // PLAN 3.3a: the saved goal is already Main (a tap would turn it off); Continue goes on.
  await expect(page.getByTestId('q-goal-muscle-tag')).toHaveText('Main');
  await cta(page).tap();
  await atStep(page, 'units');
  // Straight to the reveal: every later screen keeps its saved answer.
  // 3.5u: win is not asked.
  for (const step of ['units', 'focus']) {
    await atStep(page, step);
    await cta(page).tap();
  }
  for (const [step, id] of [
    ['experience', '3y'],
    ['days', '5'],
  ] as const) {
    await atStep(page, step);
    await page.getByTestId(`q-${step}-${id}`).tap();
  }
  await atStep(page, 'weekdays');
  await page.getByTestId('skip').tap();
  await page.getByTestId('q-minutes-60').tap();
  await page.getByTestId('q-place-full').tap();
  await cta(page).tap();
  await page.getByTestId('q-style-mix').tap();
  await page.getByTestId('q-cardio-little').tap();
  await cta(page).tap();
  await atStep(page, 'easyOn');
  await page.getByTestId('skip-rest').tap();
  await atStep(page, 'reveal');
  // Pick the other plan: the reveal changes, and Use this plan keeps the old one an Undo away.
  await page.getByTestId('reveal-plan-six-week-volume').tap();
  await expect(page.getByTestId('reveal-card')).toContainText('Six Week Volume Builder');
  // A workout is still open: the plan is chosen, never started over it.
  await page.getByTestId('reveal-cta').getByRole('button', { name: 'Use this plan' }).tap();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.getByRole('status').filter({ hasText: 'Plan saved' })).toBeVisible();
  expect(await dbAll(page, 'planState')).toMatchObject([{ planId: 'six-week-volume' }]);
  await page.getByRole('button', { name: 'Undo' }).tap();
  await expect.poll(async () => (await dbAll(page, 'planState'))[0]?.planId).toBe('five-day-split');
});

test('a redo left alone never touches the gym Settings changed; skipping Name deletes it', async ({ page }) => {
  await page.goto('./');
  await atStep(page, 'goal');
  // First intake, with a name.
  await page.evaluate(() =>
    localStorage.setItem('anygym.intakeDraft', JSON.stringify({ step: 'name', answers: { goal: 'muscle', units: { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' }, place: 'full', equipmentFor: 'full', days: 5 } })),
  );
  await page.reload();
  await atStep(page, 'about');
  await page.getByTestId('name-input').fill('Sam');
  await cta(page).tap();
  await atStep(page, 'reveal');
  await expect.poll(async () => (await dbAll(page, 'profile'))[0]?.name).toBe('Sam');

  // Settings moves the gym to kg and the user customises it.
  await page.goto('./#/settings');
  await page.getByTestId('settings-units').getByRole('radio', { name: 'kg' }).tap();
  await expect.poll(async () => (await dbAll(page, 'gyms'))[0]?.unit).toBe('kg');
  const [before] = await dbAll(page, 'gyms');
  await dbPut(page, { gyms: [{ ...before!, equipmentWeights: { leg_press: { kind: 'starting_resistance', value: 50 } } }] });
  const [kept] = await dbAll(page, 'gyms');

  // Redo: the toggle shows the gym's kg, never the old lb.
  await page.getByTestId('redo-intake').tap();
  await atStep(page, 'goal');
  // PLAN 3.3a: the saved goal is already Main (a tap would turn it off); Continue goes on.
  await expect(page.getByTestId('q-goal-muscle-tag')).toHaveText('Main');
  await cta(page).tap();
  await atStep(page, 'units');
  await expect(page.getByTestId('units-weight').getByRole('radio', { name: 'kg' })).toHaveAttribute('aria-checked', 'true');
  await cta(page).tap();
  await atStep(page, 'focus');
  await pickFocusArea(page, 'arms');
  await cta(page).tap();
  // 3.5u: win, when and bodyweight are not asked.
  await page.getByTestId('q-experience-3y').tap();
  await atStep(page, 'days');
  await page.getByTestId('q-days-5').tap();
  await page.getByTestId('skip').tap();
  await page.getByTestId('q-minutes-60').tap();
  await page.getByTestId('q-place-full').tap();
  await atStep(page, 'equipment');
  await cta(page).tap();
  await page.getByTestId('q-style-mix').tap();
  await page.getByTestId('q-cardio-little').tap();
  await cta(page).tap();
  for (const step of ['easyOn', 'exercises']) {
    await atStep(page, step);
    await page.getByTestId('skip').tap();
  }
  // Name shows the saved one; Skip discards it.
  await atStep(page, 'about');
  await expect(page.getByTestId('name-input')).toHaveValue('Sam');
  await page.getByTestId('skip').tap();
  await atStep(page, 'reveal');
  // Dec 26: a redo writes nothing until Use this plan.
  await expect(revealPrimary(page)).toHaveText('Use this plan');
  expect((await dbAll(page, 'profile'))[0]?.name).toBe('Sam');
  await revealPrimary(page).tap();
  await expect(page).toHaveURL(/#\/$/);
  await expect.poll(async () => (await dbAll(page, 'profile'))[0]?.intake && ((await dbAll(page, 'profile'))[0]!.intake as { skipped?: string[] }).skipped).toContain('name');
  const [profile] = await dbAll(page, 'profile');
  expect('name' in profile!).toBe(false);
  expect(await dbAll(page, 'gyms')).toEqual([kept]);
});

test('R2: localStorage blocked: the funnel still resumes from IndexedDB; an existing user goes straight to Today', async ({ page }) => {
  const block = () => Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('blocked', 'SecurityError'); } });
  await page.addInitScript(block);
  await page.goto('./');
  await atStep(page, 'goal');
  await page.getByTestId('q-goal-race').tap();
  // PLAN 3.3a: the goal takes up to 2, so it has Continue (was auto advance).
  await cta(page).tap();
  await atStep(page, 'units');
  await expect.poll(async () => JSON.stringify(await dbAll(page, 'kv'))).toContain('"step');
  await page.reload();
  await atStep(page, 'units');
  await backButton(page).tap();
  await expect(page.getByTestId('q-goal-race')).toHaveAttribute('aria-pressed', 'true');
  // Finished: the database says so, with localStorage still blocked.
  await dbPut(page, { profile: [{ id: 'me', defaultUnit: 'lb', createdAt: 1, intakeDoneAt: 1 }] });
  await dbPut(page, { planState: [{ id: 'active', planId: 'five-day-split', startedAt: 1, weekIndex: 0, nextDayIndex: 0, doneDays: [] }] });
  await page.goto('about:blank');
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();
  await expect(page).not.toHaveURL(/welcome/);
});
