// Issue 21, second review: a backup with a gym but no answers. The restored gym IS the place: never asked about,
// never written to, and the reveal, the plan and the first workout hold only what it can do.
import { expect, test, type Page } from './fixtures';
import { largestTextFor, measureFit } from './helpers/fit';
import { backupOfOldPhone, jsonFile, openPicker, welcome, type G } from './helpers/welcomeRestore';
import { cannotDo } from './helpers/gymFit';
import { dbAll, navIdle, pastDoubleTap, watchErrors, watchTaps } from './workout-helpers';
import type { GymKit } from '../src/lib/picker';

test.use({ intake: 'fresh' });

const KG = { unit: 'kg', stackStep: 2.5, plateInventory: [{ weight: 20, enabled: true }], equipmentCheckedAt: 1000 };
/** A garage with dumbbells and nothing else, in kg. */
const GARAGE = { ...KG, name: 'Garage', type: 'home', place: 'home', equipment: ['dumbbells'], dumbbellRange: { min: 2, max: 40, step: 2 } };
/** The first start's own kind of gym, its kit cut down in Settings: it never said what place it is. */
const NO_PLACE = { type: 'full', equipment: ['dumbbells', 'adjustable_bench', 'pull_up_bar'], dumbbellRange: { min: 5, max: 50, step: 5 }, equipmentCheckedAt: 1000 };
const HOTEL = { ...KG, name: 'Hotel', type: 'hotel', place: 'hotel', equipment: ['dumbbells', 'adjustable_bench', 'cable_station', 'treadmill'], dumbbellRange: { min: 2, max: 24, step: 2 } };
const intake = (page: Page) => page.getByTestId('intake');

async function restoreGym(page: Page, own: Record<string, unknown> = GARAGE, others: Record<string, unknown>[] = []) {
  const text = await backupOfOldPhone(page, true, own, others);
  await welcome(page);
  await (await openPicker(page)).setFiles(jsonFile(text));
  await watchTaps(page);
  await page.getByTestId('restore-new-phone').tap();
  await expect(page.getByRole('dialog', { name: 'Restore backup' })).toHaveCount(0);
  await expect(page.getByText(/^Backup restored\./)).toBeVisible();
  // Continue lies where the sheet's Restore was: a tap there this soon is the second half of a double tap, swallowed by design.
  await pastDoubleTap(page);
}

/** Answers every question that is asked, in any order: full gym where one asks for the place. Returns what was asked. */
async function answerAll(page: Page): Promise<string[]> {
  const asked: string[] = [];
  const picks: Record<string, string> = { goal: 'fat_loss', experience: '3y', days: '3', minutes: '60', place: 'full' };
  const single = ['experience', 'days', 'minutes', 'place'];
  const skips = ['focus', 'weekdays', 'style', 'easyOn', 'exercises', 'about'];
  for (let i = 0; i < 20; i++) {
    await navIdle(page);
    const step = (await intake(page).getAttribute('data-step'))!;
    if (step === 'reveal') return asked;
    asked.push(step);
    const pick = page.getByTestId(`q-${step}-${picks[step]}`);
    // A goal picked before stays picked (a second tap takes it away).
    if (picks[step] && (single.includes(step) || (await pick.getAttribute('aria-pressed')) !== 'true')) await pick.tap();
    if (skips.includes(step)) await page.getByTestId('skip').tap();
    else if (!single.includes(step)) await page.getByTestId('intake-cta').locator('button[data-variant="primary"]').tap();
    await expect(intake(page)).not.toHaveAttribute('data-step', step);
  }
  throw new Error(`no reveal after ${asked.join(', ')}`);
}

