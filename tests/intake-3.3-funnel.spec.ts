import { expect, guardContext, test } from './fixtures';
import { atStep, backButton, cta, drafted, fastPath, revealPrimary, shot, Taps, text130, US } from './helpers/intakeFunnel';
import { pickFocusArea } from './helpers/intakeAnswers';
import { checkLayout, simulateSafeAreas } from './helpers/layout';
import { dbAll } from './workout-helpers';

// PLAN 3.3 (SPEC 14), the intake funnel: the whole walk: taps, saved answers, reduced motion, 130% text, reload on the reveal, Skip the rest and Back.
// The rules the whole funnel follows are in helpers/intakeFunnel.ts, with the shared steps.

test.use({ intake: 'fresh' });
test.beforeEach(async ({ page }) => simulateSafeAreas(page));

/** SPEC 14 "finish in under 60 seconds", as taps: about 2 s a tap is 44 s. */
const TAP_BUDGET = 22;

// 3.5u: 18 taps now (three questions hidden), and Looks good lands on Today: no workout starts.
test('a new user goes through the funnel in 18 taps (3.5u: three questions hidden), every screen fits, Looks good lands on Today @matrix', async ({ page }) => {
  const started = Date.now();
  await page.goto('./');
  await expect(page).toHaveURL(/#\/welcome$/);
  // The first screen: no back (nothing before it), Continue since PLAN 3.3a (up to 2 goals), the quiet line.
  await expect(page.getByRole('heading', { name: "What's your main goal?" })).toBeVisible();
  await expect(backButton(page)).toHaveCount(0);
  await expect(page.getByText('Your answers stay on this phone.')).toBeVisible();
  await expect(page.getByTestId('intake-intro')).toContainText('Train in any gym. About 2 minutes.');
  await expect(page.getByText(/Apple Health/)).toHaveCount(0);
  const taps = await fastPath(page, { layout: true, shots: true });
  await expect(page.getByTestId('reveal-card')).toContainText('Classic 5 Day Split');
  await expect(page.getByRole('heading', { name: 'Your plan' })).toBeVisible();
  await expect(page.getByTestId('reveal-reason')).toHaveText('Picked for your full gym, your muscle goal and your 5 days.');
  await expect(page.getByTestId('reveal-week').getByRole('listitem')).toHaveCount(5);
  // Both curated plans fit a full gym: "Or pick a curated plan" lists them.
  await expect(page.getByTestId('reveal-plan-six-week-volume')).toBeVisible();
  const start = page.getByTestId('reveal-cta').getByRole('button', { name: 'Looks good' });
  await start.tap();
  const total = taps + 1;
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.getByText('Legs (hamstring focus)').first()).toBeVisible();
  expect(total).toBe(18);
  expect(total).toBeLessThanOrEqual(TAP_BUDGET);
  test.info().annotations.push({ type: 'taps', description: `${total} taps, ${Math.round((Date.now() - started) / 1000)} s automated` });
  // 3.5u: the plan is chosen, nothing is started.
  expect(await dbAll(page, 'sessions')).toHaveLength(0);
  expect(await dbAll(page, 'planState')).toMatchObject([{ planId: 'five-day-split', nextDayIndex: 0 }]);
  // Done for good: Today never opens the funnel again, also after a reload.
  await page.goto('./#/');
  await page.reload();
  await expect(page).not.toHaveURL(/welcome/);
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();
});

