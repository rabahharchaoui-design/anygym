import { expect, test } from './fixtures';
import { atStep, cta, drafted, onAMonday, revealPrimary, shot, toEquipment, US } from './helpers/intakeFunnel';
import { checkLayout, simulateSafeAreas } from './helpers/layout';
import { dbAll } from './workout-helpers';

// PLAN 3.3 (SPEC 14), the intake funnel: the equipment screen (ranges, labels), the no plan notice, and what the reveal says and does.
// The rules the whole funnel follows are in helpers/intakeFunnel.ts, with the shared steps.

test.use({ intake: 'fresh' });
test.beforeEach(async ({ page }) => simulateSafeAreas(page));

test('home with Dumbbells asks for the range: Continue waits, only what was typed is stored @matrix', async ({ page }) => {
  await toEquipment(page, { units: { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' }, place: 'home', equipmentFor: 'home', equipment: [] });
  await expect(page.getByTestId('dumbbell-range')).toHaveCount(0);
  await expect(cta(page)).toBeEnabled();
  await page.getByTestId('equip-dumbbells').tap();
  await expect(page.getByTestId('dumbbell-range')).toContainText('in lb');
  await expect(cta(page)).toBeDisabled();
  await page.getByTestId('range-min').fill('40');
  await page.getByTestId('range-max').fill('10');
  await page.getByTestId('range-step').fill('5');
  await expect(page.getByTestId('range-note')).toHaveText('Heaviest: must not be under the lightest.');
  await expect(cta(page)).toBeDisabled();
  await page.getByTestId('range-min').fill('10');
  await page.getByTestId('range-max').fill('40');
  await expect(cta(page)).toBeEnabled();
  await checkLayout(page, { primary: cta(page) });
  await shot(page, 'equipment-range');
  // Turned off: no question, nothing stored.
  await page.getByTestId('equip-dumbbells').tap();
  await expect(page.getByTestId('dumbbell-range')).toHaveCount(0);
  await page.getByTestId('equip-dumbbells').tap();
  await expect(cta(page)).toBeDisabled();
  await page.getByTestId('range-min').fill('10');
  await page.getByTestId('range-max').fill('40');
  await page.getByTestId('range-step').fill('10');
  await cta(page).tap();
  // PLAN 3.5: home gets a plan now: no notice.
  await atStep(page, 'style');
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('anygym.intakeDraft')!);
    d.step = 'reveal';
    localStorage.setItem('anygym.intakeDraft', JSON.stringify(d));
  });
  await page.reload();
  await atStep(page, 'reveal');
  await expect.poll(async () => (await dbAll(page, 'gyms'))[0]?.dumbbellRange).toEqual({ min: 10, max: 40, step: 10 });
});

test('B1 B2 (PLAN 3.5): a race goal gets Your plan built from the answers: the check, at most two lines, length matches the workout @matrix', async ({ page }) => {
  await drafted(page, 'reveal', { goal: 'race', days: 3, minutes: 45, place: 'full', easyOn: ['knees'], experience: '3y', units: US });
  // No curated plan is a race plan for 3 days and 45 min: the generator builds one, and says only what it did.
  await expect(page.getByRole('heading', { name: 'Your plan' })).toBeVisible();
  await expect(page.getByTestId('reveal-check')).toBeVisible();
  // 3.5u: Looks good, and the length is checked on Today's day card.
  await expect(revealPrimary(page)).toHaveText('Looks good');
  await expect(page.getByTestId('reveal-reason')).toHaveText(/^Built around your race training: 3 days, about \d+ min, full gym, easy on knees\.$/);
  await expect(page.getByTestId('reveal-card')).not.toContainText("aren't built in yet");
  const reason = page.getByTestId('reveal-reason');
  const lines = await reason.evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)));
  expect(lines).toBeLessThanOrEqual(page.viewportSize()!.width < 375 ? 3 : 2);
  await shot(page, 'reveal-generated-race');
  const rows = page.getByTestId('reveal-week').getByRole('listitem');
  await expect(rows).toHaveCount(3);
  if (page.viewportSize()!.width >= 375) {
    const heights = await rows.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
    expect(new Set(heights).size).toBe(1);
  }
  // The curated plans that fit stay one tap away.
  await page.getByTestId('reveal-plan-five-day-split').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('reveal-plan-five-day-split')).toBeInViewport({ ratio: 1 });
  const minutes = /~(\d+) min/.exec((await rows.first().textContent())!)![1]!;
  await revealPrimary(page).tap();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.getByTestId('day-card-title')).toContainText(`~${minutes} min`);
});