const CASES: { name: string; gym: Record<string, unknown>; others?: Record<string, unknown>[]; says: RegExp[]; never: RegExp; finisher: string }[] = [
  { name: 'a dumbbell gym', gym: GARAGE, says: [/home friendly/, /bodyweight circuit finisher/], never: /treadmill|full gym/i, finisher: 'Bodyweight circuit' },
  { name: 'two gyms, the newer one in use', gym: GARAGE, others: [{ name: 'Big gym', place: 'full', createdAt: 500 }], says: [/home friendly/], never: /treadmill|full gym/i, finisher: 'Bodyweight circuit' },
  { name: 'a gym that never said its place', gym: NO_PLACE, says: [/^Built to lose fat: 3 days, about \d+ min, a 10 min bodyweight circuit finisher\.$/], never: /treadmill|full gym|home friendly|hotel/i, finisher: 'Bodyweight circuit' },
  { name: 'a hotel gym in kg with a treadmill and cables', gym: HOTEL, says: [/hotel friendly/, /10 min treadmill finisher/], never: /full gym|home friendly/i, finisher: 'Treadmill' },
];

for (const c of CASES) {
  test(`${c.name}, restored without answers: the plan and the first workout hold nothing it cannot do`, async ({ page }) => {
    test.setTimeout(90_000);
    const errors = watchErrors(page);
    await restoreGym(page, c.gym, c.others);
    const restored = await dbAll<G & GymKit & { unit: string }>(page, 'gyms');
    expect(restored).toHaveLength(1 + (c.others?.length ?? 0));
    const gym = restored.find((g) => g.isActive)!;
    expect(gym).toMatchObject({ id: 'old-gym', ...c.gym });
    if (c.others) expect(Math.min(...restored.map((g) => g.createdAt)), 'the one in use is not the first').toBeLessThan(gym.createdAt);
    const asked = await answerAll(page);

    // The reveal's words are about this gym.
    for (const says of c.says) await expect(page.getByTestId('reveal-reason')).toHaveText(says);
    await expect(page.getByTestId('reveal-card')).not.toContainText(c.never);
    await page.getByTestId('reveal-cta').getByRole('button', { name: 'Looks good' }).tap();
    await expect(page).toHaveURL(/#\/$/);
    await page.getByTestId('welcome-tour').getByRole('button', { name: 'Skip' }).tap();

    // Nothing about it was asked, nor written; the profile follows its unit and says no place it does not.
    expect(asked).not.toContain('place');
    expect(asked).not.toContain('equipment');
    expect(await dbAll<G>(page, 'gyms')).toEqual(restored);
    const [me] = await dbAll<{ intake: Record<string, unknown> }>(page, 'profile');
    expect(me).toMatchObject({ defaultUnit: gym.unit, intakeDoneAt: expect.any(Number), intake: { equipment: gym.equipment, units: { weight: gym.unit } } });
    expect(me!.intake.place).toBe(c.gym.place);
    expect(me!.intake).not.toHaveProperty('gymKept');

    await expect(page.getByTestId('day-card-title')).toContainText('Day 1 ·');
    await page.getByRole('button', { name: 'Start', exact: true }).tap();
    await expect(page).toHaveURL(/#\/workout\//);
    await expect(page.getByTestId('finisher')).toContainText(c.finisher);
    // Every exercise on the day's list, by the gear it needs against what this gym has.
    const ids = await page.locator('[data-testid^="row-"]').evaluateAll((els) => els.map((el) => el.getAttribute('data-testid')!.slice(4)));
    expect(ids.length).toBeGreaterThanOrEqual(4);
    expect(cannotDo(['barbell-back-squat'], gym), 'the check itself sees missing gear').toHaveLength(1);
    expect(cannotDo(ids, gym), `of ${ids.join(', ')}`).toEqual([]);
    await expect(page.locator('body')).not.toContainText(/Nothing fits|Swapped/i);
    expect(errors).toEqual([]);
  });
}

test('Back goes all the way to the first screen, and on again, without the questions the gym answers', async ({ page }) => {
  test.setTimeout(90_000);
  // The header's: "Back" is also a focus area.
  const backButton = intake(page).locator('header').getByRole('button', { name: 'Back', exact: true });
  await restoreGym(page);
  const asked = await answerAll(page);
  expect(asked).toEqual(['goal', 'units', 'focus', 'experience', 'days', 'weekdays', 'minutes', 'style', 'cardio', 'easyOn', 'exercises', 'about']);
  const back: string[] = [];
  for (let at = 'reveal'; at !== 'goal'; at = back[back.length - 1]!) {
    await backButton.tap();
    await expect(intake(page)).not.toHaveAttribute('data-step', at);
    await navIdle(page);
    back.push((await intake(page).getAttribute('data-step'))!);
  }
  expect(back).toEqual([...asked].reverse());
  await expect(backButton).toHaveCount(0);
  expect(await answerAll(page)).toEqual(asked);
  await expect(page.getByTestId('reveal-reason')).toContainText('home friendly');
});

test('kg or lb is the gym\'s and is not asked; a reload and Back never bring the place question in', async ({ page }) => {
  await restoreGym(page);
  // At once: an app closed right after the restore opens on the same questions.
  await page.reload();
  await expect(intake(page)).toHaveAttribute('data-step', 'goal');
  await page.getByTestId('q-goal-muscle').tap();
  await page.getByTestId('intake-cta').locator('button[data-variant="primary"]').tap();
  await expect(intake(page)).toHaveAttribute('data-step', 'units');
  await navIdle(page);
  await expect(page.getByTestId('units-body')).toBeVisible();
  await expect(page.getByTestId('units-distance')).toBeVisible();
  await expect(page.getByTestId('units-weight')).toHaveCount(0);
  // Answers given for another place before the restore, in a draft left at the place question: the gym wins.
  await page.evaluate(() => {
    const draft = { step: 'place', answers: { goal: 'muscle', units: { weight: 'lb', distance: 'mi', measure: 'in' }, experience: '3y', days: 3, minutes: 45, place: 'full', equipment: ['treadmill'] } };
    localStorage.setItem('anygym.intakeDraft', JSON.stringify(draft));
  });
  await page.reload();
  await expect(intake(page)).toHaveAttribute('data-step', 'style');
  await page.getByRole('button', { name: 'Back', exact: true }).tap();
  await expect(intake(page)).toHaveAttribute('data-step', 'minutes');
});

test('after the restore the first screen says what is left, and the first goal stays in view @matrix', async ({ page }) => {
  await restoreGym(page);
  const line = page.getByTestId('intake-line');
  await expect(line).toHaveText('Backup restored. Next: goal, level, days.');
  const goal = page.locator('[data-testid^="q-goal-"]').first();
  const r = await measureFit(page);
  expect(r.under).toEqual([]);
  if (test.info().project.name !== '320 floor') expect(r.content, `content ${r.content} in ${r.clientHeight}`).toBeLessThanOrEqual(r.clientHeight + 1);
  await expect(line).toBeInViewport({ ratio: 1 });
  // Its picture and its words, whole. Not the button's own ratio: the grid reaches 12 px past the margin and a clip-path
  // cuts it back (IntakeRows), empty padding that Chromium counts as out of view and WebKit does not.
  await expect(goal.locator('[data-icon3d]')).toBeInViewport({ ratio: 1 });
  await expect(goal.getByText('Build muscle', { exact: true })).toBeInViewport({ ratio: 1 });
  /** The first goal, whole from top to bottom: under the scroller's top edge and above the pinned button. */
  const clear = async () => {
    const box = (await goal.boundingBox())!;
    const top = (await page.locator('main[data-scroller]').boundingBox())!.y;
    return box.y >= top && box.y + box.height <= (await page.getByTestId('intake-cta').boundingBox())!.y;
  };
  expect(await clear()).toBe(true);
  const undo = await largestTextFor(page);
  await expect(line).toBeInViewport({ ratio: 1 });
  expect(await clear(), 'the first goal, largest text').toBe(true);
  await undo();
});
