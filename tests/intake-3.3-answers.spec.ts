import { expect, test } from './fixtures';
import { atStep, backButton, cta, drafted, intake, onAMonday, revealPrimary, shot, text130, US } from './helpers/intakeFunnel';
import { chooseSchedule } from './helpers/intakeAnswers';
import { checkLayout, simulateSafeAreas } from './helpers/layout';
import { openInfo } from './helpers/demo';
import { quickWith } from './workout-helpers';

// PLAN 3.3 (SPEC 14), the intake funnel: single questions: units by region, weekdays, cardio, exercises, About, and the pinned Continue button.
// The rules the whole funnel follows are in helpers/intakeFunnel.ts, with the shared steps.

test.use({ intake: 'fresh' });
test.beforeEach(async ({ page }) => simulateSafeAreas(page));

// 3.5u: the bodyweight question is hidden until starting weights use it (HIDDEN_SCREENS in lib/intake/funnel.ts);
// the ruler stays in the code and this test comes back with the question.
test.skip('the ruler snaps every 0.5 and the unit flip equals the load.ts conversion @matrix', async ({ page }) => {
  await page.goto('./');
  await atStep(page, 'goal');
  // Straight to the bodyweight screen through the draft (the funnel resumes it).
  await page.evaluate(() => localStorage.setItem('anygym.intakeDraft', JSON.stringify({ step: 'bodyweight', answers: { goal: 'muscle', units: { weight: 'kg', distance: 'km', measure: 'cm', body: 'male' } } })));
  await page.reload();
  await atStep(page, 'bodyweight');
  await shot(page, 'bodyweight-untouched');
  const ruler = page.getByTestId('bodyweight-ruler');
  // A thumb drag of 7.4 ticks lands on a tick: 70 + 3.5 = 73.5 or the neighbour, always x.0 or x.5.
  const box = (await ruler.boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 40, y, { steps: 5 });
  await page.mouse.move(box.x + box.width / 2 - 89, y, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  const text = (await page.getByTestId('bw-value').textContent())!;
  const kg = Number(/^[\d.]+/.exec(text)![0]);
  expect(kg * 2).toBe(Math.round(kg * 2));
  expect(kg).toBeGreaterThan(70);
  expect(kg).toBeLessThan(76);
  // Settled exactly on the tick under the needle.
  const off = await ruler.evaluate((el) => el.scrollLeft);
  expect(off).toBe(((kg - 30) / 0.5) * 12);
  await shot(page, 'bodyweight');
  // Flip to pounds and back: load.ts convertBodyweight (snapped to 0.5).
  await page.getByTestId('bw-unit').getByRole('radio', { name: 'Pounds' }).tap();
  const lb = Math.round((kg / 0.45359237) * 2) / 2;
  await expect(page.getByTestId('bw-value')).toHaveText(new RegExp(`^${lb.toFixed(1).replace('.', '\\.')}\\s*lb$`));
  await page.getByTestId('bw-unit').getByRole('radio', { name: 'Kilograms' }).tap();
  const back = Math.round(lb * 0.45359237 * 2) / 2;
  await expect(page.getByTestId('bw-value')).toHaveText(new RegExp(`^${back.toFixed(1).replace('.', '\\.')}\\s*kg$`));
  await cta(page).tap();
  await atStep(page, 'about');
  // Height: two wheels in feet and inches, the toggle converts through load.ts.
  await page.getByTestId('height-unit').getByRole('radio', { name: 'Feet and inches' }).tap();
  await expect(page.getByTestId('wheel-ft')).toBeVisible();
  await expect(page.getByTestId('wheel-in')).toBeVisible();
  await page.getByTestId('wheel-in').focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
  await expect(page.getByTestId('wheel-in')).toHaveAttribute('aria-valuetext', '10 in');
  await shot(page, 'about');
  await page.getByTestId('height-unit').getByRole('radio', { name: 'Centimeters' }).tap();
  await expect(page.getByTestId('wheel-cm')).toHaveAttribute('aria-valuetext', '178 cm');
});

for (const [locale, weight, distance, measure] of [
  ['en-US', 'lb', 'miles', 'inches'],
  ['fr-FR', 'kg', 'km', 'cm'],
] as const) {
  test.describe(`phone region ${locale}`, () => {
    test.use({ locale });
    test(`units are preselected from the region: ${weight}, ${distance}, ${measure} @matrix`, async ({ page }) => {
      await page.goto('./');
      await page.getByTestId('q-goal-strength').tap();
      // PLAN 3.3a: the goal takes up to 2, so it has Continue (was auto advance).
      await cta(page).tap();
      await atStep(page, 'units');
      for (const [id, name] of [
        ['units-weight', weight],
        ['units-distance', distance],
        ['units-measure', measure],
      ] as const)
        await expect(page.getByTestId(id).getByRole('radio', { name })).toHaveAttribute('aria-checked', 'true');
      // No body is implied from the region: unpicked, and Continue still works.
      await expect(page.getByTestId('units-body').getByRole('radio', { checked: true })).toHaveCount(0);
      await expect(cta(page)).toBeEnabled();
      await shot(page, `units-${locale}`);
      await cta(page).tap();
      await atStep(page, 'focus');
    });
  });
}

test('B3: 4 days then 3 weekdays: the weekdays screen says so and waits for the fourth, the reveal repeats the 4, every workout shows @matrix', async ({ page }) => {
  await onAMonday(page);
  await drafted(page, 'weekdays', { goal: 'muscle', days: 4, place: 'full', experience: '3y', units: US });
  // PLAN 3.3a round 3: one prompt: the why says what it is for, the grey button says how many.
  await expect(page.getByTestId('why')).toHaveText('Choose a schedule that fits your life.');
  // 3.6f: the weekday chips appear after choosing "Same days each week".
  await chooseSchedule(page, 'fixed');
  await expect(page.getByTestId('cta-reason')).toHaveText('Pick 4, or Skip to stay flexible');
  await expect(page.getByTestId('weekday-count')).toHaveText('');
  const before = await cta(page).boundingBox();
  for (const d of ['mon', 'wed', 'fri']) await page.getByTestId(`q-weekdays-${d}`).tap();
  await expect(page.getByTestId('weekday-count')).toHaveText('That is 3 days. You said 4.');
  // 3.6f round 3: a fixed schedule has one weekday for each plan day, so Continue waits for the fourth (Skip stays flexible).
  await expect(cta(page)).toBeDisabled();
  await expect(page.getByTestId('cta-reason')).toHaveText('Pick 4, or Skip to stay flexible');
  await page.getByTestId('q-weekdays-sat').tap();
  await expect(page.getByTestId('weekday-count')).toHaveText('');
  await expect(cta(page)).toBeEnabled();
  expect(await cta(page).boundingBox()).toEqual(before);
  await shot(page, 'weekdays-count');
  // The funnel saves each answer in the next task after the screen shows it; leaving before that save
  // lands drops the fourth day (a reload or a kill within a few ms is not what this checks). Wait for the saved draft.
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('anygym.intakeDraft') ?? '{}').answers?.weekdays?.length)).toBe(4);
  // Jump to the reveal while no intake screen is open: an open one reads the draft and writes its own step
  // back on the next task (IntakeScreen's save), which raced this edit on slower phones.
  await page.goto('./#/settings');
  await expect(intake(page)).toHaveCount(0);
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('anygym.intakeDraft')!);
    d.step = 'reveal';
    localStorage.setItem('anygym.intakeDraft', JSON.stringify(d));
  });
  await page.goto('./#/welcome');
  await page.reload();
  await atStep(page, 'reveal');
  // PLAN 3.5: no curated 4 day plan, so Your plan is built with the 4 days asked for; the 4 weekdays lay out Day 1 to 4.
  const rows = page.getByTestId('reveal-week').getByRole('listitem');
  await expect(rows).toHaveCount(4);
  // With one weekday for each day the rows carry the weekdays (the fourth day is Saturday), never a bare "Day 4".
  await expect(rows.nth(3)).toContainText('Sat');
  await expect(rows.nth(3)).toContainText('Lower B');
  await expect(page.getByTestId('reveal-reason')).toContainText('4 days');
});