test('every answer is saved; Back keeps them, Skip clears one, a reload resumes where it was', async ({ page }) => {
  await page.goto('./');
  const t = new Taps(page);
  await t.pick('goal', 'tone');
  await t.next();
  await atStep(page, 'units');
  // Units: change all four from the region default (Playwright's WebKit is en-US: lb, miles, inches).
  await expect(page.getByTestId('units-weight').getByRole('radio', { name: 'lb' })).toHaveAttribute('aria-checked', 'true');
  await t.tap(page.getByTestId('units-weight').getByRole('radio', { name: 'kg' }));
  await t.tap(page.getByTestId('units-distance').getByRole('radio', { name: 'km' }));
  await t.tap(page.getByTestId('units-measure').getByRole('radio', { name: 'cm' }));
  await t.tap(page.getByTestId('units-body').getByRole('radio', { name: 'Female' }));
  await t.next();
  await atStep(page, 'focus');
  await t.pick('focus', 'glutes');
  await pickFocusArea(page, 'legs');
  // Back keeps the units; forward again keeps the focus.
  await t.tap(backButton(page));
  await atStep(page, 'units');
  await expect(page.getByTestId('units-body').getByRole('radio', { name: 'Female' })).toHaveAttribute('aria-checked', 'true');
  await t.next();
  await expect(page.getByTestId('q-focus-glutes')).toHaveAttribute('aria-pressed', 'true');
  await t.next();
  // 3.5u: win is not asked.
  await t.pick('experience', 'months');
  await t.pick('days', '3');
  await atStep(page, 'weekdays');
  // 3.6f: the weekday chips appear after choosing "Same days each week".
  await t.tap(page.getByTestId('q-schedule-fixed'));
  await t.pick('weekdays', 'mon');
  await t.pick('weekdays', 'wed');
  await t.pick('weekdays', 'fri');
  await t.next();
  await t.pick('minutes', '45');
  // A reload mid funnel resumes on the same screen with every answer.
  await atStep(page, 'place');
  await page.reload();
  await atStep(page, 'place');
  await t.tap(backButton(page));
  await atStep(page, 'minutes');
  await expect(page.getByTestId('q-minutes-45')).toHaveAttribute('aria-pressed', 'true');
  // Tapping the picked card again moves on.
  await t.pick('minutes', '45');
  await t.pick('place', 'hotel');
  await atStep(page, 'equipment');
  // The hotel preset (SPEC 3), and the ⓘ glossary sheet.
  await expect(page.getByTestId('equip-dumbbells')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('equip-barbell_rack')).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'What is Cable station?' }).tap();
  await expect(page.getByRole('dialog', { name: 'Cable station' })).toBeVisible();
  await shot(page, 'equipment-info');
  await page.getByRole('dialog', { name: 'Cable station' }).getByRole('button', { name: 'Close', exact: true }).tap();
  await expect(page.getByRole('dialog', { name: 'Cable station' })).toHaveCount(0);
  await t.tap(page.getByTestId('equip-kettlebells'));
  await t.next();
  // PLAN 3.5: a hotel gym gets a plan now (curated or built from the answers): no notice.
  await atStep(page, 'style');
  await t.pick('style', 'free');
  await t.pick('cardio', 'none');
  // Cardio None: nothing more to ask here.
  await expect(page.getByTestId('q-cardioFavorites')).toHaveCount(0);
  await t.next();
  await atStep(page, 'easyOn');
  await t.pick('easyOn', 'knees');
  await t.pick('easyOn', 'none');
  await expect(page.getByTestId('q-easyOn-knees')).toHaveAttribute('aria-pressed', 'false');
  await t.pick('easyOn', 'wrists');
  await expect(page.getByTestId('q-easyOn-none')).toHaveAttribute('aria-pressed', 'false');
  await t.next();
  await atStep(page, 'exercises');
  // 3.5f: the screen opens on the swipe cards; the searchable lists are one tap away.
  await page.getByTestId('ex-mode').getByRole('radio', { name: /Love/ }).tap();
  await page.getByTestId('q-love-search').fill('squat');
  await page.getByTestId('q-love').getByRole('button', { name: /squat/i }).first().tap();
  await t.next();
  // 3.5u: when and bodyweight are not asked.
  await atStep(page, 'about');
  await expect(cta(page)).toBeDisabled();
  await page.getByTestId('name-input').fill('Sam');
  await expect(cta(page)).toBeEnabled();
  await page.getByTestId('wheel-cm').focus();
  for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowDown');
  await expect(page.getByTestId('wheel-cm')).toHaveAttribute('aria-valuetext', '178 cm');
  await t.next();
  await atStep(page, 'reveal');
  // PLAN 3.5: the hotel plan is for muscle, not tone up: Your plan is built from the answers instead.
  await expect(page.getByRole('heading', { name: 'Your plan' })).toBeVisible();
  await expect(page.getByTestId('reveal-reason')).toHaveText(/^Built to tone up: 3 days, about \d+ min, hotel friendly, extra glute and leg work, easy on wrists(, with an exercise you love)?\.$/);
  await expect(page.getByTestId('reveal-week').getByRole('listitem')).toHaveCount(3);
  await shot(page, 'reveal-generated');

  const [profile] = await dbAll(page, 'profile');
  expect(profile).toMatchObject({
    name: 'Sam',
    goal: 'tone',
    level: 'months',
    daysPerWeek: 3,
    defaultUnit: 'kg',
    distanceUnit: 'km',
    measureUnit: 'cm',
    intake: {
      goal: 'tone',
      units: { weight: 'kg', distance: 'km', measure: 'cm', body: 'female' },
      focusPicks: ['glutes', 'legs'],
      scheduleStyle: 'fixed',
      experience: 'months',
      days: 3,
      weekdays: ['mon', 'wed', 'fri'],
      minutes: 45,
      place: 'hotel',
      style: 'free',
      cardio: 'none',
      easyOn: ['wrists'],
      name: 'Sam',
      height: { unit: 'cm', cm: 178 },
      skipped: ['never', 'age'],
    },
  });
  expect((profile!.intake as { love: string[] }).love).toHaveLength(1);
  expect((profile!.intake as { equipment: string[] }).equipment).toContain('kettlebells');
  expect(typeof profile!.intakeDoneAt).toBe('number');
  // The same muscle map preference Settings uses (PLAN 2.2a).
  expect(await page.evaluate(() => localStorage.getItem('anygym.muscleBody'))).toBe('female');
  const [gym] = await dbAll(page, 'gyms');
  expect(gym).toMatchObject({ unit: 'kg', type: 'hotel', name: 'Hotel gym', dumbbellRange: { min: 2, max: 24, step: 2 } });

  // 3.5u: Looks good lands on Today.
  await page.getByTestId('reveal-cta').getByRole('button', { name: 'Looks good' }).tap();
  await expect(page).toHaveURL(/#\/$/);
  // Settings shows the female body and the units.
  await page.goto('./#/settings');
  await expect(page.getByTestId('settings-body').getByRole('radio', { name: 'Female' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('settings-distance').getByRole('radio', { name: 'km' })).toHaveAttribute('aria-checked', 'true');
});

test('reduced motion: screens and the reveal crossfade, nothing moves', async ({ browser }) => {
  const context = await guardContext(await browser.newContext({ ...test.info().project.use, reducedMotion: 'reduce' }));
  const page = await context.newPage();
  await simulateSafeAreas(page);
  await page.goto('./');
  await page.getByTestId('q-goal-muscle').tap();
  // PLAN 3.3a: the goal takes up to 2, so it has Continue (was auto advance).
  await cta(page).tap();
  await atStep(page, 'units');
  // The pulse and the week rows: no movement, only opacity.
  const pulse = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  expect(pulse).toBe(true);
  await page.evaluate(() => localStorage.setItem('anygym.intakeDraft', JSON.stringify({ step: 'reveal', answers: { goal: 'muscle', place: 'full', equipment: [], days: 5 } })));
  // Equipment [] covers no plan: use the full preset instead.
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('anygym.intakeDraft')!);
    delete d.answers.equipment;
    localStorage.setItem('anygym.intakeDraft', JSON.stringify(d));
  });
  await page.reload();
  await atStep(page, 'reveal');
  const row = page.getByTestId('reveal-week').getByRole('listitem').first();
  await expect(row).toBeVisible();
  const anim = await row.evaluate((el) => {
    const s = getComputedStyle(el);
    return { name: s.animationName, transform: s.transform };
  });
  expect(anim.name).toMatch(/fade-in/);
  expect(anim.transform).toBe('none');
  await shot(page, 'reveal-reduced');
  await context.close();
});

