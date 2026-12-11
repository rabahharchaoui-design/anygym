// PLAN Q7 (SPEC 20.3, 13.2, 13.4): Quick's end to end journeys, the one file that walks them whole.
// (a) Today, Quick, a target, Start, the first set logged, with history and without (3 taps to the set);
// (b) one long journey through every customization: a time, a target, a swap, a remove, two rows
//     reordered, the crunch out and the abs finisher on, an exercise added, a piece of gear off, Start:
//     the workout holds exactly the list's moves in the list's order with the lib's sets and reps, the
//     minutes shown before Start are the lib's for that list; the first set, Finish anyway, "Quick
//     workout" on the finish screen, and the plan has not moved;
// (c) the same long journey with Reduce Motion on.
// Each step is a screenshot at iPhone 15 Pro and iPhone SE size in reports/monolith/q7/.
// The single steps are proven one at a time in quick-q3bc (3 taps), quick-gestures-q4 (swipes) and
// quick-review-q5 (the list); this file proves they add up.
import { expect, test, type Page } from './fixtures';
import { shotIn } from './helpers/auditShot';
import { card, dbAll, dbPut, deckItems, pastIntake, PROFILE, pickTarget, quickListMinutes, startButton, threeTaps, usePlan, waitForTargets, type ListItem } from './helpers/quick';
import { stillBox, waitOutCloseGuard } from './helpers/touch';
import { bar185, checkCurrent, seedFinished, watchErrors } from './workout-helpers';

const SHOTS = 'reports/monolith/q7';
const ON = ['iPhone 15', 'iPhone SE'];
const only = () => test.skip(!ON.includes(test.info().project.name), 'iPhone 15 (Pro size) and iPhone SE');
// The Finish question is part of the journey: answered by hand (tests/fixtures.ts).
test.use({ finishAsk: 'ask' });

const rows = (page: Page) => page.getByTestId('review-row');
const rowIds = (page: Page) => rows(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-exercise')!));
const row = (page: Page, id: string) => page.locator(`[data-testid="review-row"][data-exercise="${id}"]`);

/** The list the app keeps for the open deck (sessionStorage), every item with its lib prescription. */
async function listItems(page: Page): Promise<ListItem[]> {
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('anygym.quickDeck'))).not.toBeNull();
  return page.evaluate(() => (JSON.parse(sessionStorage.getItem('anygym.quickDeck')!) as { deck: { items: ListItem[] } }).deck.items);
}

/** Logs the first set: the weight is set first when the row has none (Done on the picker as it opens). */
async function logFirstSet(page: Page, sessionId: string) {
  await expect(checkCurrent(page)).toBeVisible();
  if (!(await checkCurrent(page).isEnabled())) {
    await page.getByTestId('weight-cell').first().tap();
    const sheet = page.getByRole('dialog', { name: 'Pick the weight', exact: true });
    const done = sheet.getByRole('button', { name: 'Done', exact: true });
    await expect(done).toBeVisible();
    // A first time move has no weight yet: the first one on the wheel (a dumbbell, a stack).
    if (!(await done.isEnabled())) await sheet.getByRole('option').first().tap();
    await expect(done).toBeEnabled();
    await done.tap();
    await expect(sheet).toHaveCount(0);
  }
  await checkCurrent(page).tap();
  await expect.poll(async () => (await dbAll<{ sessionId: string }>(page, 'sets')).filter((s) => s.sessionId === sessionId).length).toBeGreaterThan(0);
}

const tag = (motion: boolean) => (motion ? '' : '-reduced');