// 3.5u (supersedes B2): the reveal has one action, Looks good, which lands on Today; the quick
// workout at the minutes picked is Today's "Got 30 min?" card, never a start from the intake.
test('B2 (3.5u): a 30 minute pick has one action, Looks good; Today offers the 30 min quick workout @matrix', async ({ page }) => {
  await drafted(page, 'reveal', { goal: 'muscle', days: 5, minutes: 30, place: 'full', units: US });
  await expect(revealPrimary(page)).toHaveText('Looks good');
  await expect(page.getByTestId('reveal-secondary')).toHaveCount(0);
  await checkLayout(page, { primary: revealPrimary(page) });
  await shot(page, 'reveal-30');
  await revealPrimary(page).tap();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.getByTestId('build-card')).toContainText('Got 30 min?');
  expect(await dbAll(page, 'planState')).toHaveLength(1);
  expect(await dbAll(page, 'sessions')).toEqual([]);
});

// 3.5u (supersedes B2): brand new gets the same one action; the quick workout is on Today.
test('B2 (3.5u): brand new has one action, Looks good; nothing starts', async ({ page }) => {
  await drafted(page, 'reveal', { goal: 'muscle', days: 5, place: 'full', experience: 'new', units: US });
  await expect(revealPrimary(page)).toHaveText('Looks good');
  await expect(page.getByTestId('reveal-secondary')).toHaveCount(0);
  // TF1 decision 9 (the owner, Dec 20): no longer the Classic 5 Day Split; a plan built for a beginner.
  await expect(page.getByTestId('reveal-reason')).toContainText('Built to add muscle');
  await expect(page.getByTestId('reveal-plan-five-day-split')).toHaveCount(0);
  await revealPrimary(page).tap();
  await expect(page).toHaveURL(/#\/$/);
  expect(await dbAll(page, 'sessions')).toEqual([]);
});

test('P2: equipment that is on shows a small check; turning it on moves nothing', async ({ page }) => {
  // PLAN 3.3a supersedes the chip: a picture tile whose check badge sits on the drawing's corner.
  await drafted(page, 'equipment', { goal: 'muscle', units: US, place: 'hotel', equipmentFor: 'hotel', equipment: ['treadmill'] });
  const chip = page.getByTestId('equip-flat_bench');
  const label = chip.getByText('Flat bench', { exact: true });
  const check = chip.locator('svg[data-check]');
  await chip.scrollIntoViewIfNeeded();
  await expect(check).toHaveCSS('opacity', '0');
  const before = await label.boundingBox();
  await chip.tap();
  await expect(check).toHaveCSS('opacity', '1');
  // Polled: the press scale (0.96) eases back after the tap.
  await expect.poll(() => label.boundingBox()).toEqual(before);
});

// 3.5u (supersedes P7): the notice no longer starts a quick workout, so it has one action that keeps going.
test('P7 (3.5u): the notice has one action, Keep going', async ({ page }) => {
  await drafted(page, 'noPlan', { goal: 'muscle', units: US, place: 'home', equipmentFor: 'home', equipment: [] });
  await expect(page.getByTestId('noplan-cta').getByRole('button')).toHaveText(['Keep going']);
});

// 3.5u: the gym is saved by the reveal; Looks good lands on Today.
test('B3 (PLAN 3.5): a hotel with only dumbbells and a treadmill gets a plan, so no notice; the gym is saved @matrix', async ({ page }) => {
  await drafted(page, 'equipment', { goal: 'muscle', units: US, place: 'hotel', equipmentFor: 'hotel', equipment: ['dumbbells', 'treadmill'] });
  await cta(page).tap();
  await atStep(page, 'style');
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('anygym.intakeDraft')!);
    d.step = 'reveal';
    localStorage.setItem('anygym.intakeDraft', JSON.stringify(d));
  });
  await page.reload();
  await atStep(page, 'reveal');
  await expect(page.getByRole('heading', { name: 'Your plan' })).toBeVisible();
  await revealPrimary(page).tap();
  await expect(page).toHaveURL(/#\/$/);
  expect(await dbAll(page, 'gyms')).toMatchObject([{ type: 'hotel', equipment: ['dumbbells', 'treadmill'] }]);
  expect(await page.evaluate(() => localStorage.getItem('anygym.intakeDraft'))).toBeNull();
});