test('rule (f): under a grey Continue the reason and the note both show; nothing moves when it turns valid @matrix', async ({ page }) => {
  // PLAN 3.3a round 2: focus is optional now; About still waits for one answer.
  await drafted(page, 'about', { goal: 'muscle', units: US });
  const bar = page.getByTestId('intake-cta');
  await expect(cta(page)).toBeDisabled();
  await expect(cta(page)).toHaveText('Continue');
  await expect(page.getByTestId('cta-reason')).toHaveText('Add one, or skip');
  await expect(bar.getByText('Stays on this phone.')).toBeVisible();
  const before = await cta(page).boundingBox();
  await page.getByTestId('name-input').fill('Sam');
  await expect(cta(page)).toBeEnabled();
  await expect(cta(page)).toHaveText('Continue');
  await expect(page.getByTestId('cta-reason')).toHaveText('');
  await expect(bar.getByText('Stays on this phone.')).toBeVisible();
  expect(await cta(page).boundingBox()).toEqual(before);
});

test('130% text on the SE: the button keeps its size and place when the reason goes', async ({ page }) => {
  test.skip(test.info().project.name !== 'iPhone SE', 'SE only');
  await page.goto('./');
  await atStep(page, 'goal');
  await page.evaluate(() => localStorage.setItem('anygym.intakeDraft', JSON.stringify({ step: 'equipment', answers: { goal: 'muscle', units: { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' }, place: 'home', equipmentFor: 'home', equipment: ['dumbbells'] } })));
  await page.reload();
  await atStep(page, 'equipment');
  await text130(page);
  await expect(cta(page)).toBeDisabled();
  const grey = (await cta(page).boundingBox())!;
  for (const [k, v] of [['min', '10'], ['max', '40'], ['step', '10']] as const) await page.getByTestId(`range-${k}`).fill(v);
  await expect(cta(page)).toBeEnabled();
  await text130(page);
  const valid = (await cta(page).boundingBox())!;
  expect(valid.height).toBe(grey.height);
  expect(valid.y).toBe(grey.y);
});

test('P4: favorites sit on the cardio screen, shown once a feeling is picked; None hides them @matrix', async ({ page }) => {
  await drafted(page, 'cardio', { goal: 'muscle', units: US });
  // PLAN 3.3a round 2 (B6): optional now.
  await expect(cta(page)).toBeEnabled();
  await expect(page.getByTestId('q-cardioFavorites')).toHaveCount(0);
  await page.getByTestId('q-cardio-love').tap();
  // No auto advance here: there is more to pick.
  await page.waitForTimeout(400);
  await atStep(page, 'cardio');
  await page.getByTestId('q-cardioFavorites-bike').tap();
  await shot(page, 'cardio-favorites');
  await checkLayout(page, { primary: cta(page) });
  await cta(page).tap();
  await atStep(page, 'easyOn');
  const d = await page.evaluate(() => JSON.parse(localStorage.getItem('anygym.intakeDraft')!).answers);
  expect(d).toMatchObject({ cardio: 'love', cardioFavorites: ['bike'] });
  await backButton(page).tap();
  await page.getByTestId('q-cardio-none').tap();
  await expect(page.getByTestId('q-cardioFavorites')).toHaveCount(0);
});

test('B4: love and never share one optional screen and stay separate answers', async ({ page }) => {
  await drafted(page, 'exercises', { goal: 'muscle', units: US, experience: '3y' });
  await expect(cta(page)).toBeEnabled();
  // 3.5f: the screen opens on the swipe cards; the searchable lists are one tap away.
  await page.getByTestId('ex-mode').getByRole('radio', { name: /Love/ }).tap();
  // 3.5f round 3 (M12): a gym with no gear lists every move under "Needs other gear" (q-love-other).
  const love = page.locator('[data-testid="q-love"], [data-testid="q-love-other"]').getByRole('button').first();
  const name = (await love.textContent())!;
  await love.tap();
  await page.getByTestId('ex-mode').getByRole('radio', { name: /Never/ }).tap();
  // What is loved is not offered as never.
  await expect(page.locator('[data-testid="q-never"], [data-testid="q-never-other"]').getByRole('button', { name, exact: true })).toHaveCount(0);
  await page.locator('[data-testid="q-never"], [data-testid="q-never-other"]').getByRole('button').first().tap();
  await expect(page.getByTestId('ex-mode')).toContainText('Love (1)');
  await expect(page.getByTestId('ex-mode')).toContainText('Never (1)');
  await shot(page, 'exercises');
  // The draft is saved a moment after the tap: wait for it, never read it early.
  const draft = () => page.evaluate(() => JSON.parse(localStorage.getItem('anygym.intakeDraft')!).answers);
  await expect.poll(async () => [(await draft()).love?.length, (await draft()).never?.length]).toEqual([1, 1]);
  const d = await draft();
  expect(d.love[0]).not.toBe(d.never[0]);
});

// 3.5u: the bodyweight question is hidden until starting weights use it (HIDDEN_SCREENS in lib/intake/funnel.ts);
// the ruler stays in the code and this test comes back with the question.
test.skip('B5: a tap confirms the shown value on the ruler and on the wheels; nothing unconfirmed is saved @matrix', async ({ page }) => {
  await drafted(page, 'bodyweight', { goal: 'muscle', units: US });
  await expect(page.getByText('Slide or tap to confirm')).toBeVisible();
  // PLAN 3.3a round 2 (B6): optional, so Continue is on; nothing unconfirmed is saved still.
  await expect(cta(page)).toBeEnabled();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('anygym.intakeDraft')!).answers.bodyweight ?? null)).toBeNull();
  await page.getByTestId('bodyweight-ruler').tap();
  await expect(page.getByTestId('bw-value')).toHaveText(/^155\.0\s*lb$/);
  await expect(cta(page)).toBeEnabled();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('anygym.intakeDraft')!).answers.bodyweight)).toEqual({ value: 155, unit: 'lb' });
  await cta(page).tap();
  await atStep(page, 'about');
  await expect(page.getByText('Spin or tap to confirm')).toBeVisible();
  const wheel = page.getByTestId('wheel-in');
  // A raw tap at a point: wait out the page transition first (its snapshot takes the hit).
  await page.waitForFunction(() => !document.documentElement.dataset.nav);
  await wheel.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const box = (await wheel.boundingBox())!;
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await expect(cta(page)).toBeEnabled();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('anygym.intakeDraft')!).answers.height)).toEqual({ unit: 'in', ft: 5, in: 7 });
  await checkLayout(page, { primary: cta(page) });
  await shot(page, 'about-picked');
});