/** (b) and (c): the long journey. */
async function longJourney(page: Page, motion: boolean) {
  const errors = watchErrors(page);
  const t = tag(motion);
  await usePlan(page);
  expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(!motion);
  // Today opens Quick on the intake's 30: picking 45 is the journey's first choice.
  await dbPut(page, { profile: [{ ...PROFILE, intake: { ...PROFILE.intake, minutes: 30 } }] });
  await page.reload();
  const planBefore = (await dbAll<{ nextDayIndex?: number; doneDays?: unknown[]; weekIndex?: number }>(page, 'planState'))[0]!;
  await page.getByTestId('build-card').tap();
  await waitForTargets(page);
  await page.getByTestId('min-45').tap();
  await expect(page.getByTestId('min-45')).toHaveAttribute('aria-pressed', 'true');
  await shotIn(page, SHOTS, `1-time${t}`);

  // A target: its prebuilt deck.
  await pickTarget(page, 'chest');
  await stillBox(card(page));
  await shotIn(page, SHOTS, `2-target${t}`);
  const first = await deckItems(page);
  expect(first.length).toBeGreaterThan(3);

  // Swap the top card: the same slot, another move.
  const top = (await card(page).getAttribute('data-exercise'))!;
  await page.getByTestId('deck-swap').tap();
  await expect.poll(() => card(page).getAttribute('data-exercise')).not.toBe(top);
  await stillBox(card(page));
  const swapped = await deckItems(page);
  expect(swapped.length).toBe(first.length);
  expect(swapped[0]).not.toBe(top);
  await shotIn(page, SHOTS, `3-swap${t}`);

  // Remove the (swapped) top card from this workout.
  const gone = (await card(page).getAttribute('data-exercise'))!;
  await waitOutCloseGuard(page);
  await page.getByTestId('deck-remove').tap();
  await expect.poll(() => deckItems(page)).toEqual(swapped.filter((id) => id !== gone));
  await stillBox(card(page));
  await shotIn(page, SHOTS, `4-remove${t}`);

  // Reorder two rows: the last row's handle, Move up.
  const beforeMove = await rowIds(page);
  await rows(page).last().getByTestId('review-handle').scrollIntoViewIfNeeded();
  await rows(page).last().getByTestId('review-handle').click();
  await expect(page.getByTestId('move-sheet')).toBeVisible();
  await page.getByTestId('move-up').click();
  await expect.poll(() => rowIds(page)).not.toEqual(beforeMove);
  await shotIn(page, SHOTS, `5-reorder${t}`);
  await page.getByTestId('move-done').click();
  await expect(page.getByTestId('move-sheet')).toHaveCount(0);
  await waitOutCloseGuard(page);
  const moved = await rowIds(page);
  expect([...moved].sort()).toEqual([...beforeMove].sort());

  // The crunch out, then the abs finisher on (it only fits once both free core moves are free).
  const crunch = row(page, 'crunch');
  await crunch.getByTestId('review-remove').scrollIntoViewIfNeeded();
  await crunch.getByTestId('review-remove').click();
  await expect(crunch).toHaveCount(0);
  const noCrunch = await rowIds(page);
  const finisher = page.getByTestId('review-finisher');
  await finisher.scrollIntoViewIfNeeded();
  await finisher.locator('label').click();
  await expect(finisher.getByRole('switch')).toBeChecked();
  await expect.poll(async () => (await rowIds(page)).length).toBe(noCrunch.length + 2);
  await shotIn(page, SHOTS, `6-finisher${t}`);

  // Add an exercise from the gym's pool: at the end of the list.
  await waitOutCloseGuard(page);
  await page.getByTestId('review-add').scrollIntoViewIfNeeded();
  await page.getByTestId('review-add').click();
  await expect(page.getByTestId('add-sheet')).toBeVisible();
  const pick = (await page.getByTestId('add-option').first().getAttribute('data-exercise'))!;
  await shotIn(page, SHOTS, `7-add${t}`);
  await page.getByTestId('add-option').first().click();
  await expect(page.getByTestId('add-sheet')).toHaveCount(0);
  await expect.poll(async () => (await rowIds(page)).at(-1)).toBe(pick);

  // One piece of gear off for this workout.
  await waitOutCloseGuard(page);
  const gymsBefore = JSON.stringify(await dbAll(page, 'gyms'));
  await page.getByTestId('review-gear').scrollIntoViewIfNeeded();
  await page.getByTestId('review-gear').click();
  await expect(page.getByTestId('gear-sheet')).toBeVisible();
  const choice = page.getByTestId('gear-choice').first();
  await choice.locator('label').click();
  await expect(choice.getByRole('switch')).not.toBeChecked();
  await shotIn(page, SHOTS, `8-gear${t}`);
  await page.getByTestId('gear-done').click();
  await expect(page.getByTestId('gear-sheet')).toHaveCount(0);
  await expect(page.getByTestId('review-gear')).toContainText('1 off');
  await waitOutCloseGuard(page);
  expect(JSON.stringify(await dbAll(page, 'gyms'))).toBe(gymsBefore);

  // What Start will start: the list on screen is the deck's list; its minutes are the lib's.
  const items = await listItems(page);
  const ids = items.map((it) => it.id);
  expect(await rowIds(page)).toEqual(ids);
  const shown = (await page.getByTestId('review-minutes').textContent())!;
  expect(shown).toMatch(new RegExp(`~${quickListMinutes(items)} min$`));
  await startButton(page).scrollIntoViewIfNeeded();
  await shotIn(page, SHOTS, `9-before-start${t}`);
  await startButton(page).tap();
  await expect(checkCurrent(page)).toBeVisible();

  // The workout: exactly the list's moves, in its order, each with the lib's sets and reps.
  const open = (await dbAll<{ id: string; endedAt?: number; exerciseIds: string[]; targets: Record<string, { sets: number; reps?: unknown; seconds?: unknown }>; quickStyle?: string }>(page, 'sessions')).filter((s) => s.endedAt === undefined);
  expect(open).toHaveLength(1);
  const session = open[0]!;
  expect(session.exerciseIds).toEqual([...new Set(ids)]);
  for (const it of items) {
    const target = session.targets[it.id]!;
    expect(target.sets, it.id).toBe(it.sets);
    expect(target.reps, it.id).toEqual(it.reps);
    expect(target.seconds, it.id).toEqual(it.seconds);
  }
  await shotIn(page, SHOTS, `10-first-exercise${t}`);

  // The first set, then Finish anyway.
  await logFirstSet(page, session.id);
  await shotIn(page, SHOTS, `11-first-set${t}`);
  await page.getByRole('button', { name: 'Back to the list' }).tap();
  await page.getByRole('button', { name: 'Finish', exact: true }).tap();
  await page.getByTestId('finish-ask').getByRole('button', { name: 'Finish anyway', exact: true }).tap();
  await expect(page).toHaveURL(/\/done$/);
  await expect(page.locator('[data-seq="kicker"]')).toHaveText('Quick workout');
  // The finish sequence (2.5 s, none with reduced motion) has played: the shot shows the screen whole.
  await expect.poll(() => page.locator('[data-seq="hero"]').evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
  await shotIn(page, SHOTS, `12-finish${t}`, false);

  // The plan did not move: the same next day and week, nothing marked done.
  const planAfter = (await dbAll<{ nextDayIndex?: number; doneDays?: unknown[]; weekIndex?: number }>(page, 'planState'))[0]!;
  expect({ next: planAfter.nextDayIndex, done: planAfter.doneDays, week: planAfter.weekIndex }).toEqual({ next: planBefore.nextDayIndex, done: planBefore.doneDays, week: planBefore.weekIndex });
  expect(errors).toEqual([]);
}

test.describe('Q7 (a): three taps to the first set', () => {
  test('without history: Today, Quick, a target, Start, the first set logged', async ({ page }) => {
    only();
    const errors = watchErrors(page);
    await pastIntake(page);
    await threeTaps(page, SHOTS);
    const session = (await dbAll<{ id: string; endedAt?: number }>(page, 'sessions')).find((s) => s.endedAt === undefined)!;
    await logFirstSet(page, session.id);
    await shotIn(page, SHOTS, '0-first-set-no-history');
    expect(errors).toEqual([]);
  });

  test('with history: the same three taps, the first set logged', async ({ page }) => {
    only();
    const errors = watchErrors(page);
    await pastIntake(page);
    await seedFinished(page, { 'barbell-back-squat': [1, 2, 3].map(() => ({ reps: 8, load: bar185 })) }, 1);
    await page.reload();
    await threeTaps(page, SHOTS);
    const session = (await dbAll<{ id: string; endedAt?: number }>(page, 'sessions')).find((s) => s.endedAt === undefined)!;
    await logFirstSet(page, session.id);
    await shotIn(page, SHOTS, '0-first-set-history');
    expect(errors).toEqual([]);
  });
});

test.describe('Q7 (b): the long journey', () => {
  test('time, target, swap, remove, reorder, finisher, add, gear, Start, first set, Finish anyway', async ({ page }) => {
    only();
    test.setTimeout(120_000);
    await longJourney(page, true);
  });
});

test.describe('Q7 (c): the long journey with Reduce Motion on', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the same journey, reduced motion', async ({ page }) => {
    only();
    test.setTimeout(120_000);
    await longJourney(page, false);
  });
});