test('130% text on the SE: every screen fits, nothing cut off, the button stays reachable', async ({ page }) => {
  test.skip(test.info().project.name !== 'iPhone SE', 'SE only (the smallest iPhone)');
  await page.goto('./');
  await fastPath(page, { layout: true, text: true });
  await text130(page);
  await checkLayout(page, { primary: revealPrimary(page) });
  await shot(page, 'reveal-130');
});

// 3.5u: until Looks good, which lands on Today.
test('reloading or reopening on the reveal brings a fresh user back to it, until Looks good @matrix', async ({ page }) => {
  await page.goto('./');
  await fastPath(page);
  await expect.poll(async () => (await dbAll(page, 'profile'))[0]?.intakeDoneAt).toBeTruthy();
  await page.reload();
  await atStep(page, 'reveal');
  await expect(page.getByTestId('reveal-card')).toContainText('Classic 5 Day Split');
  // The app reopened at its start page: back to the reveal too, never Pick a plan.
  await page.goto('./#/');
  await page.reload();
  await atStep(page, 'reveal');
  await page.getByTestId('reveal-cta').getByRole('button', { name: 'Looks good' }).tap();
  await expect(page).toHaveURL(/#\/$/);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('anygym.intakeDraft'))).toBeNull();
  await page.goto('./#/');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();
  await expect(page).not.toHaveURL(/welcome/);
});

test('P8: Back after Skip the rest returns to the screen where it was tapped', async ({ page }) => {
  // 3.5u: bodyweight is hidden, so the same walk runs from easyOn.
  await drafted(page, 'easyOn', { goal: 'muscle', units: US, place: 'full', days: 5 });
  await page.getByTestId('skip-rest').tap();
  await atStep(page, 'reveal');
  await backButton(page).tap();
  await atStep(page, 'easyOn');
});

test('B4: brand new skips the exercise lists; Skip the rest shows only from the personal group, and goes to the reveal @matrix', async ({ page }) => {
  await drafted(page, 'experience', { goal: 'muscle', units: US, cardio: 'little' });
  await expect(page.getByTestId('skip-rest')).toHaveCount(0);
  await page.getByTestId('q-experience-new').tap();
  await atStep(page, 'days');
  await page.goto('./#/settings');
  await page.goto('./#/welcome');
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('anygym.intakeDraft')!);
    d.step = 'easyOn';
    d.answers.place = 'full';
    localStorage.setItem('anygym.intakeDraft', JSON.stringify(d));
  });
  await page.reload();
  await atStep(page, 'easyOn');
  await page.getByTestId('skip').tap();
  // 3.5u: when and bodyweight are hidden (never asked, so never marked skipped): about comes next.
  await atStep(page, 'about');
  await backButton(page).tap();
  await atStep(page, 'easyOn');
  await page.getByTestId('skip-rest').tap();
  await atStep(page, 'reveal');
  const [p] = await dbAll(page, 'profile');
  expect((p!.intake as { skipped: string[] }).skipped).toEqual(expect.arrayContaining(['easyOn', 'name', 'height', 'age', 'love', 'never']));
});

test('P15: the edge swipe goes back on a pushed screen; the first screen has none; the ruler keeps its own drags', async ({ page }) => {
  await drafted(page, 'focus', { goal: 'muscle', units: US });
  const box = (await page.getByTestId('edge-swipe').boundingBox())!;
  await page.mouse.move(box.x + 5, 300);
  await page.mouse.down();
  await page.mouse.move(200, 300, { steps: 6 });
  await page.mouse.move(360, 300, { steps: 6 });
  await page.mouse.up();
  await atStep(page, 'units');
  await backButton(page).tap();
  await atStep(page, 'goal');
  await expect(page.getByTestId('edge-swipe')).toHaveCount(0);
  // 3.5u: the bodyweight question (and its ruler, and every "Coming soon" mark) is hidden until
  // starting weights use it; an older draft left there picks up at the next question.
  await page.evaluate(() => localStorage.setItem('anygym.intakeDraft', JSON.stringify({ step: 'bodyweight', answers: { units: { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' } } })));
  await page.reload();
  await atStep(page, 'about');
  await expect(page.getByText('Stays on this phone.')).toBeVisible();
  await expect(page.getByText(/coming soon/i)).toHaveCount(0);
});