test('B7: About says what the name is for and shows when the limit is reached', async ({ page }) => {
  await drafted(page, 'about', { goal: 'muscle', units: US });
  await expect(page.getByTestId('name-hint')).toHaveText('Shown on your profile. Optional.');
  await expect(page.getByText(/Not used yet|Saved for later/)).toHaveCount(0);
  await expect(page.getByTestId('skip-rest')).toHaveCount(0);
  // PLAN YOU1: 24, the same limit as the You tab's Name row.
  await page.getByTestId('name-input').fill('x'.repeat(24));
  await expect(page.getByTestId('name-hint')).toHaveText("That's the limit: 24 letters.");
  await cta(page).tap();
  await atStep(page, 'reveal');
  await page.goto('./#/settings');
  await expect(page.getByTestId('profile-name')).toContainText('x'.repeat(24));
});

test('P1 P9 P10 (M13: the selected toggle is an ice line); the body starts unpicked; Units fits the SE with no fade over it', async ({ page }) => {
  await drafted(page, 'units', { goal: 'muscle', units: { weight: 'lb', distance: 'mi', measure: 'in' } });
  await expect(page.getByText('Which body should the muscle map show?')).toBeVisible();
  // PLAN M13 (Monolith): the pick is an ice line under the word, never a filled pill.
  const pill = await page.getByTestId('units-weight').locator('[data-pill]').evaluate((el) => ({ h: el.getBoundingClientRect().height, image: getComputedStyle(el).backgroundImage }));
  expect(pill.h).toBeLessThanOrEqual(3);
  expect(pill.image).toBe('none');
  await expect(page.getByTestId('units-body').getByRole('radio', { checked: true })).toHaveCount(0);
  await expect(cta(page)).toBeEnabled();
  await checkLayout(page, { primary: cta(page) });
  if (test.info().project.name === 'iPhone SE') expect(await intake(page).getAttribute('data-more')).toBeNull();
  await shot(page, 'units');
  // Unpicked stays unpicked: the muscle map keeps its default, nothing stored.
  await cta(page).tap();
  await atStep(page, 'focus');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('anygym.intakeDraft')!).answers.units.body ?? null)).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('anygym.muscleBody'))).toBeNull();
});