test('P8: an error names its own field; a step that misses the heaviest is flagged; empty fields show no example number (G1b)', async ({ page }) => {
  await drafted(page, 'equipment', { goal: 'muscle', units: US, place: 'home', equipmentFor: 'home', equipment: ['dumbbells'] });
  // G1b (Dec 13): no example number: an empty rack field is plainly empty.
  for (const k of ['min', 'max', 'step']) expect((await page.getByTestId(`range-${k}`).getAttribute('placeholder')) ?? '').not.toMatch(/\d/);
  await expect(page.getByTestId('range-min')).toHaveValue('');
  await expect(cta(page)).toBeDisabled();
  await page.getByTestId('range-min').fill('5');
  await page.getByTestId('range-max').fill('50');
  await page.getByTestId('range-step').fill('abc');
  await expect(page.getByTestId('range-note')).toHaveText('Goes up by: type a number.');
  await expect(page.getByTestId('range-step')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByTestId('range-min')).not.toHaveAttribute('aria-invalid', 'true');
  await page.getByTestId('range-max').fill('52');
  await page.getByTestId('range-step').fill('5');
  await expect(page.getByTestId('range-note')).toHaveText('Goes up by: never lands on the heaviest.');
  await expect(cta(page)).toBeDisabled();
  await shot(page, 'range-error');
  await page.getByTestId('range-max').fill('50');
  await expect(page.getByTestId('range-note')).toHaveText('');
  await expect(cta(page)).toBeEnabled();
});

test('P13: outdoors asks only about pull up bars and bands; full gym labels never break mid word @matrix', async ({ page }) => {
  await drafted(page, 'equipment', { goal: 'muscle', units: US, place: 'outdoors', equipmentFor: 'outdoors', equipment: [] });
  await expect(page.getByRole('heading', { name: 'What does your gym have?' })).toBeVisible();
  await expect(page.getByTestId('equipment').locator('li')).toHaveCount(2);
  await expect(page.getByTestId('equip-pull_up_bar')).toBeVisible();
  await expect(page.getByTestId('equip-resistance_bands')).toBeVisible();
  await page.goto('./#/settings');
  await page.goto('./#/welcome');
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('anygym.intakeDraft')!);
    d.answers.place = 'full';
    d.answers.equipmentFor = 'full';
    d.answers.equipment = ['barbell_rack'];
    localStorage.setItem('anygym.intakeDraft', JSON.stringify(d));
  });
  await page.reload();
  await atStep(page, 'equipment');
  await expect(page.getByTestId('equip-hyperextension_bench')).toHaveText('Back extension bench');
  // Every word fits its chip: nothing wider than its box.
  const broken = await page.evaluate(() =>
    // PLAN 3.3a: only spans with words (a tile's picture span holds none).
    [...document.querySelectorAll('[data-testid^="equip-"] span')]
      .filter((el) => (el.textContent ?? '').trim().length > 0)
      .filter((el) => (el as HTMLElement).scrollWidth > (el as HTMLElement).clientWidth + 1 || (el.textContent ?? '').split(' ').some((w) => {
        const r = document.createRange();
        const t = el.firstChild!;
        const start = t.textContent!.indexOf(w);
        r.setStart(t, start);
        r.setEnd(t, start + w.length);
        const rects = [...r.getClientRects()].filter((x) => x.width > 0);
        return new Set(rects.map((x) => Math.round(x.top))).size > 1;
      }))
      .map((el) => el.textContent),
  );
  expect(broken).toEqual([]);
  await shot(page, 'equipment-soft');
});

test('P14: on the reveal the check finishes by 900 ms beside the title; weekdays show when the count matches @matrix', async ({ page }) => {
  await onAMonday(page);
  await drafted(page, 'reveal', { goal: 'muscle', days: 5, place: 'full', weekdays: ['mon', 'tue', 'wed', 'thu', 'fri'], units: US });
  const end = await page.getByTestId('reveal-check').evaluate((svg) =>
    Math.max(...[...svg.querySelectorAll('*')].flatMap((el) => el.getAnimations().map((a) => Number(a.effect!.getComputedTiming().endTime)))),
  );
  expect(end).toBeGreaterThan(0);
  expect(end).toBeLessThanOrEqual(900);
  const check = (await page.getByTestId('reveal-check').boundingBox())!;
  const title = (await page.getByRole('heading', { name: 'Your plan' }).boundingBox())!;
  expect(check.x + check.width).toBeLessThanOrEqual(title.x);
  await expect(page.getByTestId('reveal-week').getByRole('listitem').first()).toContainText('Mon');
  // Day 5 and the alternatives can be reached.
  const alt = page.getByTestId('reveal-plan-six-week-volume');
  await alt.scrollIntoViewIfNeeded();
  await expect(alt).toBeInViewport();
  await checkLayout(page, { primary: revealPrimary(page) });
  await shot(page, 'reveal-weekdays');
});

test('P5: the no plan notice keeps one line about the profile', async ({ page }) => {
  await drafted(page, 'noPlan', { goal: 'muscle', units: US, place: 'home', equipmentFor: 'home', equipment: [] });
  await expect(page.getByText(/kept either way/)).toHaveCount(0);
});