test('P2: the pinned button sits at one height on Units, Focus, Equipment, Cardio and the reveal', async ({ page }) => {
  await page.goto('./');
  await atStep(page, 'goal');
  const open = async (step: string, answers: Record<string, unknown>) => {
    await page.evaluate(([st, a]) => localStorage.setItem('anygym.intakeDraft', JSON.stringify({ step: st, answers: a })), [step, answers] as const);
    await page.reload();
    await atStep(page, step);
  };
  const at: Record<string, number> = {};
  for (const [step, extra] of [
    ['units', {}],
    ['focus', {}],
    ['cardio', {}],
    ['equipment', { place: 'hotel', equipmentFor: 'hotel', equipment: ['treadmill'] }],
  ] as const) {
    await open(step, { goal: 'muscle', units: US, ...extra });
    at[step] = (await cta(page).boundingBox())!.y;
  }
  await open('reveal', { goal: 'muscle', days: 5, place: 'full', units: US });
  at.reveal = (await revealPrimary(page).boundingBox())!.y;
  expect(new Set(Object.values(at)).size, JSON.stringify(at)).toBe(1);
});

test('P1: unpicked says it is optional; the muscle map never asks (M19d: the body is chosen here or on You) @matrix', async ({ page }) => {
  await drafted(page, 'units', { goal: 'muscle', units: { weight: 'lb', distance: 'mi', measure: 'in' } });
  await expect(page.getByTestId('units-body-hint')).toHaveText('Optional. You can change this in Settings.');
  await checkLayout(page, { primary: cta(page) });
  if (test.info().project.name === 'iPhone SE') expect(await intake(page).getAttribute('data-more')).toBeNull();
  // Past the funnel, no body picked: the map shows the default body and asks nothing.
  await page.evaluate(() => {
    localStorage.setItem('anygym.intakeDone', '1');
    localStorage.removeItem('anygym.intakeDraft');
    localStorage.removeItem('anygym.muscleBodyAsked');
  });
  await page.goto('about:blank');
  await quickWith(page, [['bench', 'Dumbbell Bench Press']]);
  await openInfo(page, 'Dumbbell Bench Press');
  await expect(page.getByTestId('muscle-pair').first()).toBeAttached();
  await expect(page.getByTestId('body-ask')).toHaveCount(0);
  await expect(page.getByText(/Which body should the map show/)).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('anygym.muscleBody'))).toBeNull();
});
